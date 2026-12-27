"""Línea de comandos del nodo, operadores, usuarios y auditores."""
import argparse
import hashlib
import json
import logging
import os
import sys
import time
from pathlib import Path

from .client import Client
from .codec import Rejected, canonical, hobj, loads
from .crypto import Keypair
from . import rules
from .ledger import Replayer, verify_proof

ROLE_KEYS = ["node", "council-1", "council-2", "council-3", "guardian-1", "guardian-2",
             "witness-1", "witness-2", "witness-3", "evaluator-1", "issuer-1", "settler-1",
             "verifier-1", "operator-1"]


def passphrase():
    return os.environ.get("MSR_PASSPHRASE") or None


def load_key(path):
    return Keypair.load(path, passphrase())


def init_network(data_dir, network="tamv-msr-pilot", plaintext=False, validators=0):
    data, keys_dir = Path(data_dir), Path(data_dir) / "keys"
    if (data / "genesis.json").exists():
        raise Rejected("ALREADY_INITIALIZED", str(data))
    secret = None if plaintext else passphrase()
    if not secret and not plaintext:
        raise Rejected("NO_PASSPHRASE", "define MSR_PASSPHRASE o usa --insecure-plaintext-keys")
    keys_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
    keys = {name: Keypair.generate() for name in ROLE_KEYS}
    for name, key in keys.items():
        key.save(keys_dir / f"{name}.key", secret)
    dids = {name: key.did for name, key in keys.items()}
    if validators:  # red BFT: n = 3f + 1 validadores (mínimo 4)
        if validators < 4:
            raise Rejected("BAD_VALIDATORS", "se necesitan al menos 4 validadores (3f+1, f>=1)")
        vkeys = {f"validator-{i}": Keypair.generate() for i in range(1, validators + 1)}
        for name, key in vkeys.items():
            key.save(keys_dir / f"{name}.key", secret)

    def group(prefix, threshold):
        return {"members": [d for n, d in dids.items() if n.startswith(prefix)],
                "threshold": threshold}

    genesis = {
        "network": network, "created": int(time.time()),
        "params": {"eoct_max_risk": 150, "creator_min_bps": 7500, "fenix_bps": 500,
                   "currencies": ["MXN", "USD", "EUR"]},
        "fenix_cell": "cell-fondo-fenix", "infra_cell": "cell-infraestructura",
        "node_public": keys["node"].public,
        **({"validators": [k.public for k in vkeys.values()]} if validators else {}),
        "identities": [k.public for n, k in keys.items() if n != "node"],
        "roles": {"council": group("council", 2), "guardians": group("guardian", 1),
                  "witnesses": group("witness", 2), "evaluators": group("evaluator", 1),
                  "operators": group("operator", 1)},
        "issuers": {"F1-Cognitiva": [dids["evaluator-1"]],
                    "F2-Gobierno": group("council", 2)["members"],
                    "F7-Estrategica": [dids["operator-1"]],
                    "credentials": [dids["issuer-1"]], "settlements": [dids["settler-1"]],
                    "verifiers": [dids["verifier-1"]]},
    }
    (data / "genesis.json").write_bytes(canonical(genesis))
    return hobj("genesis", genesis)


def audit(genesis, batches, expected_chain=None, checkpoint=None):
    """Re-ejecuta todo el historial y devuelve un resumen verificable."""
    chain = hobj("genesis", genesis)
    if expected_chain and chain != expected_chain:
        raise Rejected("GENESIS_MISMATCH", chain)
    core, seen = Replayer(genesis), None
    for entry in batches:
        core.replay(entry)
        if checkpoint and entry["seq"] == checkpoint[0]:
            seen = entry["entry_hash"]
    core.state.check_invariants()
    if checkpoint and checkpoint[0] and seen != checkpoint[1]:
        raise Rejected("HISTORY_REWRITTEN", f"no coincide el punto de control seq {checkpoint[0]}")
    return {"ok": True, "chain": chain, "seq": core.seq, "head": core.head,
            "artifacts": len(core.state.tables["artifacts"]),
            "epochs": core.state.tables["meta"]["epoch"]}


def settlement_of(args, client):
    return {"settlement_id": args.id, "payer_cell_id": args.payer, "creator_cell_id": args.to,
            "currency": args.currency, "total_minor": args.amount,
            "creator_bps": args.creator_bps,
            "fenix_bps": client.call("/v3/info")["params"]["fenix_bps"],
            "external_ref_commitment": sha3_512_file(args.receipt_file)}


