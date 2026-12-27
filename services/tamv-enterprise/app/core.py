import os, sqlite3, json, hashlib, hmac, secrets, time, uuid
from contextlib import contextmanager
from fastapi import HTTPException
DB=os.getenv('TAMV_DB','/tmp/tamv-enterprise.db')
SECRET=os.getenv('TAMV_ADMIN_TOKEN','')
@contextmanager
def database():
    conn=sqlite3.connect(DB,timeout=20,isolation_level=None)
    conn.row_factory=sqlite3.Row
    try:
        conn.execute('BEGIN IMMEDIATE')
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally: conn.close()
def initialize():
    with database() as c:
        c.execute('CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, title TEXT NOT NULL, owner TEXT NOT NULL, payload TEXT NOT NULL, created INTEGER NOT NULL)')
        c.execute('CREATE TABLE IF NOT EXISTS ledger(seq INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, previous_hash TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL)')
        c.execute('CREATE TABLE IF NOT EXISTS consent(subject TEXT NOT NULL, purpose TEXT NOT NULL, granted INTEGER NOT NULL, version TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(subject,purpose))')
        c.execute('CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, subject TEXT NOT NULL, skill TEXT NOT NULL, input_hash TEXT NOT NULL, result TEXT NOT NULL, created INTEGER NOT NULL)')
def authenticate(authorization: str|None):
    if not SECRET: raise HTTPException(503,'TAMV_ADMIN_TOKEN not configured')
    if not authorization or not authorization.startswith('Bearer ') or not hmac.compare_digest(authorization[7:],SECRET):
        raise HTTPException(401,'Invalid bearer token')
def digest(value: str): return hashlib.sha256(value.encode('utf-8')).hexdigest()
def canonical(obj): return json.dumps(obj,sort_keys=True,separators=(',',':'),ensure_ascii=False)
def append_event(c,kind,body):
    last=c.execute('SELECT hash FROM ledger ORDER BY seq DESC LIMIT 1').fetchone()
    prev=last['hash'] if last else '0'*64
    data=canonical(body); eid=str(uuid.uuid4()); stamp=int(time.time())
    hash_=digest(prev+'|'+kind+'|'+data)
    c.execute('INSERT INTO ledger(event_id,kind,body,previous_hash,hash,created) VALUES(?,?,?,?,?,?)',(eid,kind,data,prev,hash_,stamp))
    return eid
def verify(c):
    prev='0'*64; count=0
    for r in c.execute('SELECT * FROM ledger ORDER BY seq'):
        if r['previous_hash']!=prev or r['hash']!=digest(prev+'|'+r['kind']+'|'+r['body']):
            return {'valid':False,'failed_seq':r['seq']}
        prev=r['hash']; count+=1
    return {'valid':True,'entries':count,'head':prev}
