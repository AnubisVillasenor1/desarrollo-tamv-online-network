import copy, pytest
import tamv_pqc_ref as p

@pytest.fixture(scope="module")
def feds():
    items={k:p.Federation(k) for k in ("F1","F3","F5")}
    yield items
    for f in items.values(): f.close()

def test_roundtrip_and_sizes(feds):
    env=p.seal(feds["F3"],feds["F1"],b"TAMV",1)
    assert p.open_env(feds["F3"],feds["F1"],env,0)==b"TAMV"
    assert len(p._u(env["kem_ciphertext"]))==1088
    assert len(p._u(env["sig_mldsa65"]))==3309

def test_fail_closed_tamper_replay_route(feds):
    env=p.seal(feds["F3"],feds["F1"],b"data",2)
    changed=copy.deepcopy(env); changed["ciphertext_aes256gcm"]="A"+changed["ciphertext_aes256gcm"][1:]
    with pytest.raises(ValueError): p.open_env(feds["F3"],feds["F1"],changed,0)
    with pytest.raises(ValueError,match="REPLAY"): p.open_env(feds["F3"],feds["F1"],env,2)
    with pytest.raises(ValueError,match="ROUTE"): p.open_env(feds["F3"],feds["F5"],env,0)

def test_both_signatures_required(feds):
    env=p.seal(feds["F3"],feds["F1"],b"x",1)
    bad=copy.deepcopy(env); bad["sig_ed25519"]=p._b(b"\0"*64)
    with pytest.raises(ValueError,match="ED25519"): p.open_env(feds["F3"],feds["F1"],bad,0)
    bad=copy.deepcopy(env); bad["sig_mldsa65"]=p._b(b"\0"*3309)
    with pytest.raises(ValueError,match="ML-DSA"): p.open_env(feds["F3"],feds["F1"],bad,0)

def test_schema_and_limits(feds):
    env=p.seal(feds["F3"],feds["F1"],b"x",1); env["extra"]=1
    with pytest.raises(ValueError,match="SCHEMA"): p.open_env(feds["F3"],feds["F1"],env,0)
    with pytest.raises(ValueError,match="PLAINTEXT_LIMIT"): p.seal(feds["F3"],feds["F1"],b"x"*(p.MAX_PLAINTEXT+1),2)
