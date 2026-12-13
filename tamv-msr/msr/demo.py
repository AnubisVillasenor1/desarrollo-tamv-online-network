"""Recorrido completo contra un nodo temporal real (HTTP, firmas, auditoría)."""
import socket
import tempfile
import threading
import time
from pathlib import Path

import uvicorn

from .api import create_app
from .cli import audit, init_network, remote_entries
from .client import Client
from .codec import Rejected, canonical
from .crypto import Keypair
from .edge import EdgeNode
from .ledger import Ledger, verify_proof


def main():
    with tempfile.TemporaryDirectory() as tmp:
        chain = init_network(tmp, "demo", plaintext=True)
        k = lambda name: Keypair.load(Path(tmp) / "keys" / f"{name}.key")
        ledger = Ledger(tmp, k("node"))
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(create_app(ledger), log_level="error"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        while not server.started:
            time.sleep(0.05)
        client = Client(f"http://127.0.0.1:{sock.getsockname()[1]}", chain)
        step = lambda text: print("✓", text)

        buyer, creator = Keypair.generate(), Keypair.generate()
        client.register(buyer, "comprador-demo")
        client.register(creator, "creadora-demo")
        client.send("create_cell", {"cell_id": "cell-comprador", "federation": "F5-Operacional"},
                    buyer)
        client.send("create_cell", {"cell_id": "cell-creadora", "federation": "F5-Operacional"},
                    creator)
        step("identidades híbridas Ed25519 + ML-DSA-65 y células (sin saldos, sin emisión)")

        def settle(settlement_id, risk):
            body = {"settlement_id": settlement_id, "payer_cell_id": "cell-comprador",
                    "creator_cell_id": "cell-creadora", "currency": "MXN", "total_minor": 100000,
                    "creator_bps": 8500, "fenix_bps": 500, "external_ref_commitment": "ab" * 64}
            return client.send("settlement", client.settlement_payload(
                body, k("evaluator-1"), risk, "política demo"), k("settler-1"))

        paid = settle("rep-001", 12)
        step("reparto 850 / 50 / 100 MXN registrado (el pago ocurrió por banco, no aquí)")
        try:
            settle("rep-002", 900)
        except Rejected as exc:
            step(f"riesgo 900 rechazado sin mutar estado ({exc.code})")
        client.send("attest_artifact", {
            "artifact_id": "modelo-base", "kind": "model", "level": "implemented",
            "digest_sha3_512": "11" * 64, "limitations": "sin evaluación independiente"}, creator)
        client.send("attest_artifact", {
            "artifact_id": "modelo-ajustado", "kind": "model", "level": "hypothesis",
            "digest_sha3_512": "22" * 64, "parents": ["modelo-base"],
            "limitations": "pesos no auditados"}, creator)
        client.send("attest_artifact", {
            "artifact_id": "modelo-ajustado", "kind": "model", "level": "verified",
            "digest_sha3_512": "22" * 64, "basis_sha3_512": "33" * 64,
            "limitations": "verificado solo en el conjunto demo"}, k("verifier-1"))
        step("procedencia de modelos: linaje + nivel 'verified' solo por verificador autorizado")
        edge = EdgeNode(b"\x07" * 32)
        client.send("register_edge_node", {"node_id": "esp32-rdm-01", "ed25519": edge.public},
                    k("operator-1"))
        frames = [edge.frame(6, 3, 1, f"temp={n}".encode(), route=0) for n in range(3)]
        client.send("edge_sync", {"node_id": "esp32-rdm-01", "frames": frames}, creator)
        step("nodo de borde: 3 tramas offline de 168 bytes, encadenadas y verificadas")
        client.send("reparation", {"settlement_id": "rep-001", "offender_cell_id": "cell-creadora",
                                   "amount": 85000, "reason": "caso simulado de plagio"},
                    k("council-1"), k("council-2"))
        status = client.call("/v3/msr/settlements/rep-001")["status"]
        step(f"reparación sin borrado: rep-001 ahora es {status}")
        client.send("seal_epoch", {"epoch": 1}, k("operator-1"))
        root = client.call("/v3/explorer/anchors")[0]["master_msr_root"]
        for name in ("witness-1", "witness-2"):
            client.send("witness_anchor", {"epoch": 1, "master_msr_root": root}, k(name))
        step("época sellada y cofirmada por 2 testigos (sin anclaje a cadenas públicas)")
        proof = client.call("/v3/bookpi/verify/" + paid["entry_hash"])
        assert verify_proof(proof, proof["master_msr_root"], paid["entry_hash"])
        step(f"inclusión verificada. Raíz {proof['master_msr_root'][:24]}…")
        result = audit(client.call("/v3/genesis"), remote_entries(client), client.chain)
        step(f"auditoría independiente: {result['seq']} entradas re-ejecutadas, "
             f"partida doble íntegra")
        with tempfile.TemporaryDirectory() as rep:
            (Path(rep) / "genesis.json").write_bytes(canonical(client.call("/v3/genesis")))
            replica = Ledger(rep)
            for entry in client.call("/v3/explorer/ledger?limit=200"):
                replica.ingest(entry)
            assert replica.core.head == result["head"]
            replica.close()
        step("réplica verificadora independiente llegó a la misma cabeza")
        server.should_exit = True
        thread.join(5)
        ledger.close()


if __name__ == "__main__":
    main()
