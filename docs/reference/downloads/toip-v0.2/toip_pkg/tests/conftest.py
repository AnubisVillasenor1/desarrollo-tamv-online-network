import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import pytest
from toip.core import Signer
from toip.service import TOIPService
from toip.adapters.bookpi import InMemoryBookPI
from toip.adapters.msr import InMemoryAnchor


@pytest.fixture
def env():
    bp, an = InMemoryBookPI(), InMemoryAnchor()
    svc = TOIPService(bookpi=bp, anchor=an)
    tamv = Signer("TAMV Online Network")
    svc.register_issuer(tamv.issuer_id, tamv.public_b64)
    return svc, tamv, bp, an
