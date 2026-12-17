"""Experimental TAMV-PQC-v1 reference. LAB ONLY; not production cryptography."""
from __future__ import annotations
import base64,hashlib,json,os,subprocess,tempfile
from pathlib import Path
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes,serialization as ser
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey,X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
MAX_PLAINTEXT=1024*1024

def _o(*args:str)->bytes:
    try: r=subprocess.run(["openssl",*args],capture_output=True,timeout=30)
    except (OSError,subprocess.TimeoutExpired) as e: raise RuntimeError("OPENSSL_EXECUTION_FAILED") from e
    if r.returncode: raise RuntimeError("OPENSSL_OPERATION_FAILED")
    return r.stdout

def _b(x:bytes)->str: return base64.urlsafe_b64encode(x).decode().rstrip("=")
def _u(s:str)->bytes:
    if not isinstance(s,str) or len(s)>2_000_000: raise ValueError("INVALID_BASE64_FIELD")
    try: return base64.b64decode(s+"="*(-len(s)%4),altchars=b"-_",validate=True)
    except (ValueError,base64.binascii.Error) as e: raise ValueError("INVALID_BASE64_FIELD") from e
def canonical_json(x)->bytes:
    """Stable JSON for this constrained envelope; NOT full RFC 8785 JCS."""
    return json.dumps(x,sort_keys=True,separators=(",",":"),ensure_ascii=True,allow_nan=False).encode("ascii")

class OSSLKey:
    """CLI-backed test key; temporary private material remains on disk until close()."""
    def __init__(self,alg:str):
        if alg not in {"ML-KEM-768","ML-DSA-65"}: raise ValueError("UNSUPPORTED_ALGORITHM")
        self.temp=tempfile.TemporaryDirectory(prefix="tamv-pqc-lab-"); self.d=self.temp.name; os.chmod(self.d,0o700); self.alg=alg
        self.priv=str(Path(self.d)/"private.pem"); self.pub=str(Path(self.d)/"public.pem")
        _o("genpkey","-algorithm",alg,"-out",self.priv); os.chmod(self.priv,0o600)
        _o("pkey","-in",self.priv,"-pubout","-out",self.pub); os.chmod(self.pub,0o600)
    def close(self): self.temp.cleanup()
    def encap(self):
        ct,ss=str(Path(self.d)/"ct"),str(Path(self.d)/"ss"); _o("pkeyutl","-encap","-inkey",self.pub,"-pubin","-out",ct,"-secret",ss); return Path(ct).read_bytes(),Path(ss).read_bytes()
    def decap(self,ct:bytes):
        c,s=str(Path(self.d)/"ct-in"),str(Path(self.d)/"ss-out"); Path(c).write_bytes(ct); _o("pkeyutl","-decap","-inkey",self.priv,"-in",c,"-secret",s); return Path(s).read_bytes()
    def sign(self,msg:bytes):
        if self.alg!="ML-DSA-65": raise ValueError("SIGNING_ALGORITHM_REQUIRED")
        m,s=str(Path(self.d)/"msg"),str(Path(self.d)/"sig"); Path(m).write_bytes(msg); _o("pkeyutl","-sign","-inkey",self.priv,"-rawin","-in",m,"-out",s); return Path(s).read_bytes()
    def verify(self,msg:bytes,sig:bytes)->bool:
        m,s=str(Path(self.d)/"verify-msg"),str(Path(self.d)/"verify-sig"); Path(m).write_bytes(msg); Path(s).write_bytes(sig)
        try: subprocess.run(["openssl","pkeyutl","-verify","-pubin","-inkey",self.pub,"-rawin","-in",m,"-sigfile",s],capture_output=True,timeout=30,check=True); return True
        except (subprocess.CalledProcessError,subprocess.TimeoutExpired): return False

def _derive(x,pq,ct,eph,recipient,src,dst):
    transcript=hashlib.sha3_256(ct+eph+recipient).digest(); info=b"TAMV-PQC-v1|"+src.encode("ascii")+b"|"+dst.encode("ascii")+b"|"+transcript
    return HKDF(algorithm=hashes.SHA384(),length=32,salt=None,info=info).derive(x+pq)

