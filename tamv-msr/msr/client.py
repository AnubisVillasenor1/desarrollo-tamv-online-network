"""Cliente mínimo: firma localmente y envía. Las claves nunca salen del equipo."""
import hashlib
import json
import time
import urllib.error
import urllib.parse
import urllib.request

from . import rules
from .codec import Rejected, canonical


def _assert_http_url(url: str) -> str:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("https", "http") or not parsed.netloc:
        raise Rejected("UNSUPPORTED_URL_SCHEME", "only http/https URLs are allowed")
    return url


class Client:
    def __init__(self, url: str, chain: str):
        """`chain` es el hash de genesis confiado: nunca se toma del nodo al firmar."""
        self.url = _assert_http_url(url.rstrip("/"))
        self.chain = chain
        self._checked = False

    def call(self, path, data=None):
        target = _assert_http_url(self.url + path)
        request = urllib.request.Request(
            target, data=canonical(data) if data is not None else None,
            headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.load(response)
        except urllib.error.HTTPError as exc:
            try:
                body = json.load(exc)
                raise Rejected(body["code"], body.get("detail", ""))
            except (ValueError, KeyError):
                raise Rejected("HTTP_ERROR", str(exc.code))
        except urllib.error.URLError as exc:
            raise Rejected("NODE_UNREACHABLE", f"{self.url}: {exc.reason}")

    def check_chain(self):
        if not self._checked:
            remote = self.call("/v3/info")["chain"]
            if remote != self.chain:
                raise Rejected("WRONG_CHAIN", f"el nodo sirve {remote}")
            self._checked = True

    def nonce(self, did):
        try:
            return self.call("/v3/identities/" + urllib.parse.quote(did, safe=":"))["nonce"]
        except Rejected as exc:
            if exc.code == "NOT_FOUND":
                return 0
            raise

    def build(self, kind, payload, keys, ttl=600, simulate=False):
        self.check_chain()
        body = {"chain": self.chain, "type": kind, "actor": keys[0].did,
                "nonce": self.nonce(keys[0].did), "expires": int(time.time()) + ttl,
                "payload": payload}
        return {"body": body, "signatures": [k.sign("tx-sim" if simulate else "tx", body) for k in keys]}

    def send(self, kind, payload, *keys):
        return self.call("/v3/tx", self.build(kind, payload, list(keys)))

    def register(self, key, alias=None):
        payload = {"public": key.public, **({"alias": alias} if alias else {})}
        return self.send("register_identity", payload, key)

    def settlement_payload(self, settlement: dict, evaluator, risk_score: int, policy: str,
                           ttl=600):
        """Lo que en producción haría el servicio EOCT: atestiguar el riesgo."""
        self.check_chain()
        att = {"risk_score": risk_score, "expires": int(time.time()) + ttl,
               "policy_hash": hashlib.sha3_256(policy.encode()).hexdigest()}
        att["signature"] = evaluator.sign(
            "eoct", rules.attestation_body(self.chain, settlement, att))
        return {**settlement, "eoct": att}
