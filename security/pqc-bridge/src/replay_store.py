"""Atomic local SQLite anti-replay high-water marks. Not a distributed ledger."""
from __future__ import annotations
import os, re, sqlite3
from pathlib import Path

_FEDERATION_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$")
_SQLITE_INTEGER_MAX = (1 << 63) - 1

class ReplayStoreUnavailable(RuntimeError):
    """The replay store cannot prove a safe high-water mark."""

class SQLiteReplayStore:
    """Durable across local process restarts and atomic across processes on one host."""

    def __init__(self, path: str | Path, timeout_seconds: float = 5.0):
        if timeout_seconds <= 0 or timeout_seconds > 30:
            raise ValueError("REPLAY_TIMEOUT_INVALID")
        candidate = Path(path).expanduser()
        if candidate.is_symlink():
            raise PermissionError("REPLAY_DB_SYMLINK")
        self.path = Path(os.path.abspath(str(candidate)))
        for parent in self.path.parents:
            if parent.exists() and parent.is_symlink():
                raise PermissionError("REPLAY_DB_PARENT_SYMLINK")
        self.path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        if self.path.exists() and not self.path.is_file():
            raise ValueError("REPLAY_DB_NOT_REGULAR_FILE")
        self.timeout_seconds = timeout_seconds
        try:
            with self._connect() as connection:
                connection.execute("""
                    CREATE TABLE IF NOT EXISTS replay_high_watermark (
                        src_federation TEXT NOT NULL,
                        dst_federation TEXT NOT NULL,
                        high_watermark INTEGER NOT NULL CHECK (high_watermark >= 0),
                        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        PRIMARY KEY (src_federation, dst_federation)
                    )
                """)
            if self.path.exists():
                self.path.chmod(0o600)
        except (OSError, sqlite3.Error) as exc:
            raise ReplayStoreUnavailable("REPLAY_STORE_INITIALIZATION_FAILED") from exc

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path, timeout=self.timeout_seconds, isolation_level=None)
        connection.execute("PRAGMA busy_timeout = 5000")
        connection.execute("PRAGMA synchronous = FULL")
        return connection

    def advance(self, src_federation: str, dst_federation: str, counter: int) -> None:
        if (
            not isinstance(src_federation, str) or not _FEDERATION_RE.fullmatch(src_federation)
            or not isinstance(dst_federation, str) or not _FEDERATION_RE.fullmatch(dst_federation)
            or not isinstance(counter, int) or isinstance(counter, bool) or counter < 1 or counter > _SQLITE_INTEGER_MAX
        ):
            raise ValueError("FAIL_CLOSED:REPLAY_INPUT_INVALID")
        connection = None
        try:
            connection = self._connect()
            connection.execute("BEGIN IMMEDIATE")
            row = connection.execute(
                "SELECT high_watermark FROM replay_high_watermark WHERE src_federation=? AND dst_federation=?",
                (src_federation, dst_federation),
            ).fetchone()
            previous = int(row[0]) if row else 0
            if counter <= previous:
                connection.execute("ROLLBACK")
                raise ValueError("FAIL_CLOSED:REPLAY")
            connection.execute("""
                INSERT INTO replay_high_watermark (src_federation, dst_federation, high_watermark, updated_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(src_federation, dst_federation)
                DO UPDATE SET high_watermark=excluded.high_watermark, updated_at=CURRENT_TIMESTAMP
            """, (src_federation, dst_federation, counter))
            connection.execute("COMMIT")
        except ValueError:
            raise
        except (OSError, sqlite3.Error) as exc:
            if connection is not None:
                try: connection.execute("ROLLBACK")
                except sqlite3.Error: pass
            raise ReplayStoreUnavailable("REPLAY_STORE_UNAVAILABLE") from exc
        finally:
            if connection is not None:
                connection.close()

    def read(self, src_federation: str, dst_federation: str) -> int:
        if (
            not isinstance(src_federation, str) or not _FEDERATION_RE.fullmatch(src_federation)
            or not isinstance(dst_federation, str) or not _FEDERATION_RE.fullmatch(dst_federation)
        ):
            raise ValueError("REPLAY_INPUT_INVALID")
        try:
            with self._connect() as connection:
                row = connection.execute(
                    "SELECT high_watermark FROM replay_high_watermark WHERE src_federation=? AND dst_federation=?",
                    (src_federation, dst_federation),
                ).fetchone()
            return int(row[0]) if row else 0
        except sqlite3.Error as exc:
            raise ReplayStoreUnavailable("REPLAY_STORE_UNAVAILABLE") from exc
