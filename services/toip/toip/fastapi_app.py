"""Adaptador OPCIONAL FastAPI. Delegación mínima hacia TOIPService.
NOTA: no fue ejecutado en el entorno de desarrollo (FastAPI no estaba instalado).
Las pruebas oficiales usan toip/http_api.py."""
import base64
from typing import Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from .core import TOIPError
from .service import TOIPService

svc = TOIPService()
app = FastAPI(title="TOIP", version="0.2.0")


class IssuerIn(BaseModel):
    issuer_id: str
    public_key: str


class RecordIn(BaseModel):
    record: dict
    content_b64: Optional[str] = None


class VerifyIn(BaseModel):
    content_b64: str
    claimed_classification: Optional[str] = None


def _guard(fn, *a):
    try:
        return fn(*a)
    except TOIPError as e:
        raise HTTPException(422, str(e))


@app.post("/v1/issuers", status_code=201)
def issuers(b: IssuerIn):
    return {"key_id": _guard(svc.register_issuer, b.issuer_id, b.public_key)}


@app.post("/v1/records", status_code=201)
def records(b: RecordIn):
    content = base64.b64decode(b.content_b64, validate=True) if b.content_b64 else None
    return _guard(svc.submit, b.record, content)


@app.get("/v1/records/{rid}")
def get_record(rid: str):
    r = svc.get(rid)
    if not r:
        raise HTTPException(404)
    return r


@app.get("/v1/lineage/{rid}")
def lineage(rid: str):
    return svc.lineage(rid)


@app.get("/v1/records/{rid}/proof")
def proof(rid: str):
    r = svc.proof(rid)
    if not r:
        raise HTTPException(404)
    return r


@app.post("/v1/verify")
def verify(b: VerifyIn):
    return svc.verify_content(base64.b64decode(b.content_b64, validate=True), b.claimed_classification)


@app.get("/v1/log/checkpoint")
def checkpoint(anchor: bool = False):
    return svc.checkpoint(anchor)


@app.get("/v1/log/integrity")
def integrity():
    return svc.integrity()
