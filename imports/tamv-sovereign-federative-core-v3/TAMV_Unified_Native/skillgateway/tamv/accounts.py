"""Registro de titularidad de cuentas por perfil, sin almacenar tokens OAuth."""
from __future__ import annotations
import json, os, threading, tempfile
from pathlib import Path
from dataclasses import dataclass
from typing import Optional

@dataclass(frozen=True)
class Account:
    user_id: str
    org_id: str
    login: str
    label: Optional[str] = None
    @property
    def id(self): return f"{self.user_id}:{self.org_id}"

class InstallRegistry:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.lock = threading.RLock()
        self.logins: dict[str, Optional[str]] = {}
        self.generations: dict[str, int] = {}
    def _read(self):
        try:
            doc = json.loads(self.path.read_text(encoding="utf-8-sig"))
            return doc if isinstance(doc, dict) else {}
        except (OSError, ValueError): return {}
    def _write(self, doc):
        self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(prefix=".accounts-", dir=self.path.parent)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                os.fchmod(f.fileno(), 0o600)
                json.dump(doc, f, sort_keys=True)
                f.flush(); os.fsync(f.fileno())
            os.replace(tmp, self.path)
            directory = os.open(self.path.parent, os.O_RDONLY)
            try: os.fsync(directory)
            finally: os.close(directory)
        finally:
            if os.path.exists(tmp): os.unlink(tmp)
    def observe(self, profile: str, account: Optional[Account]):
        """Devuelve generacion vinculada al login actual."""
        with self.lock:
            login = account.login if account else None
            if self.logins.get(profile) != login:
                self.generations[profile] = self.generations.get(profile, 0) + 1
            self.logins[profile] = login
            return self.generations.get(profile, 0)
    def is_current(self, profile: str, account: Account, generation: int):
        with self.lock:
            return self.logins.get(profile) == account.login and self.generations.get(profile, 0) == generation
    def settle(self, profile: str, account: Optional[Account], generation: int):
        """No admite resultados obsoletos. Devuelve cuenta liberada sin titulares."""
        with self.lock:
            if self.generations.get(profile, 0) != generation or self.logins.get(profile) != (account.login if account else None):
                return None
            doc = self._read(); installs = doc.get("installs", {})
            if not isinstance(installs, dict): installs = {}
            previous = installs.pop(profile, None)
            if account and account.org_id != "install": installs[profile] = account.id
            self._write({"version":1,"installs":installs})
            return previous if previous and previous not in installs.values() else None
    def owns(self, profile: str, account_id: str):
        with self.lock:
            return self._read().get("installs", {}).get(profile) == account_id
