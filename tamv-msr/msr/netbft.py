"""Transporte HTTP entre validadores (0.3.0): convierte el núcleo BFT en un nodo de red.

Seguridad: la integridad no depende del transporte. Cada voto y propuesta lleva firma híbrida
de un validador del génesis; cada transacción, la de su autor. Un mensaje falso o alterado se
descarta. El transporte NO cifra: ponlo detrás de TLS (proxy inverso) si no quieres que un
observador de la red vea las transacciones, que de todos modos son públicas en el ledger."""
import json
import logging
import queue
import threading
import time
import urllib.request
from collections import Counter

from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse
from starlette.routing import Route

from . import __version__
from .bft import Validator
from .client import _assert_http_url
from .codec import Rejected, canonical, hobj, loads

log = logging.getLogger("msr.bft")
MAX_BODY = 512 * 1024
TIMEOUTS = {"propose": 1.5, "prevote": 1.0, "precommit": 1.0, "delta": 0.5}


class Peer(threading.Thread):
    """Cola de salida hacia un par. Si no responde, se descartan mensajes: la
    retransmisión periódica y la sincronización de estado cubren lo perdido."""

    def __init__(self, did, url):
        super().__init__(daemon=True, name=f"bft-peer-{did[-6:]}")
        self.did, self.url, self.q, self.stop = did, _assert_http_url(url.rstrip("/")), \
            queue.Queue(maxsize=2000), threading.Event()
        self.failures = 0

    def send(self, msg):
        try:
            self.q.put_nowait(msg)
        except queue.Full:
            try:
                self.q.get_nowait()  # descarta el más viejo
                self.q.put_nowait(msg)
            except (queue.Empty, queue.Full):
                pass

    def run(self):
        while not self.stop.is_set():
            try:
                msg = self.q.get(timeout=0.2)
            except queue.Empty:
                continue
            try:
                req = urllib.request.Request(self.url + "/bft/msg", data=canonical(msg),
                                             headers={"Content-Type": "application/json"})
                urllib.request.urlopen(req, timeout=3).close()
                self.failures = 0
            except Exception:
                self.failures += 1
                self.stop.wait(min(2.0, 0.1 * self.failures))


class BftNode:
    def __init__(self, ledger, key, peers: dict, clock=time.time, timeouts=None,
                 resend_every=1.0, sync_every=1.5):
        self.v = Validator(ledger, key, clock)
        unknown = set(peers) - set(self.v.table) | ({key.did} & set(peers))
        if unknown:
            raise Rejected("BAD_PEERS", "los pares deben ser otros validadores del génesis")
        self.peers = {did: Peer(did, url) for did, url in peers.items()}
        self.lock = threading.RLock()
        self.timeouts = {**TIMEOUTS, **(timeouts or {})}
        self.resend_every, self.sync_every = resend_every, sync_every
        self.stop, self.metrics, self.thread = threading.Event(), Counter(), None
        self._key = self._deadline = None
        self._last_resend = self._last_sync = time.monotonic()

    # --- ciclo de vida ---------------------------------------------------------------
    def start(self):
        for peer in self.peers.values():
            peer.start()
        self.thread = threading.Thread(target=self._loop, daemon=True, name="bft-loop")
        self.thread.start()

    def close(self):
        self.stop.set()
        for peer in self.peers.values():
            peer.stop.set()
        if self.thread:
            self.thread.join(timeout=3)

    def broadcast(self, msgs):
        for msg in msgs:
            for peer in self.peers.values():
                peer.send(msg)

    # --- entrada ----------------------------------------------------------------------
    def receive(self, msg):
        with self.lock:
            out = self.v.receive(msg)
        self.broadcast(out)

    def submit(self, tx):
        """Acepta una transacción de un cliente: se valida, se guarda y se difunde."""
        with self.lock:
            self.v._on_tx({"tx": tx})
            self.metrics["tx_accepted"] += 1
        self.broadcast([{"t": "tx", "tx": tx}])
        return {"status": "ACCEPTED", "tx_hash": hobj("tx", tx["body"])}

    def status(self):
        with self.lock:
            v = self.v
            return {"version": __version__, "chain": v.chain, "height": v.ledger.core.seq,
                    "head": v.ledger.core.head, "round": v.round, "step": v.step,
                    "mempool": len(v.mempool), "evidence": len(v.evidence),
                    "validators": v.n, "quorum": v.q, "peers_failing": sorted(
                        p.did for p in self.peers.values() if p.failures)}

    def entries(self, after, limit=50):
        return self.v.ledger.entries(after, limit)

    # --- bucle de tiempo ---------------------------------------------------------------
    def _loop(self):
        while not self.stop.wait(0.05):
            try:
                self._tick()
            except Exception:  # un fallo aquí no debe matar al nodo: se registra y sigue
                log.exception("tick")
                self.metrics["tick_errors"] += 1

    def _tick(self):
        now, out = time.monotonic(), []
        with self.lock:
            v = self.v
            if v.step == "idle":
                self._key = None
                out += v.kick()
            else:
                key = (v.height, v.round, v.step)
                if key != self._key:
                    self._key = key
                    self._deadline = now + self.timeouts[v.step] + v.round * self.timeouts["delta"]
                elif now >= self._deadline:
                    self._key = None
                    self.metrics["timeouts_" + v.step] += 1
                    out += v.on_timeout()
            if now - self._last_resend >= self.resend_every and v.step != "idle":
                self._last_resend = now
                out += v.gossip_state()
        self.broadcast(out)
        if now - self._last_sync >= self.sync_every:
            self._last_sync = now
            self._sync()

    def _sync(self):
        """Transferencia de estado: pide a un par las entradas que me faltan. El par no es de
        fiar; cada entrada trae certificado y se re-ejecuta entera antes de aceptarla."""
        for peer in list(self.peers.values()):
            try:
                with urllib.request.urlopen(peer.url + "/bft/status", timeout=2) as r:
                    theirs = json.load(r)["height"]
                with self.lock:
                    mine = self.v.ledger.core.seq
                if theirs <= mine:
                    continue
                url = f"{peer.url}/bft/entries?after={mine}"
                with urllib.request.urlopen(url, timeout=5) as r:
                    batch = loads(r.read(8 * 1024 * 1024))["entries"]
                with self.lock:
                    out = self.v.catch_up(batch)
                self.metrics["synced_from_peer"] += 1
                self.broadcast(out)
                return
            except Exception:
                continue