def follow(args):
    """Réplica: no confía en el líder. Cada entrada se re-ejecuta y se verifica."""
    from .ledger import Ledger
    if not args.chain:
        raise Rejected("CHAIN_NOT_PINNED", "define MSR_CHAIN o --chain")
    client = Client(args.url, args.chain)
    data = Path(args.data)
    if not (data / "genesis.json").exists():
        genesis = client.call("/v3/genesis")
        if hobj("genesis", genesis) != args.chain:
            raise Rejected("GENESIS_MISMATCH", "el líder sirve otra red")
        data.mkdir(parents=True, exist_ok=True)
        (data / "genesis.json").write_bytes(canonical(genesis))
    ledger = Ledger(data)
    try:
        while True:
            batch = client.call(f"/v3/explorer/ledger?after={ledger.core.seq}&limit=200")
            for entry in batch:
                ledger.ingest(entry)
            if not batch:
                if args.interval <= 0:
                    return {"ok": True, "chain": ledger.state.chain, "seq": ledger.core.seq,
                            "head": ledger.core.head}
                time.sleep(args.interval)
    finally:
        ledger.close()


def remote_entries(client):
    after = 0
    while batch := client.call(f"/v3/explorer/ledger?after={after}&limit=200"):
        yield from batch
        after = batch[-1]["seq"]


def local_entries(data_dir):
    import sqlite3
    db = sqlite3.connect(f"file:{Path(data_dir).resolve() / 'ledger.db'}?mode=ro", uri=True)
    try:
        for (data,) in db.execute("SELECT data FROM entries ORDER BY seq"):
            yield loads(data)
    finally:
        db.close()


def build_parser():
    parser = argparse.ArgumentParser(prog="msr", description="Nodo TAMV MSR")
    sub = parser.add_subparsers(dest="cmd", required=True)

    def cmd(name, helptext):
        p = sub.add_parser(name, help=helptext)
        return p

    p = cmd("init", "crear génesis y claves de una red nueva")
    p.add_argument("--data", default="data")
    p.add_argument("--network", default="tamv-msr-pilot")
    p.add_argument("--insecure-plaintext-keys", action="store_true")
    p.add_argument("--validators", type=int, default=0,
                   help="red BFT con N validadores (mínimo 4); 0 = un solo secuenciador")
    p = cmd("validator", "arrancar un validador de una red BFT (HTTP entre validadores)")
    p.add_argument("--data", default="data")
    p.add_argument("--key", required=True, help="archivo .key del validador")
    p.add_argument("--peers", required=True,
                   help='JSON {"<did validador>": "https://host:puerto", ...} o @archivo.json')
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8787)
    p = cmd("anchor", "exportar la declaración de ancla de una época para publicarla")
    p.add_argument("--data", default="data")
    p.add_argument("--epoch", type=int, required=True)
    p = cmd("serve", "arrancar el nodo")
    p.add_argument("--data", default="data")
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8787)
    p.add_argument("--node-key")
    p.add_argument("--replica", action="store_true", help="solo lectura: sin clave de nodo")
    p = cmd("keygen", "crear una identidad ID-NVIDA")
    p.add_argument("out")
    p.add_argument("--insecure-plaintext-keys", action="store_true")

    def net(p, keys=True):
        p.add_argument("--url", default=os.environ.get("MSR_URL", "http://127.0.0.1:8787"))
        p.add_argument("--chain", default=os.environ.get("MSR_CHAIN"),
                       help="hash de génesis que confías (o MSR_CHAIN)")
        if keys:
            p.add_argument("--key", action="append", required=True,
                           help="repetir para reunir quórum; la primera es el actor")
        return p

    p = net(cmd("register", "registrar identidad"))
    p.add_argument("--alias")
    p = net(cmd("tx", "enviar cualquier transacción firmada"))
    p.add_argument("type")
    p.add_argument("payload", help="JSON, o @archivo.json")
    p.add_argument("--simulate", action="store_true")
    def split_args(p):
        p.add_argument("--id", required=True)
        p.add_argument("--payer", required=True, help="célula pagadora")
        p.add_argument("--to", required=True, help="célula creadora")
        p.add_argument("--currency", default="MXN")
        p.add_argument("--amount", type=int, required=True, help="unidades menores (centavos)")
        p.add_argument("--creator-bps", type=int, default=8500)
        p.add_argument("--receipt-file", required=True,
                       help="comprobante del pago externo; solo se envía su hash")

    p = net(cmd("settle", "registrar el reparto de un pago hecho fuera del ledger"))
    split_args(p)
    p.add_argument("--attestation", required=True, help="JSON producido por `attest`")
    p = net(cmd("attest", "evaluador EOCT: firmar el riesgo de un reparto"), keys=False)
    p.add_argument("--evaluator-key", required=True)
    p.add_argument("--risk", type=int, required=True)
    p.add_argument("--policy", required=True, help="archivo de la política aplicada")
    split_args(p)
    p = net(cmd("register-work", "BookPI: registrar la huella de un archivo"))
    p.add_argument("file")
    p.add_argument("--id", required=True)
    p.add_argument("--federation", default="F4-Memoria")
    p.add_argument("--uri")
    net(cmd("seal", "sellar la época heptafederada"))
    p = net(cmd("witness", "cofirmar la raíz maestra de una época (re-audita antes)"))
    p.add_argument("--epoch", type=int, required=True)
    p = net(cmd("attest-artifact", "registrar procedencia de código, build, modelo o datos"))
    p.add_argument("file")
    p.add_argument("--id", required=True)
    p.add_argument("--kind", required=True, choices=sorted(rules.ARTIFACT_KINDS))
    p.add_argument("--level", default="implemented", choices=rules.LEVELS)
    p.add_argument("--limitations", required=True, help="lo que NO se afirma (obligatorio)")
    p.add_argument("--claims")
    p.add_argument("--uri")
    p.add_argument("--parent", action="append", default=[])
    p.add_argument("--basis-file", help="informe de verificación (verified/certified)")
    p = net(cmd("edge-register", "registrar un nodo de borde (operadores)"))
    p.add_argument("--node", required=True)
    p.add_argument("--pubkey", required=True, help="Ed25519 del nodo, hex")
    p = net(cmd("edge-sync", "volcar tramas BookPI de un nodo de borde"))
    p.add_argument("--node", required=True)
    p.add_argument("frames", help="archivo con una trama hex por línea")
    p = cmd("follow", "réplica verificadora: copia y re-ejecuta el ledger de un líder")
    p.add_argument("--data", default="replica")
    p.add_argument("--url", required=True)
    p.add_argument("--chain", default=os.environ.get("MSR_CHAIN"))
    p.add_argument("--interval", type=float, default=5, help="segundos; 0 = una sola pasada")
    p = net(cmd("audit", "auditar un nodo remoto re-ejecutando todo"), keys=False)
    p.add_argument("--checkpoint", help="archivo de punto de control; se crea o actualiza")
    p = cmd("verify", "auditar el ledger local")
    p.add_argument("--data", default="data")
    p = cmd("backup", "copia consistente del ledger (con el nodo en marcha)")
    p.add_argument("--data", default="data")
    p.add_argument("out", help="directorio nuevo")
    p = cmd("verify-proof", "comprobar una prueba de inclusión")
    p.add_argument("proof")
    p.add_argument("--master-root", required=True)
    p.add_argument("--entry-hash", required=True, help="la entrada que quieres demostrar")
    return parser


