"""TAMV native transfer. Cloud is optional encrypted object storage only."""
from __future__ import annotations
import base64, hashlib, hmac, io, json, os, shutil, tarfile, tempfile, time, uuid
from dataclasses import dataclass
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

MAX_FILES=10000
MAX_BYTES=2*1024*1024*1024
EXCLUDE={'auth.json','.env','credentials.json','tokens.json','secret.key','.git'}

class TransferError(Exception): pass

def _safe_name(value):
    if not isinstance(value,str) or not value or len(value)>64 or not all(c.isalnum() or c in '._-' for c in value) or value in ('.','..'):
        raise TransferError('INVALID_AGENT_NAME')
    return value

def _atomic(path:Path,data:bytes):
    path.parent.mkdir(parents=True,exist_ok=True)
    fd,tmp=tempfile.mkstemp(dir=path.parent,prefix='.tamv-')
    try:
        with os.fdopen(fd,'wb') as f:
            os.fchmod(f.fileno(),0o600);f.write(data);f.flush();os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)

@dataclass
class TransferResult:
    transfer_id:str
    created:list[str]
    backup:str

class TransferCore:
    def __init__(self,root:Path,key:bytes):
        if len(key)!=32:raise TransferError('AES_256_KEY_REQUIRED')
        self.root=Path(root).resolve();self.key=key
        self.agents=self.root/'agents';self.backups=self.root/'backups';self.meta=self.root/'metadata'
        for p in (self.agents,self.backups,self.meta):p.mkdir(parents=True,exist_ok=True)
    def list_agents(self):return sorted(p.name for p in self.agents.iterdir() if p.is_dir() and not p.is_symlink())
    def _archive(self,source:Path):
        count=0;size=0;buf=io.BytesIO()
        with tarfile.open(fileobj=buf,mode='w') as tar:
            for p in sorted(source.rglob('*')):
                rel=p.relative_to(source)
                if any(part in EXCLUDE for part in rel.parts):continue
                if p.is_symlink():raise TransferError('SYMLINK_DENIED')
                if not p.is_file():continue
                count+=1;size+=p.stat().st_size
                if count>MAX_FILES or size>MAX_BYTES:raise TransferError('ARCHIVE_LIMIT')
                info=tarfile.TarInfo(str(rel));info.size=p.stat().st_size;info.mode=0o600
                with p.open('rb') as f:tar.addfile(info,f)
        return buf.getvalue()
    def _unpack(self,blob:bytes,dest:Path):
        if len(blob)>MAX_BYTES:raise TransferError('ARCHIVE_LIMIT')
        with tarfile.open(fileobj=io.BytesIO(blob),mode='r:') as tar:
            members=tar.getmembers();size=0
            if len(members)>MAX_FILES:raise TransferError('ARCHIVE_LIMIT')
            for m in members:
                rel=Path(m.name)
                if m.name.startswith('/') or '..' in rel.parts or not m.isfile() or any(x in EXCLUDE for x in rel.parts):raise TransferError('UNSAFE_ARCHIVE')
                size+=m.size
                if size>MAX_BYTES:raise TransferError('ARCHIVE_LIMIT')
            for m in members:
                target=dest/m.name;target.parent.mkdir(parents=True,exist_ok=True)
                with tar.extractfile(m) as src, target.open('wb') as out:shutil.copyfileobj(src,out)
                target.chmod(0o600)
    def backup(self,label='manual'):
        _safe_name(label);transfer_id=str(uuid.uuid4());plain=self._archive(self.agents)
        nonce=os.urandom(12);aad=f'TAMV-TRANSFER-v1:{transfer_id}'.encode()
        encrypted=AESGCM(self.key).encrypt(nonce,plain,aad)
        packet={'v':1,'id':transfer_id,'label':label,'nonce':base64.b64encode(nonce).decode(),'ciphertext':base64.b64encode(encrypted).decode(),'sha256':hashlib.sha256(plain).hexdigest()}
        path=self.backups/f'{transfer_id}.json';_atomic(path,json.dumps(packet,separators=(',',':')).encode());return transfer_id
    def restore(self,backup_id):
        try:uid=str(uuid.UUID(backup_id));packet=json.loads((self.backups/f'{uid}.json').read_text())
        except (OSError,ValueError):raise TransferError('BACKUP_NOT_FOUND')
        if packet.get('id')!=uid or packet.get('v')!=1:raise TransferError('INVALID_BACKUP')
        try:
            plain=AESGCM(self.key).decrypt(base64.b64decode(packet['nonce']),base64.b64decode(packet['ciphertext']),f'TAMV-TRANSFER-v1:{uid}'.encode())
        except Exception:raise TransferError('BACKUP_AUTH_FAILED')
        if not hmac.compare_digest(hashlib.sha256(plain).hexdigest(),packet['sha256']):raise TransferError('BACKUP_HASH_FAILED')
        stage=Path(tempfile.mkdtemp(prefix='.restore-',dir=self.root))
        try:
            self._unpack(plain,stage)
            old=self.root/f'.old-{uuid.uuid4()}'
            os.replace(self.agents,old)
            try:os.replace(stage,self.agents)
            except Exception:os.replace(old,self.agents);raise
            shutil.rmtree(old)
        finally:
            if stage.exists():shutil.rmtree(stage)
    def transfer(self,source:Path,only=None,rename=None,replace=False):
        source=Path(source).resolve();rename=rename or {};names=only or sorted(p.name for p in source.iterdir() if p.is_dir() and not p.is_symlink())
        if not names:raise TransferError('NO_AGENTS')
        chosen=[];dest_names=set()
        for name in names:
            _safe_name(name);target=_safe_name(rename.get(name,name));src=source/name
            if not src.is_dir() or src.is_symlink():raise TransferError('SOURCE_NOT_FOUND')
            if target.casefold() in dest_names:raise TransferError('DUPLICATE_TARGET')
            dest_names.add(target.casefold());chosen.append((src,target))
        existing={x.casefold() for x in self.list_agents()}
        if not replace and existing.intersection(dest_names):raise TransferError('NAME_COLLISION')
        backup_id=self.backup('pretransfer')
        stage=Path(tempfile.mkdtemp(prefix='.transfer-',dir=self.root))
        try:
            if not replace:
                for name in self.list_agents():
                    (stage/name).mkdir(parents=True,exist_ok=True)
                    self._unpack(self._archive(self.agents/name),stage/name)
            for src,target in chosen:
                (stage/target).mkdir(parents=True,exist_ok=True)
                self._unpack(self._archive(src),stage/target)
            old=self.root/f'.old-{uuid.uuid4()}'
            os.replace(self.agents,old)
            try:os.replace(stage,self.agents)
            except Exception:os.replace(old,self.agents);raise
            shutil.rmtree(old)
        finally:
            if stage.exists():shutil.rmtree(stage)
        result=TransferResult(str(uuid.uuid4()),[t for _,t in chosen],backup_id)
        _atomic(self.meta/f'{result.transfer_id}.json',json.dumps(result.__dict__).encode())
        return result
    def undo(self,transfer_id):
        uid=str(uuid.UUID(transfer_id));data=json.loads((self.meta/f'{uid}.json').read_text());self.restore(data['backup']);return data['backup']
