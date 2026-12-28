import preflight

def test_production_mode_always_denied(monkeypatch):
    monkeypatch.setattr(preflight,"openssl_capabilities",lambda:{"available":True,"version":"OpenSSL 3.5.5","versionAtLeast3_5":True,"mlKem768":True,"mlDsa65":True,"errorCode":None})
    monkeypatch.setattr(preflight.importlib.metadata,"version",lambda name:"test")
    report=preflight.check("production")
    assert report["status"]=="DENY"
    assert report["productionReady"] is False
    assert report["productionOperationsEnabled"] is False
    assert "PRODUCTION_BACKEND_NOT_IMPLEMENTED" in report["blockers"]
    assert "NO_MULTI_HOST_REPLAY_STORE" in report["blockers"]

def test_lab_mode_exposes_preflight_not_production_readiness(monkeypatch):
    monkeypatch.setattr(preflight,"openssl_capabilities",lambda:{"available":True,"version":"OpenSSL 3.5.5","versionAtLeast3_5":True,"mlKem768":True,"mlDsa65":True,"errorCode":None})
    monkeypatch.setattr(preflight.importlib.metadata,"version",lambda name:"test")
    report=preflight.check("lab")
    assert report["status"]=="LAB_READY"
    assert report["productionReady"] is False
