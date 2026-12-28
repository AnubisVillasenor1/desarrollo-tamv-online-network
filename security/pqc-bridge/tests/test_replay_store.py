from concurrent.futures import ThreadPoolExecutor
import pytest
from replay_store import SQLiteReplayStore

def test_high_watermark_is_atomic_and_persistent(tmp_path):
    path=tmp_path/"replay.sqlite3"
    store=SQLiteReplayStore(path)
    store.advance("F3","F1",3)
    assert store.read("F3","F1")==3
    with pytest.raises(ValueError,match="FAIL_CLOSED:REPLAY"):
        store.advance("F3","F1",3)
    with pytest.raises(ValueError,match="FAIL_CLOSED:REPLAY"):
        store.advance("F3","F1",2)
    assert SQLiteReplayStore(path).read("F3","F1")==3

def test_two_instances_reject_same_counter_atomically(tmp_path):
    path=tmp_path/"replay.sqlite3"
    left=SQLiteReplayStore(path)
    right=SQLiteReplayStore(path)
    def advance(store):
        try:
            store.advance("F4","F6",21)
            return "accepted"
        except ValueError as exc:
            return str(exc)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(advance,[left,right]))
    assert results.count("accepted")==1
    assert sum("FAIL_CLOSED:REPLAY" in item for item in results)==1
    assert left.read("F4","F6")==21

def test_invalid_counters_fail_closed(tmp_path):
    store=SQLiteReplayStore(tmp_path/"replay.sqlite3")
    for counter in (0,-1,True,1.5):
        with pytest.raises(ValueError):
            store.advance("F1","F2",counter)

def test_symlink_database_is_rejected(tmp_path):
    target=tmp_path/"real.sqlite3"
    target.touch()
    alias=tmp_path/"alias.sqlite3"
    alias.symlink_to(target)
    with pytest.raises(PermissionError,match="REPLAY_DB_SYMLINK"):
        SQLiteReplayStore(alias)

def test_counter_overflow_and_invalid_read_inputs_fail_closed(tmp_path):
    store=SQLiteReplayStore(tmp_path/"replay.sqlite3")
    for counter in ((1 << 63), 10**100):
        with pytest.raises(ValueError,match="REPLAY_INPUT_INVALID"):
            store.advance("F1","F2",counter)
    for source in (None, 1, True):
        with pytest.raises(ValueError,match="REPLAY_INPUT_INVALID"):
            store.read(source,"F2")
