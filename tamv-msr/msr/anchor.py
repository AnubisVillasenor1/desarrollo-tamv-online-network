"""Declaración de ancla (0.3.0): la raíz maestra de una época en un documento corto y
autocontenido que puedes publicar donde quieras (repositorio, prensa, sello de tiempo de
terceros). El MSR no usa ninguna cadena pública: publicar la declaración es decisión tuya."""
from .codec import Rejected, canonical, hobj

FORMAT = "msr-anchor/1"


def export_anchor(ledger, epoch: int) -> dict:
    anchor = ledger.state.tables["anchors"].get(str(epoch))
    if anchor is None:
        raise Rejected("UNKNOWN_EPOCH", str(epoch))
    body = {"format": FORMAT, "chain": ledger.state.chain, "network": ledger.genesis["network"],
            "epoch": epoch, "master_msr_root": anchor["master_msr_root"],
            "sealed_records_count": anchor["sealed_records_count"], "sealed_at": anchor["ts"],
            "witnesses": [w["did"] for w in anchor["witnesses"]],
            "witness_threshold": ledger.genesis["roles"]["witnesses"]["threshold"],
            "witnessed": anchor["witnessed"], "head_seq": ledger.core.seq,
            "head_entry_hash": ledger.core.head}
    return {**body, "statement_sha3_256": hobj("anchor", body)}


def check_anchor(statement: dict, ledger) -> bool:
    """¿Esta declaración publicada coincide con lo que el ledger dice hoy? Es verdadero solo
    si la raíz de esa época es la misma y la entrada de cabeza declarada sigue en la cadena."""
    try:
        body = {k: v for k, v in statement.items() if k != "statement_sha3_256"}
        if body["format"] != FORMAT or hobj("anchor", body) != statement["statement_sha3_256"]:
            return False
        anchor = ledger.state.tables["anchors"].get(str(body["epoch"]))
        head = ledger.by_hash(body["head_entry_hash"])
        return bool(anchor and anchor["master_msr_root"] == body["master_msr_root"]
                    and body["chain"] == ledger.state.chain and head
                    and head["seq"] == body["head_seq"]
                    and canonical(body))  # ya validado por canonical()
    except (KeyError, TypeError, Rejected):
        return False
