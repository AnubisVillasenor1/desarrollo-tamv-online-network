"""Demostración: original -> ampliación (IA) -> resumen -> verificación."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from toip.core import Signer
from toip.service import TOIPService

svc = TOIPService()
tamv = Signer("TAMV Online Network")
svc.register_issuer(tamv.issuer_id, tamv.public_b64)

A = "TAMV Online Network es una iniciativa tecnológica independiente.".encode()
B = "TAMV Online Network es una iniciativa independiente que desarrolla infraestructura tecnológica.".encode()
C = "TAMV: iniciativa independiente de infraestructura.".encode()

a = tamv.primary(A); svc.submit(a, A)
b = tamv.derived(B, [a], "EXPANSION", tool={"name": "ia-demo"}); svc.submit(b, B)
c = tamv.derived(C, [b], "SUMMARY"); svc.submit(c, C)

for name, data, claimed in [("A", A, None), ("B", B, None), ("C", C, "PRIMARY"), ("texto desconocido", b"otro texto", None)]:
    r = svc.verify_content(data, claimed)
    print(f"{name:18s} -> {r['status']}")
print("Linaje de C:", [x["classification"] for x in svc.lineage(c["payload"]["record_id"])["chain"]])
print("Integridad del log:", svc.integrity())