class Federation:
    def __init__(self,fid:str):
        if not isinstance(fid,str) or not fid.isascii() or not fid or len(fid)>32: raise ValueError("INVALID_FEDERATION_ID")
        self.fid=fid; self.x=X25519PrivateKey.generate(); self.kem=OSSLKey("ML-KEM-768"); self.ed=Ed25519PrivateKey.generate(); self.dsa=OSSLKey("ML-DSA-65")
    def x_pub(self): return self.x.public_key().public_bytes(ser.Encoding.Raw,ser.PublicFormat.Raw)
    def close(self): self.kem.close(); self.dsa.close()

def seal(sender:Federation,recipient:Federation,plaintext:bytes,counter:int)->dict:
    if not isinstance(plaintext,bytes) or len(plaintext)>MAX_PLAINTEXT: raise ValueError("PLAINTEXT_LIMIT_EXCEEDED")
    if not isinstance(counter,int) or isinstance(counter,bool) or counter<1: raise ValueError("INVALID_COUNTER")
    eph=X25519PrivateKey.generate(); ep=eph.public_key().public_bytes(ser.Encoding.Raw,ser.PublicFormat.Raw); rp=recipient.x_pub()
    sx=eph.exchange(X25519PublicKey.from_public_bytes(rp)); ct,spq=recipient.kem.encap(); key=_derive(sx,spq,ct,ep,rp,sender.fid,recipient.fid); nonce=os.urandom(12)
    env={"version":"TAMV-PQC-v1","src_fed":sender.fid,"dst_fed":recipient.fid,"counter":counter,"kem_alg":"X25519+ML-KEM-768","sig_alg":"Ed25519+ML-DSA-65","ephemeral_pub_x25519":_b(ep),"kem_ciphertext":_b(ct),"nonce":_b(nonce)}
    env["ciphertext_aes256gcm"]=_b(AESGCM(key).encrypt(nonce,plaintext,canonical_json(env))); body=canonical_json(env)
    env["sig_ed25519"]=_b(sender.ed.sign(body)); env["sig_mldsa65"]=_b(sender.dsa.sign(body)); return env

def open_env(sender:Federation,recipient:Federation,env:dict,last_counter:int)->bytes:
    fields={"version","src_fed","dst_fed","counter","kem_alg","sig_alg","ephemeral_pub_x25519","kem_ciphertext","nonce","ciphertext_aes256gcm","sig_ed25519","sig_mldsa65"}
    if not isinstance(env,dict) or set(env)!=fields: raise ValueError("FAIL_CLOSED:ENVELOPE_SCHEMA")
    if env["version"]!="TAMV-PQC-v1" or env["kem_alg"]!="X25519+ML-KEM-768" or env["sig_alg"]!="Ed25519+ML-DSA-65": raise ValueError("FAIL_CLOSED:ALGORITHM_OR_VERSION")
    if not isinstance(env["counter"],int) or isinstance(env["counter"],bool) or env["counter"]<1: raise ValueError("FAIL_CLOSED:COUNTER")
    if env["src_fed"]!=sender.fid or env["dst_fed"]!=recipient.fid: raise ValueError("FAIL_CLOSED:ROUTE")
    if env["counter"]<=last_counter: raise ValueError("FAIL_CLOSED:REPLAY")
    unsigned={k:v for k,v in env.items() if k not in {"sig_ed25519","sig_mldsa65"}}; body=canonical_json(unsigned)
    try: sender.ed.public_key().verify(_u(env["sig_ed25519"]),body)
    except (InvalidSignature,ValueError,TypeError) as e: raise ValueError("FAIL_CLOSED:ED25519") from e
    if not sender.dsa.verify(body,_u(env["sig_mldsa65"])): raise ValueError("FAIL_CLOSED:ML-DSA")
    ep,ct,nonce=_u(env["ephemeral_pub_x25519"]),_u(env["kem_ciphertext"]),_u(env["nonce"])
    if len(ep)!=32 or len(ct)!=1088 or len(nonce)!=12: raise ValueError("FAIL_CLOSED:FIELD_LENGTH")
    sx=recipient.x.exchange(X25519PublicKey.from_public_bytes(ep)); spq=recipient.kem.decap(ct); key=_derive(sx,spq,ct,ep,recipient.x_pub(),sender.fid,recipient.fid)
    aad=canonical_json({k:v for k,v in unsigned.items() if k!="ciphertext_aes256gcm"})
    try: return AESGCM(key).decrypt(nonce,_u(env["ciphertext_aes256gcm"]),aad)
    except Exception as e: raise ValueError("FAIL_CLOSED:AEAD") from e