def create_app(node: BftNode, rate_per_minute: int = 6000) -> Starlette:
    buckets = {}

    def throttle(request):
        ip = request.client.host if request.client else "?"
        now = time.monotonic()
        if len(buckets) > 10000:
            buckets.clear()
        tokens, last = buckets.get(ip, (rate_per_minute, now))
        tokens = min(rate_per_minute, tokens + (now - last) * rate_per_minute / 60)
        if tokens < 1:
            raise Rejected("RATE_LIMITED")
        buckets[ip] = (tokens - 1, now)

    async def body_of(request):
        raw = b""
        async for chunk in request.stream():
            raw += chunk
            if len(raw) > MAX_BODY:
                raise Rejected("TOO_LARGE")
        return loads(raw)

    def guarded(handler, status_ok=200):
        async def endpoint(request):
            try:
                throttle(request)
                return JSONResponse(await handler(request), status_ok)
            except Rejected as exc:
                code = {"TOO_LARGE": 413, "RATE_LIMITED": 429, "BAD_JSON": 400,
                        "BAD_SCHEMA": 400}.get(exc.code, 422)
                return JSONResponse({"status": "REJECTED", "code": exc.code,
                                     "detail": exc.detail}, code)
        return endpoint

    async def msg(request):
        data = await body_of(request)
        if not isinstance(data, dict) or data.get("t") not in ("proposal", "vote", "tx"):
            raise Rejected("BAD_SCHEMA", "mensaje desconocido")
        await run_in_threadpool(node.receive, data)
        return {"ok": True}

    async def tx(request):
        data = await body_of(request)
        try:
            return await run_in_threadpool(node.submit, data)
        except (KeyError, TypeError, ValueError):
            raise Rejected("BAD_SCHEMA", "transacción mal formada")

    async def status(request):
        return await run_in_threadpool(node.status)

    async def entries(request):
        try:
            after = int(request.query_params.get("after", "0"))
        except ValueError:
            raise Rejected("BAD_SCHEMA", "after")
        if after < 0:
            raise Rejected("BAD_SCHEMA", "after")
        return {"entries": await run_in_threadpool(node.entries, after)}

    return Starlette(routes=[
        Route("/bft/msg", guarded(msg), methods=["POST"]),
        Route("/bft/status", guarded(status)),
        Route("/bft/entries", guarded(entries)),
        Route("/v3/tx", guarded(tx, 202), methods=["POST"]),
        Route("/v3/info", guarded(status)),
    ])
