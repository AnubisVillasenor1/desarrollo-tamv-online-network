"""TAMV federative runtime MVP: CROWN, BookPI, dual hexagonal pipelines, triple schedulers."""
from __future__ import annotations
import hashlib,hmac,json,os,queue,sqlite3,threading,time,uuid
from concurrent.futures import ThreadPoolExecutor,Future
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

FEDERATIONS=tuple(f'F{i}' for i in range(1,8))
STAGES=('ingress','validate','authorize','transform','execute','commit')

def canonical(value):return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()

class Denied(Exception):pass
class Invalid(Exception):pass

@dataclass(frozen=True)
class Principal:
    subject:str
    federation:str
    scopes:frozenset[str]

class Crown:
    """Explicit allow, federation boundary and per-action scopes; no wildcard grants."""
    def authorize(self,principal:Principal,action:str,resource_federation:str):
        if principal.federation not in FEDERATIONS or resource_federation not in FEDERATIONS:raise Denied('UNKNOWN_FEDERATION')
        if principal.federation!=resource_federation:raise Denied('CROSS_FEDERATION_DENIED')
        if action not in principal.scopes:raise Denied('SCOPE_DENIED')
        return True

class BookPI:
    """SQLite append-only hash chain for local audit, with HMAC checkpoint integrity."""
    def __init__(self,path:Path,key:bytes):
        if len(key)<32:raise Invalid('BOOKPI_KEY_TOO_SHORT')
        self.key=key;self.lock=threading.RLock();self.db=sqlite3.connect(str(path),check_same_thread=False,isolation_level=None,timeout=10)
        self.db.execute('PRAGMA journal_mode=WAL')
        self.db.execute('CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, federation TEXT NOT NULL, event TEXT NOT NULL, payload TEXT NOT NULL, prev TEXT NOT NULL, digest TEXT NOT NULL, signature TEXT NOT NULL)')
    def append(self,federation,event,payload):
        if federation not in FEDERATIONS:raise Invalid('INVALID_FEDERATION')
        with self.lock:
            self.db.execute('BEGIN IMMEDIATE')
            try:
                row=self.db.execute('SELECT digest FROM events ORDER BY seq DESC LIMIT 1').fetchone();prev=row[0] if row else '0'*64
                identifier=str(uuid.uuid4());body={'id':identifier,'federation':federation,'event':event,'payload':payload,'prev':prev}
                digest=hashlib.sha256(canonical(body)).hexdigest();signature=hmac.new(self.key,digest.encode(),'sha256').hexdigest()
                self.db.execute('INSERT INTO events(id,federation,event,payload,prev,digest,signature) VALUES(?,?,?,?,?,?,?)',(identifier,federation,event,canonical(payload).decode(),prev,digest,signature))
                self.db.execute('COMMIT');return identifier
            except BaseException:self.db.execute('ROLLBACK');raise
    def verify(self):
        with self.lock:
            prev='0'*64
            for identifier,federation,event,payload,stored_prev,digest,signature in self.db.execute('SELECT id,federation,event,payload,prev,digest,signature FROM events ORDER BY seq'):
                body={'id':identifier,'federation':federation,'event':event,'payload':json.loads(payload),'prev':prev}
                expected=hashlib.sha256(canonical(body)).hexdigest()
                if stored_prev!=prev or expected!=digest or not hmac.compare_digest(signature,hmac.new(self.key,digest.encode(),'sha256').hexdigest()):return False
                prev=digest
            return True
    def close(self):self.db.close()

class HexPipeline:
    def __init__(self,mode:str,crown:Crown,book:BookPI):
        if mode not in ('hot','cold'):raise Invalid('INVALID_MODE')
        self.mode=mode;self.crown=crown;self.book=book
        self.handlers:dict[str,Callable]={}
    def register(self,stage:str,handler:Callable):
        if stage not in STAGES:raise Invalid('INVALID_STAGE')
        if stage in ('authorize','commit'):raise Invalid('RESERVED_STAGE')
        self.handlers[stage]=handler
    def run(self,principal:Principal,action:str,payload:dict):
        if not isinstance(payload,dict):raise Invalid('PAYLOAD_MUST_BE_OBJECT')
        data=dict(payload)
        for stage in STAGES:
            if stage=='authorize':self.crown.authorize(principal,action,principal.federation)
            elif stage=='commit':
                self.book.append(principal.federation,'PIPELINE_COMMITTED',{'mode':self.mode,'action':action,'subject':principal.subject,'result_hash':hashlib.sha256(canonical(data)).hexdigest()})
            elif stage in self.handlers:
                data=self.handlers[stage](data)
                if not isinstance(data,dict):raise Invalid('INVALID_STAGE_OUTPUT')
        return data

class HyperCoreTriplet:
    """Three bounded worker pools: latency, throughput, maintenance. Not a speed guarantee."""
    def __init__(self,hot:HexPipeline,cold:HexPipeline,workers=(2,4,1),capacity=128):
        if any(x<1 or x>32 for x in workers):raise Invalid('INVALID_WORKERS')
        self.hot=hot;self.cold=cold
        self.pools={name:ThreadPoolExecutor(max_workers=n,thread_name_prefix=f'tamv-{name}') for name,n in zip(('turbo','batch','guardian'),workers)}
        self.slots={name:threading.BoundedSemaphore(capacity) for name in self.pools}
    def submit(self,lane:str,principal:Principal,action:str,payload:dict)->Future:
        if lane not in self.pools:raise Invalid('INVALID_LANE')
        if not self.slots[lane].acquire(blocking=False):raise Invalid('BACKPRESSURE')
        pipeline=self.hot if lane=='turbo' else self.cold
        try:future=self.pools[lane].submit(pipeline.run,principal,action,payload)
        except BaseException:self.slots[lane].release();raise
        future.add_done_callback(lambda _:self.slots[lane].release())
        return future
    def shutdown(self):
        for pool in self.pools.values():pool.shutdown(wait=True)

class FederativeRuntime:
    def __init__(self,db_path:Path,key:bytes):
        self.crown=Crown();self.book=BookPI(db_path,key)
        self.hot=HexPipeline('hot',self.crown,self.book);self.cold=HexPipeline('cold',self.crown,self.book)
        self.hyper=HyperCoreTriplet(self.hot,self.cold)
    def shutdown(self):self.hyper.shutdown();self.book.close()
