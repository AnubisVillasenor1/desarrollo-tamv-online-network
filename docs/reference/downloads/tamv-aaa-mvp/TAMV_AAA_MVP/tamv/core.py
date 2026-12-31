"""TAMV offline-first governed knowledge MVP, stdlib only."""
import hashlib,hmac,json,os,secrets,sqlite3,threading,time,uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
FEDERATIONS={'F1':'governance','F2':'cognition','F3':'perception','F4':'creation','F5':'territory','F6':'economy','F7':'science-memory'}
def canonical(x):return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()
class Forbidden(Exception):pass
class BadInput(Exception):pass
class Core:
 def __init__(self,path,key):
  if len(key)<32:raise ValueError('KEY_TOO_SHORT')
  self.key=key;self.lock=threading.RLock();self.db=sqlite3.connect(str(path),check_same_thread=False,isolation_level=None)
  self.db.execute('PRAGMA journal_mode=WAL')
  self.db.executescript('''CREATE TABLE IF NOT EXISTS keys(id TEXT PRIMARY KEY,tenant TEXT NOT NULL,subject TEXT NOT NULL,scopes TEXT NOT NULL,verifier BLOB NOT NULL,revoked INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY,tenant TEXT NOT NULL,federation TEXT NOT NULL,kind TEXT NOT NULL,parent TEXT,content TEXT NOT NULL,sha256 TEXT NOT NULL,created REAL NOT NULL);
  CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,body TEXT NOT NULL,prev TEXT NOT NULL,digest TEXT NOT NULL,mac TEXT NOT NULL);''')
  self.pools={'turbo':ThreadPoolExecutor(max_workers=2),'batch':ThreadPoolExecutor(max_workers=4),'guardian':ThreadPoolExecutor(max_workers=1)}
 def issue(self,tenant,subject,scopes):
  if not tenant or not subject or not scopes or not isinstance(scopes,list) or any(s not in ('docs.read','docs.write','audit.read','admin') for s in scopes):raise BadInput('INVALID_KEY_REQUEST')
  kid=secrets.token_hex(12);secret=secrets.token_urlsafe(32);token='tamv_'+kid+'_'+secret
  verifier=hmac.digest(self.key,token.encode(),'sha256')
  with self.lock:self.db.execute('INSERT INTO keys VALUES(?,?,?,?,?,0)',(kid,tenant,subject,json.dumps(scopes),verifier))
  return {'key_id':kid,'api_key':token}
 def auth(self,token):
  try:_,kid,_=token.split('_',2)
  except (AttributeError,ValueError):raise Forbidden('INVALID_CREDENTIAL')
  with self.lock:row=self.db.execute('SELECT tenant,subject,scopes,verifier,revoked FROM keys WHERE id=?',(kid,)).fetchone()
  if not row or row[4] or not hmac.compare_digest(row[3],hmac.digest(self.key,token.encode(),'sha256')):raise Forbidden('INVALID_CREDENTIAL')
  return {'tenant':row[0],'subject':row[1],'scopes':json.loads(row[2])}
 def check(self,actor,scope,tenant):
  if actor['tenant']!=tenant or scope not in actor['scopes']:raise Forbidden('CROWN_DENIED')
 def audit(self,action,tenant,details):
  with self.lock:
   self.db.execute('BEGIN IMMEDIATE')
   try:
    last=self.db.execute('SELECT digest FROM events ORDER BY seq DESC LIMIT 1').fetchone();prev=last[0] if last else '0'*64
    body=canonical({'action':action,'tenant':tenant,'details':details,'id':str(uuid.uuid4()),'time':time.time()}).decode()
    digest=hashlib.sha256(prev.encode()+body.encode()).hexdigest();mac=hmac.digest(self.key,digest.encode(),'sha256').hex()
    self.db.execute('INSERT INTO events(body,prev,digest,mac) VALUES(?,?,?,?)',(body,prev,digest,mac));self.db.execute('COMMIT')
   except BaseException:self.db.execute('ROLLBACK');raise
 def verify_audit(self):
  with self.lock:
   prev='0'*64
   for body,p,d,m in self.db.execute('SELECT body,prev,digest,mac FROM events ORDER BY seq'):
    expected=hashlib.sha256(prev.encode()+body.encode()).hexdigest()
    if p!=prev or d!=expected or not hmac.compare_digest(m,hmac.digest(self.key,d.encode(),'sha256').hex()):return False
    prev=d
   return True
 def create_doc(self,actor,federation,content,parent=None):
  self.check(actor,'docs.write',actor['tenant'])
  if federation not in FEDERATIONS or not isinstance(content,str) or not content.strip() or len(content.encode())>200000:raise BadInput('INVALID_DOCUMENT')
  kind='DERIVED' if parent else 'PRIMARY'
  with self.lock:
   if parent:
    row=self.db.execute('SELECT tenant FROM docs WHERE id=?',(parent,)).fetchone()
    if not row or row[0]!=actor['tenant']:raise Forbidden('PARENT_NOT_ACCESSIBLE')
   did=str(uuid.uuid4());sha=hashlib.sha256(content.encode()).hexdigest()
   self.db.execute('INSERT INTO docs VALUES(?,?,?,?,?,?,?,?)',(did,actor['tenant'],federation,kind,parent,content,sha,time.time()))
  self.audit('TOIP_REGISTER',actor['tenant'],{'id':did,'sha256':sha,'kind':kind,'parent':parent})
  return {'id':did,'sha256':sha,'kind':kind,'parent':parent,'federation':federation}
 def search(self,actor,query,limit=10):
  self.check(actor,'docs.read',actor['tenant'])
  if not isinstance(query,str) or not query.strip() or len(query)>200:raise BadInput('INVALID_QUERY')
  terms=[x.lower() for x in query.split()[:12]]
  with self.lock:rows=self.db.execute('SELECT id,federation,kind,parent,content,sha256 FROM docs WHERE tenant=? ORDER BY created DESC LIMIT 1000',(actor['tenant'],)).fetchall()
  ranked=[]
  for did,fed,kind,parent,content,sha in rows:
   score=sum(content.lower().count(term) for term in terms)
   if score:ranked.append((score,{'id':did,'federation':fed,'kind':kind,'parent':parent,'excerpt':content[:350],'sha256':sha}))
  ranked.sort(key=lambda x:-x[0]);return [r for _,r in ranked[:min(30,max(1,int(limit)))]]
 def verify_doc(self,actor,did):
  self.check(actor,'docs.read',actor['tenant'])
  with self.lock:row=self.db.execute('SELECT content,sha256,kind,parent FROM docs WHERE id=? AND tenant=?',(did,actor['tenant'])).fetchone()
  if not row:raise BadInput('DOCUMENT_NOT_FOUND')
  return {'valid':hashlib.sha256(row[0].encode()).hexdigest()==row[1],'kind':row[2],'parent':row[3]}
 def submit(self,lane,fn,*args):
  if lane not in self.pools:raise BadInput('INVALID_LANE')
  return self.pools[lane].submit(fn,*args)
 def close(self):
  for pool in self.pools.values():pool.shutdown(wait=True)
  self.db.close()
