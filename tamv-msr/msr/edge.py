"""Trama BookPI de borde (Zephyr/ESP32/RISC-V): 168 bytes fijos, little-endian.

0..103 datos firmados, 104..167 firma Ed25519. La especificación original declaraba
payload[32] (struct de 152 bytes) pero también 168 bytes y firma sobre 0..103: solo
es coherente con payload[48], que es lo que se implementa aquí.
"""
import hashlib
import re
import struct

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization as ser
from cryptography.hazmat.primitives.asymmetric import ed25519

from .codec import Rejected

MAGIC = 0x54414D56  # "TAMV"
BODY = struct.Struct("<IBBBBQQ32s48s")
SIGNED_LEN, FRAME_LEN = BODY.size, BODY.size + 64
ZERO_TIP = "00" * 32
FRAME_HEX = re.compile(rf"[0-9a-f]{{{FRAME_LEN * 2}}}\Z")


def tip_of(raw: bytes) -> str:
    return hashlib.sha256(raw[:SIGNED_LEN]).hexdigest()


def parse(hexframe) -> dict:
    if not isinstance(hexframe, str) or not FRAME_HEX.match(hexframe):
        raise Rejected("BAD_FRAME", "se esperan 336 hex minúsculos (168 bytes)")
    raw = bytes.fromhex(hexframe)
    magic, fed, level, sub, route, ts_ms, seq, prev, payload = BODY.unpack(raw[:SIGNED_LEN])
    if magic != MAGIC or not (1 <= fed <= 7) or level > 10 or sub > 10 or route > 4:
        raise Rejected("BAD_FRAME", "cabecera inválida")
    return {"raw": raw, "federation": fed, "level": level, "sublevel": sub, "route": route,
            "ts_ms": ts_ms, "seq": seq, "prev": prev.hex(), "payload": payload.hex(),
            "sig": raw[SIGNED_LEN:]}


def check_signature(frame: dict, public_hex: str):
    try:
        ed25519.Ed25519PublicKey.from_public_bytes(bytes.fromhex(public_hex)).verify(
            frame["sig"], frame["raw"][:SIGNED_LEN])
    except (InvalidSignature, ValueError):
        raise Rejected("BAD_FRAME_SIGNATURE")


class EdgeNode:
    """Simula el firmware: encadena, numera y firma. Útil para pruebas y demos."""

    def __init__(self, seed: bytes):
        self._key = ed25519.Ed25519PrivateKey.from_private_bytes(seed)
        self.public = self._key.public_key().public_bytes(
            ser.Encoding.Raw, ser.PublicFormat.Raw).hex()
        self.seq, self.tip = 0, bytes(32)

    def frame(self, federation: int, level: int, sublevel: int, payload: bytes,
              route: int = 0, ts_ms: int = 0) -> str:
        self.seq += 1
        body = BODY.pack(MAGIC, federation, level, sublevel, route, ts_ms, self.seq, self.tip,
                         payload.ljust(48, b"\0"))
        raw = body + self._key.sign(body)
        self.tip = hashlib.sha256(body).digest()
        return raw.hex()
