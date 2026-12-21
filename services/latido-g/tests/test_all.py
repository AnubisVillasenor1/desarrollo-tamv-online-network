import os, json, numpy as np, pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey
from cryptography.hazmat.primitives import serialization
from cryptography.exceptions import InvalidSignature
from latido_g.ledger import *
from latido_g.zo_c8 import *
from latido_g.envelope import seal, open_
from latido_g.timeup import *
from latido_g.governance import *
from latido_g import toy

def train(steps=1500, lr=0.02, seed=7):
    th0,loss,val,can=toy.make(); ad=C8Adapter(th0,0.01); log=[]
    for s in range(steps): log.append(zo_step(ad,loss,s,seed,1e-2,lr,0.0005))
    return th0,ad,log,loss,val,can

def test_zo_learns_and_state_is_int8():
    th0,ad,log,loss,val,can=train(); assert loss(ad.effective())<0.2*loss(th0); assert ad.c.dtype==np.int8
def test_replay_is_exact():
    th0,ad,log,*_=train(300); assert replay(th0,0.01,256,log).state_hash()==ad.state_hash()
def test_replay_detects_tampered_log():
    th0,ad,log,*_=train(300); log[10]=dict(log[10],g=log[10]["g"]*1.001); assert replay(th0,0.01,256,log).state_hash()!=ad.state_hash()
def test_stochastic_rounding_unbiased():
    r=np.random.default_rng(1); x=np.full(200000,0.3,np.float32); assert abs(stochastic_round(x,r).mean()-0.3)<0.01
def test_envelope_roundtrip_and_tamper():
    rx=X25519PrivateKey.generate(); rp=rx.public_key().public_bytes(serialization.Encoding.Raw,serialization.PublicFormat.Raw)
    sg=Ed25519PrivateKey.generate(); env=seal(b"secreto",rp,sg,b"ctx"); tr={env["signer"]}
    assert open_(env,rx,tr)==b"secreto"
    bad=dict(env,ct=env["ct"][:-2]+("00" if env["ct"][-2:]!="00" else "01"))
    with pytest.raises(InvalidSignature): open_(bad,rx,tr)
    with pytest.raises(PermissionError): open_(env,rx,set())
def _conn(tmp,sinks,**k):
    key=Ed25519PrivateKey.generate(); return key,TimeUpConnector(key,sinks,str(tmp/"o.jsonl"),sleep=lambda s:None,**k)
class Flaky:
    def __init__(s,n): s.n=n; s.got=[]
    def send(s,se):
        if s.n>0: s.n-=1; raise IOError("down")
        s.got.append(se)
def test_timeup_retry_and_signature(tmp_path):
    fl=Flaky(2); key,c=_conn(tmp_path,[fl]); se,st=c.emit("r1","GATE_DENIED",{"x":1}); assert st=="QUEUED"
    assert c.flush()==1 and c.pending()==0 and verify_signed(fl.got[0],{pub_hex(key)})
    assert fl.got[0]["event"]["recipient"]=="tamvonlinenetwork@outlook.es"
def test_timeup_dedup_durable_and_ratelimit(tmp_path):
    key,c=_conn(tmp_path,[Flaky(10**9)],max_retries=1); c.emit("r1","DRIFT",now_ms=5)
    assert c.emit("r1","DRIFT",now_ms=5)[1]=="DEDUP"
    c2=TimeUpConnector(key,[],str(tmp_path/"o.jsonl")); assert c2.pending()==1
def test_timeup_rejects_unknown_reason_and_tamper(tmp_path):
    key,c=_conn(tmp_path,[]) 
    with pytest.raises(ValueError): make_event("r","NO_EXISTE")
    se=sign_event(make_event("r","DRIFT"),key); se["event"]["reason"]="SATURATION"; assert not verify_signed(se,{pub_hex(key)})
