import time,uuid,json
from contextlib import asynccontextmanager
from fastapi import FastAPI,Header,Depends,HTTPException
from pydantic import BaseModel,Field
from .core import initialize,authenticate,database,append_event,verify
from .governance import DecisionRequest,evaluate,POLICIES
from .skills import SkillRequest,run_skill,SKILLS
from .tools import ToolRequest,execute_tool,TOOLS
@asynccontextmanager
async def lifespan(app):
    initialize()
    yield
app=FastAPI(title='TAMV Enterprise Reference APIs',version='1.0.0',lifespan=lifespan)
def guard(authorization:str|None=Header(default=None)): authenticate(authorization)
class RecordRequest(BaseModel):
    title:str=Field(min_length=1,max_length=200)
    owner:str=Field(min_length=1,max_length=128)
    payload:dict=Field(default_factory=dict)
class ConsentRequest(BaseModel):
    subject:str=Field(min_length=1)
    purpose:str=Field(min_length=1)
    granted:bool
    version:str='v1'
@app.get('/health')
def health(): return {'status':'ok','name':'TAMV Core'}
@app.get('/v1/mdx4/routes',dependencies=[Depends(guard)])
def routes(): return {'domains':['governance','rdm','isabella','tools','bookpi','consent'],'federation_runtime':'not_implemented'}
@app.post('/v1/governance/evaluate',dependencies=[Depends(guard)])
def governance(req:DecisionRequest): return evaluate(req)
@app.get('/v1/governance/policies',dependencies=[Depends(guard)])
def policies(): return [{'resource':k[0],'action':k[1],'roles':sorted(v)} for k,v in POLICIES.items()]
@app.post('/v1/consents',dependencies=[Depends(guard)])
def consents(req:ConsentRequest):
    with database() as c:
        c.execute('INSERT INTO consent VALUES(?,?,?,?,?) ON CONFLICT(subject,purpose) DO UPDATE SET granted=excluded.granted,version=excluded.version,updated=excluded.updated',(req.subject,req.purpose,int(req.granted),req.version,int(time.time())))
        eid=append_event(c,'consent.changed',req.model_dump())
    return {'audit_id':eid,'granted':req.granted}
@app.get('/v1/consents/{subject}',dependencies=[Depends(guard)])
def list_consents(subject:str):
    with database() as c: return [dict(r) for r in c.execute('SELECT * FROM consent WHERE subject=?',(subject,))]
@app.post('/v1/rdm/records',status_code=201,dependencies=[Depends(guard)])
def create_record(req:RecordRequest):
    rid=str(uuid.uuid4())
    with database() as c:
        c.execute('INSERT INTO records VALUES(?,?,?,?,?)',(rid,req.title,req.owner,json.dumps(req.payload),int(time.time())))
        eid=append_event(c,'rdm.record.created',{'id':rid,'owner':req.owner})
    return {'id':rid,'audit_id':eid}
@app.get('/v1/rdm/records',dependencies=[Depends(guard)])
def list_records(limit:int=50):
    with database() as c: return [dict(r) for r in c.execute('SELECT * FROM records ORDER BY created DESC LIMIT ?',(max(1,min(limit,100)),))]
@app.get('/v1/rdm/records/{record_id}',dependencies=[Depends(guard)])
def get_record(record_id:str):
    with database() as c: r=c.execute('SELECT * FROM records WHERE id=?',(record_id,)).fetchone()
    if not r: raise HTTPException(404,'Record not found')
    return dict(r)
@app.get('/v1/isabella/skills',dependencies=[Depends(guard)])
def skills(): return SKILLS
@app.post('/v1/isabella/execute',dependencies=[Depends(guard)])
def execute_skill(req:SkillRequest): return run_skill(req)
@app.get('/v1/tools',dependencies=[Depends(guard)])
def tools(): return TOOLS
@app.post('/v1/tools/execute',dependencies=[Depends(guard)])
def run_tool(req:ToolRequest): return execute_tool(req)
@app.get('/v1/bookpi/entries',dependencies=[Depends(guard)])
def entries(limit:int=100):
    with database() as c: return [dict(r) for r in c.execute('SELECT * FROM ledger ORDER BY seq DESC LIMIT ?',(max(1,min(limit,500)),))]
@app.get('/v1/bookpi/verify',dependencies=[Depends(guard)])
def verify_ledger():
    with database() as c: return verify(c)
@app.get('/v1/latido/metrics',dependencies=[Depends(guard)])
def metrics():
    with database() as c:
        return {'records':c.execute('SELECT COUNT(*) FROM records').fetchone()[0], 'audit_entries':c.execute('SELECT COUNT(*) FROM ledger').fetchone()[0],'metrics_type':'database_counts_only'}
