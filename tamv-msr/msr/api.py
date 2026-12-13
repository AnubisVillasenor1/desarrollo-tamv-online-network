"""API HTTP. Toda escritura es una transacción firmada; el servidor no guarda
claves de usuarios."""
import logging
import time
from collections import Counter
from pathlib import Path

from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.responses import HTMLResponse, JSONResponse, PlainTextResponse
from starlette.routing import Route

from . import __version__
from .codec import Rejected, loads
from .ledger import Ledger

log = logging.getLogger("msr")
MAX_BODY = 64 * 1024
EXPLORER = (Path(__file__).parent / "explorer.html").read_text(encoding="utf-8")
CSP = ("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
       "connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
STATUS = {"UNKNOWN_CELL": 404, "UNKNOWN_SETTLEMENT": 404, "UNKNOWN_NODE": 404,
          "UNKNOWN_EPOCH": 404, "READ_ONLY_REPLICA": 405, "NOT_FOUND": 404, "BAD_SIGNATURE": 401,
          "UNKNOWN_IDENTITY": 401, "NOT_OWNER": 403, "QUORUM": 403, "TOO_LARGE": 413,
          "RATE_LIMITED": 429, "BAD_JSON": 400, "BAD_SCHEMA": 400, "WRONG_ENDPOINT": 400}


def create_app(ledger: Ledger, rate_per_minute: int = 600) -> Starlette:
    metrics, buckets = Counter(), {}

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

    def found(value):
        if value is None:
            raise Rejected("NOT_FOUND")
        return value

    def guarded(handler):
        async def endpoint(request):
            try:
                throttle(request)
                result = await handler(request)
                return result if hasattr(result, "status_code") else JSONResponse(result)
            except Rejected as exc:
                metrics[("rejected", exc.code)] += 1
                log.info("rejected code=%s path=%s", exc.code, request.url.path)
                return JSONResponse({"status": "REJECTED", "code": exc.code, "detail": exc.detail},
                                    STATUS.get(exc.code, 422))
        return endpoint

    async def read_tx(request, allowed):
        data = bytearray()
        async for chunk in request.stream():
            data += chunk
            if len(data) > MAX_BODY:
                raise Rejected("TOO_LARGE")
        tx = loads(bytes(data))
        body = tx.get("body") if isinstance(tx, dict) else None
        kind = body.get("type") if isinstance(body, dict) else None
        if allowed and kind not in allowed:
            raise Rejected("WRONG_ENDPOINT", f"este endpoint admite: {', '.join(allowed)}")
        return tx

    def writer(*allowed):
        async def handler(request):
            tx = await read_tx(request, allowed)
            started = time.perf_counter()
            result = await run_in_threadpool(ledger.submit, tx)
            metrics["latency_sum"] += time.perf_counter() - started
            metrics["latency_count"] += 1
            log.info("accepted seq=%s type=%s", result["seq"], tx["body"]["type"])
            return JSONResponse(result, 201)
        return handler

    async def simulate(request):
        return await run_in_threadpool(ledger.simulate, await read_tx(request, ()))

    def table(name):
        with ledger.lock:
            return dict(ledger.state.tables[name])

    async def info(_):
        with ledger.lock:
            g = ledger.genesis
            return {"chain": ledger.state.chain, "network": g["network"], "version": __version__,
                    "seq": ledger.core.seq, "head": ledger.core.head, "params": g["params"],
                    "fenix_cell": g["fenix_cell"], "infra_cell": g["infra_cell"],
                    "role": "replica" if ledger.replica else "leader"}

    async def genesis(_):
        return ledger.genesis

    async def identity(request):
        record = found(table("identities").get(request.path_params["did"]))
        return {"did": request.path_params["did"], **record}

    async def cells(_):
        return list(table("cells").values())

    async def cell(request):
        return found(table("cells").get(request.path_params["id"]))

    async def position(request):
        c = found(table("cells").get(request.path_params["id"]))
        return {"cell_id": c["cell_id"], "position": c["position"], "frozen": c["frozen"]}

    async def settlement(request):
        return found(table("settlements").get(request.path_params["id"]))

    async def artifact(request):
        return found(table("artifacts").get(request.path_params["id"]))

    async def edge_node(request):
        return found(table("edge_nodes").get(request.path_params["id"]))

    async def evidence(request):
        return found(table("evidence").get(request.path_params["id"]))

    async def anchors(_):
        return [{k: v for k, v in a.items() if k != "leaves"} for a in table("anchors").values()]

    def page(request):
        try:
            after = max(0, int(request.query_params.get("after", 0)))
            limit = min(200, max(1, int(request.query_params.get("limit", 100))))
        except ValueError:
            raise Rejected("BAD_SCHEMA", "after/limit")
        return min(after, 2**53), limit

    async def entries(request):
        return await run_in_threadpool(ledger.entries, *page(request))

    async def history(request):
        cell_id = request.path_params["id"]
        found(table("cells").get(cell_id))
        rows = await run_in_threadpool(ledger.cell_history, cell_id)
        return [{"seq": e["seq"], "ts": e["ts"], "type": e["tx"]["body"]["type"],
                 "entry_hash": e["entry_hash"], "payload": e["tx"]["body"]["payload"]}
                for e in rows]

    async def event(request):
        return found(ledger.by_hash(request.path_params["hash"]))

    async def verify(request):
        return found(await run_in_threadpool(ledger.inclusion_proof,
                                             request.path_params["hash"]))

    async def stats(_):
        with ledger.lock:
            t = ledger.state.tables
            return {"entries": ledger.core.seq, "cells": len(t["cells"]),
                    "settlements": len(t["settlements"]), "evidence": len(t["evidence"]),
                    "artifacts": len(t["artifacts"]), "edge_nodes": len(t["edge_nodes"]),
                    "epochs": t["meta"]["epoch"],
                    "witnessed_epochs": sum(a["witnessed"] for a in t["anchors"].values()),
                    "unsealed": len(ledger.state.pending),
                    "frozen_cells": sum(c["frozen"] for c in t["cells"].values()),
                    "reparations": sum(len(i["reparations"]) for i in t["settlements"].values())}

    async def health(_):
        return {"status": "ok", "seq": ledger.core.seq}

    async def version(_):
        return {"version": __version__}

    async def prometheus(_):
        s = await stats(None)
        lines = [f"msr_ledger_size {s['entries']}", f"msr_cells_frozen {s['frozen_cells']}",
                 f"msr_anchor_epoch {s['epochs']}", f"msr_reparations_total {s['reparations']}",
                 f"msr_settlements_total {s['settlements']}", f"msr_artifacts_total {s['artifacts']}",
                 f"msr_epochs_witnessed {s['witnessed_epochs']}",
                 f"msr_tx_latency_seconds_sum {metrics['latency_sum']:.6f}",
                 f"msr_tx_latency_seconds_count {metrics['latency_count']}"]
        lines += [f'msr_rejected_total{{code="{k[1]}"}} {v}' for k, v in list(metrics.items())
                  if isinstance(k, tuple)]
        return PlainTextResponse("\n".join(lines) + "\n")

    async def explorer(_):
        return HTMLResponse(EXPLORER, headers={"Content-Security-Policy": CSP,
                                               "X-Content-Type-Options": "nosniff"})

    def get(path, handler):
        return Route(path, guarded(handler), methods=["GET"])

    def post(path, handler):
        return Route(path, guarded(handler), methods=["POST"])

    return Starlette(routes=[
        get("/", explorer), get("/health", health), get("/version", version),
        get("/metrics", prometheus), get("/v3/info", info), get("/v3/genesis", genesis),
        post("/v3/tx", writer()),
        post("/v3/identities", writer("register_identity")),
        get("/v3/identities/{did}", identity),
        get("/v3/msr/cells", cells), post("/v3/msr/cells", writer("create_cell")),
        get("/v3/msr/cells/{id}", cell), get("/v3/msr/cells/{id}/history", history),
        get("/v3/msr/cells/{id}/position", position),
        post("/v3/msr/settlements", writer("settlement")),
        get("/v3/msr/settlements/{id}", settlement),
        post("/v3/msr/reparation", writer("reparation")),
        post("/v3/registry/artifacts", writer("attest_artifact")),
        get("/v3/registry/artifacts/{id}", artifact),
        post("/v3/edge/nodes", writer("register_edge_node")),
        get("/v3/edge/nodes/{id}", edge_node), post("/v3/edge/sync", writer("edge_sync")),
        post("/v3/bookpi/witness", writer("witness_anchor")),
        post("/v3/bookpi/evidence", writer("evidence")),
        get("/v3/bookpi/evidence/{id}", evidence),
        post("/v3/bookpi/seal-epoch", writer("seal_epoch")),
        get("/v3/bookpi/events/{hash}", event), get("/v3/bookpi/anchors", anchors),
        get("/v3/bookpi/verify/{hash}", verify),
        post("/v3/guard/simulate", simulate),
        post("/v3/guard/freeze", writer("freeze")),
        post("/v3/guard/unfreeze", writer("unfreeze")),
        get("/v3/explorer/ledger", entries), get("/v3/explorer/cells/{id}/history", history),
        get("/v3/explorer/anchors", anchors), get("/v3/explorer/stats", stats),
    ])