def test_federated_quorum():
    ks=[Ed25519PrivateKey.generate() for _ in range(6)]; fed={"identidad":{pub_hex(k) for k in ks[:2]},"gobernanza":{pub_hex(k) for k in ks[2:4]},"economia":{pub_hex(k) for k in ks[4:]}}
    ch=Chain(ks,federated_quorum(fed,1,2)); ch.add(["a"],["s"],[ks[0],ks[2]]); assert ch.verify()
    with pytest.raises(PermissionError): ch.add(["a"],["s"],[ks[0],ks[1]])
def test_promotion_end_to_end(tmp_path):
    th0,ad,log,loss,val,can=train(1500,0.02); prod=C8Adapter(th0,0.01)
    ks=[Ed25519PrivateKey.generate() for _ in range(3)]; ch=Chain(ks,threshold_quorum(2))
    tk=Ed25519PrivateKey.generate(); tu=TimeUpConnector(tk,[],str(tmp_path/"t.jsonl"))
    ev=Evaluator({"op1"},{"req1":"HUMAN_APPROVED"},val,can,drift_limit=10.0); pr=Promoter(ch,ks[:2],ev,tu)
    ok,b=pr.promote("op1","req1",ad,prod,log); assert ok and prod.state_hash()==ad.state_hash() and ch.verify()
    p=merkle_proof([x.encode() for x in b.payload],0); assert verify_merkle_proof(b.payload[0].encode(),p,bytes.fromhex(b.merkle_root))
def test_gate_denies_without_human_approval(tmp_path):
    th0,ad,log,loss,val,can=train(500); prod=C8Adapter(th0,0.01); h0=prod.state_hash()
    ks=[Ed25519PrivateKey.generate() for _ in range(3)]; tu=TimeUpConnector(Ed25519PrivateKey.generate(),[],str(tmp_path/"t.jsonl"))
    pr=Promoter(Chain(ks,threshold_quorum(2)),ks[:2],Evaluator({"op1"},{},val,can),tu)
    ok,_=pr.promote("op1","req1",ad,prod,log); assert not ok and prod.state_hash()==h0 and tu.pending()==1
def test_gate_denies_diverged_and_replay_mismatch(tmp_path):
    th0,loss,val,can=toy.make(); bad=C8Adapter(th0,0.01); log=[]
    for s in range(1500): log.append(zo_step(bad,loss,s,7,1e-2,0.1,0.0005))
    prod=C8Adapter(th0,0.01); ks=[Ed25519PrivateKey.generate() for _ in range(3)]
    tu=TimeUpConnector(Ed25519PrivateKey.generate(),[],str(tmp_path/"t.jsonl"))
    pr=Promoter(Chain(ks,threshold_quorum(2)),ks[:2],Evaluator({"op1"},{"r":"HUMAN_APPROVED"},val,can),tu)
    assert pr.promote("op1","r",bad,prod,log)[0] is False
    th0,ad,log,_,val2,can2=train(300); log[5]=dict(log[5],g=1.0)
    pr2=Promoter(Chain(ks,threshold_quorum(2)),ks[:2],Evaluator({"op1"},{"r2":"HUMAN_APPROVED"},val2,can2),tu)
    assert pr2.promote("op1","r2",ad,C8Adapter(th0,0.01),log)[0] is False

def test_gate_denies_excess_drift_with_timeup(tmp_path):
    th0,ad,log,loss,val,can=train(1500); prod=C8Adapter(th0,0.01); ks=[Ed25519PrivateKey.generate() for _ in range(3)]
    tu=TimeUpConnector(Ed25519PrivateKey.generate(),[],str(tmp_path/"t.jsonl"))
    pr=Promoter(Chain(ks,threshold_quorum(2)),ks[:2],Evaluator({"op1"},{"r":"HUMAN_APPROVED"},val,can,drift_limit=0.25),tu)
    assert pr.promote("op1","r",ad,prod,log)[0] is False
    assert json.loads(open(tu.path).read().splitlines()[0])["se"]["event"]["reason"]=="DRIFT"
def test_timeup_rate_limit(tmp_path):
    key,c=_conn(tmp_path,[],min_interval_ms=1000); c.emit("r","DRIFT",{"a":1},now_ms=1000)
    assert c.emit("r","DRIFT",{"a":2},now_ms=1500)[1]=="RATE_LIMITED"