def sha3_512_file(path):
    with open(path, "rb") as handle:
        return hashlib.file_digest(handle, "sha3_512").hexdigest()


def run(args):
    if args.cmd == "init":
        chain = init_network(args.data, args.network, args.insecure_plaintext_keys, args.validators)
        return {"initialized": args.data, "chain": chain,
                "next": "saca las claves de gobierno del servidor (todo salvo keys/node.key)"}
    if args.cmd == "keygen":
        if not passphrase() and not args.insecure_plaintext_keys:
            raise Rejected("NO_PASSPHRASE", "define MSR_PASSPHRASE o usa --insecure-plaintext-keys")
        key = Keypair.generate()
        key.save(args.out, None if args.insecure_plaintext_keys else passphrase())
        return {"did": key.did, "file": args.out}
    if args.cmd == "serve":
        import uvicorn

        from .api import create_app
        from .ledger import Ledger
        logging.basicConfig(level=logging.INFO,
                            format='{"ts":"%(asctime)s","level":"%(levelname)s","msg":"%(message)s"}')
        key = None if args.replica else load_key(
            args.node_key or Path(args.data) / "keys" / "node.key")
        ledger = Ledger(args.data, key)
        print(f"MSR chain={ledger.state.chain} seq={ledger.core.seq}", flush=True)
        uvicorn.run(create_app(ledger), host=args.host, port=args.port, log_level="warning")
        return None
    if args.cmd == "validator":
        import uvicorn

        from .ledger import Ledger
        from .netbft import BftNode, create_app
        raw = args.peers
        peers = loads(Path(raw[1:]).read_bytes() if raw.startswith("@") else raw.encode())
        ledger = Ledger(args.data, None)
        node = BftNode(ledger, load_key(args.key), peers)
        node.start()
        print(f"VALIDATOR chain={ledger.state.chain} seq={ledger.core.seq} "
              f"n={node.v.n} quorum={node.v.q}", flush=True)
        try:
            uvicorn.run(create_app(node), host=args.host, port=args.port, log_level="warning")
        finally:
            node.close()
        return None
    if args.cmd == "anchor":
        from .anchor import export_anchor
        from .ledger import Ledger
        ledger = Ledger(args.data, None)  # solo lectura: no hace falta la clave del nodo
        try:
            return export_anchor(ledger, args.epoch)
        finally:
            ledger.close()
    if args.cmd == "verify":
        genesis = loads((Path(args.data) / "genesis.json").read_bytes())
        return audit(genesis, local_entries(args.data))
    if args.cmd == "backup":
        import sqlite3
        out = Path(args.out)
        out.mkdir(parents=True)
        source = sqlite3.connect(Path(args.data) / "ledger.db")
        target = sqlite3.connect(out / "ledger.db")
        source.backup(target)
        source.close()
        target.close()
        (out / "genesis.json").write_bytes((Path(args.data) / "genesis.json").read_bytes())
        genesis = loads((out / "genesis.json").read_bytes())
        return audit(genesis, local_entries(out))
    if args.cmd == "verify-proof":
        proof = loads(Path(args.proof).read_bytes())
        if not verify_proof(proof, args.master_root, args.entry_hash):
            raise Rejected("PROOF_INVALID")
        return {"ok": True, "entry_hash": args.entry_hash, "federation": proof["federation"]}

    if args.cmd == "follow":
        return follow(args)
    if args.cmd != "audit" and not args.chain:
        raise Rejected("CHAIN_NOT_PINNED", "define MSR_CHAIN o --chain para firmar")
    client = Client(args.url, args.chain)
    if args.cmd == "audit":
        point, path = None, Path(args.checkpoint) if args.checkpoint else None
        if path and path.exists():
            saved = loads(path.read_bytes())
            point = (saved["seq"], saved["head"])
            args.chain = args.chain or saved["chain"]
        result = audit(client.call("/v3/genesis"), remote_entries(client), args.chain, point)
        if path:
            path.write_bytes(canonical({k: result[k] for k in ("chain", "seq", "head")}))
        return result
    if args.cmd == "attest":
        policy = Path(args.policy).read_text(encoding="utf-8")
        return client.settlement_payload(settlement_of(args, client), load_key(args.evaluator_key),
                                         args.risk, policy)

    keys = [load_key(k) for k in args.key]
    if args.cmd == "register":
        return {"did": keys[0].did, **client.register(keys[0], args.alias)}
    if args.cmd == "tx":
        text = Path(args.payload[1:]).read_bytes() if args.payload.startswith("@") else args.payload
        tx = client.build(args.type, loads(text), keys, simulate=args.simulate)
        return client.call("/v3/guard/simulate" if args.simulate else "/v3/tx", tx)
    if args.cmd == "settle":
        payload = loads(Path(args.attestation).read_bytes())
        wanted = settlement_of(args, client)
        if any(payload.get(k) != v for k, v in wanted.items()):
            raise Rejected("ATTESTATION_MISMATCH", "la atestación es de otro reparto")
        return client.send("settlement", payload, *keys)
    if args.cmd == "witness":
        anchors = {a["epoch"]: a for a in client.call("/v3/explorer/anchors")}
        if args.epoch not in anchors:
            raise Rejected("UNKNOWN_EPOCH", str(args.epoch))
        return client.send("witness_anchor", {"epoch": args.epoch,
                                              "master_msr_root": anchors[args.epoch]["master_msr_root"]},
                           *keys)
    if args.cmd == "attest-artifact":
        payload = {"artifact_id": args.id, "kind": args.kind, "level": args.level,
                   "digest_sha3_512": sha3_512_file(args.file), "limitations": args.limitations,
                   **({"claims": args.claims} if args.claims else {}),
                   **({"source_uri": args.uri} if args.uri else {}),
                   **({"parents": args.parent} if args.parent else {}),
                   **({"basis_sha3_512": sha3_512_file(args.basis_file)} if args.basis_file else {})}
        return client.send("attest_artifact", payload, *keys)
    if args.cmd == "edge-register":
        return client.send("register_edge_node", {"node_id": args.node, "ed25519": args.pubkey},
                           *keys)
    if args.cmd == "edge-sync":
        frames = [x.strip() for x in Path(args.frames).read_text().splitlines() if x.strip()]
        return client.send("edge_sync", {"node_id": args.node, "frames": frames[:32]}, *keys)
    if args.cmd == "register-work":
        payload = {"evidence_id": args.id, "federation": args.federation,
                   "payload_sha3_512": sha3_512_file(args.file),
                   **({"doi_or_uri": args.uri} if args.uri else {})}
        return client.send("evidence", payload, *keys)
    if args.cmd == "seal":
        epoch = client.call("/v3/explorer/stats")["epochs"] + 1
        return client.send("seal_epoch", {"epoch": epoch}, *keys)


def main(argv=None):
    args = build_parser().parse_args(argv)
    try:
        result = run(args)
    except Rejected as exc:
        print(json.dumps({"status": "REJECTED", "code": exc.code, "detail": exc.detail},
                         ensure_ascii=False), file=sys.stderr)
        return 1
    except FileNotFoundError as exc:
        print(f"no existe el archivo: {exc.filename}", file=sys.stderr)
        return 1
    if result is not None:
        print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0
