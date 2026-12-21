"""timeup.py - conector de telemetria TIME UP: eventos firmados Ed25519, outbox duradero (JSONL), reintentos con backoff exponencial,
deduplicacion, limite de tasa y sinks intercambiables (archivo, HTTP, SMTP). Sin secretos en codigo (SMTP via variables de entorno).
El payload NUNCA incluye contenido de usuario: solo ids, razon, hashes y metricas."""
import json, os, time, hashlib, smtplib, ssl, urllib.request, urllib.parse
from email.message import EmailMessage
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives import serialization

DEFAULT_RECIPIENT="tamvonlinenetwork@outlook.es"   # confirmado por el titular
BRAND="ISABELLA CERO"; SLOGAN="Time To Wake Up"
REASONS={"GATE_DENIED","EMPTY_INPUT","SATURATION","DRIFT","RESOURCE","VERIFY_FAIL","EXCEPTION","QUORUM_FAIL","REPLAY_MISMATCH"}

def canon(o): return json.dumps(o,sort_keys=True,separators=(",",":"),ensure_ascii=True)
def pub_hex(k): return k.public_key().public_bytes(serialization.Encoding.Raw,serialization.PublicFormat.Raw).hex()

def make_event(request_id, reason, metrics=None, severity="CRITICAL", recipient=DEFAULT_RECIPIENT, now_ms=None):
    if reason not in REASONS: raise ValueError("razon desconocida")
    ev={"protocol":"TIME UP","brand":BRAND,"slogan":SLOGAN,"recipient":recipient,"requestId":request_id,"reason":reason,
        "severity":severity,"metrics":metrics or {},"ts_ms":now_ms or int(time.time()*1000)}
    ev["eventId"]=hashlib.sha256(canon(ev).encode()).hexdigest()[:32]
    return ev

def sign_event(ev, key):
    body=canon(ev).encode(); return {"event":ev,"signer":pub_hex(key),"sig":key.sign(b"TAMV:TIMEUP:v1"+body).hex()}
def verify_signed(se, trusted):
    if se["signer"] not in trusted: return False
    try:
        Ed25519PublicKey.from_public_bytes(bytes.fromhex(se["signer"])).verify(bytes.fromhex(se["sig"]),b"TAMV:TIMEUP:v1"+canon(se["event"]).encode()); return True
    except Exception: return False

class FileSink:
    def __init__(self,path): self.path=path
    def send(self,se):
        with open(self.path,"a") as f: f.write(canon(se)+"\n")
class HttpSink:
    def __init__(self,url,timeout=5):
        parsed=urllib.parse.urlparse(url)
        if parsed.scheme not in ("https","http") or not parsed.netloc:
            raise ValueError("TIMEUP_SINK_URL_SCHEME_INVALID")
        self.url,self.timeout=url,timeout
    def send(self,se):
        parsed=urllib.parse.urlparse(self.url)
        if parsed.scheme not in ("https","http") or not parsed.netloc:
            raise ValueError("TIMEUP_SINK_URL_SCHEME_INVALID")
        req=urllib.request.Request(self.url,canon(se).encode(),{"Content-Type":"application/json"},method="POST")
        with urllib.request.urlopen(req,timeout=self.timeout) as r:
            if r.status>=300: raise IOError(f"http_{r.status}")
class SmtpSink:
    """Credenciales por entorno: TAMV_SMTP_HOST, TAMV_SMTP_PORT, TAMV_SMTP_USER, TAMV_SMTP_PASS. No probado en vivo en este entorno."""
    def send(self,se):
        e=se["event"]; m=EmailMessage(); m["Subject"]=f"[TIME UP] {e['reason']} {e['requestId']}"
        m["From"]=os.environ["TAMV_SMTP_USER"]; m["To"]=e["recipient"]; m.set_content(canon(se))
        with smtplib.SMTP(os.environ["TAMV_SMTP_HOST"],int(os.environ.get("TAMV_SMTP_PORT","587")),timeout=10) as s:
            s.starttls(context=ssl.create_default_context()); s.login(os.environ["TAMV_SMTP_USER"],os.environ["TAMV_SMTP_PASS"]); s.send_message(m)

class TimeUpConnector:
    def __init__(self, key, sinks, outbox_path, max_retries=5, base_delay=0.5, min_interval_ms=0, sleep=time.sleep):
        self.key,self.sinks,self.path=key,sinks,outbox_path; self.max_retries,self.base_delay=max_retries,base_delay
        self.min_interval_ms,self.sleep=min_interval_ms,sleep; self._last={}
        if not os.path.exists(outbox_path): open(outbox_path,"w").close()
    def _read(self): return [json.loads(l) for l in open(self.path) if l.strip()]
    def _write(self,items):
        tmp=self.path+".tmp"
        with open(tmp,"w") as f:
            for i in items: f.write(json.dumps(i,sort_keys=True)+"\n")
            f.flush(); os.fsync(f.fileno())
        os.replace(tmp,self.path)
    def emit(self, request_id, reason, metrics=None, severity="CRITICAL", now_ms=None):
        ev=make_event(request_id,reason,metrics,severity,now_ms=now_ms); se=sign_event(ev,self.key)
        items=self._read()
        if any(i["se"]["event"]["eventId"]==ev["eventId"] for i in items): return se,"DEDUP"
        k=(request_id,reason); t=ev["ts_ms"]
        if self.min_interval_ms and t-self._last.get(k,-10**18)<self.min_interval_ms: return se,"RATE_LIMITED"
        self._last[k]=t; items.append({"se":se,"sent":False,"attempts":0}); self._write(items)
        return se,"QUEUED"
    def flush(self):
        items=self._read(); delivered=0
        for it in items:
            if it["sent"]: continue
            for a in range(self.max_retries):
                try:
                    for s in self.sinks: s.send(it["se"])
                    it["sent"]=True; delivered+=1; break
                except Exception:
                    it["attempts"]+=1
                    if a < self.max_retries-1: self.sleep(self.base_delay*(2**a))
            self._write(items)
        return delivered
    def pending(self): return sum(1 for i in self._read() if not i["sent"])
