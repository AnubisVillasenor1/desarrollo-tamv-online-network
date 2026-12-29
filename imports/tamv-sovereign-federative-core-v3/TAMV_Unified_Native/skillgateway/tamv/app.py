"""TAMV HTTP/WebSocket gateway. Requiere FastAPI, asyncpg y httpx."""
from __future__ import annotations
import asyncio, json, os, time, uuid, random
from contextlib import asynccontextmanager
from urllib.parse import urlparse
import asyncpg, httpx
from fastapi import FastAPI, HTTPException, Header, Request, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from .security import Security

class Publish(BaseModel):
    topic: str = Field(pattern=r'^[a-zA-Z0-9_.:-]{1,128}$')
    payload: dict
class Chat(BaseModel):
    message: str = Field(min_length=1,max_length=16000)

@asynccontextmanager
async def lifespan(app):
    pepper = bytes.fromhex(os.environ['TAMV_PEPPER_HEX'])
    app.state.security = Security(pepper)
    app.state.pool = await asyncpg.create_pool(os.environ['DATABASE_URL'], min_size=1,max_size=10)
    async with httpx.AsyncClient(timeout=30,trust_env=False) as client:
        app.state.http=client
        yield
    await app.state.pool.close()

app=FastAPI(title='TAMV Sovereign SkillGateway',version='1.0.0',lifespan=lifespan)

async def principal(request: Request,scope: str):
    token=request.headers.get('authorization','').removeprefix('Bearer ')
    parts=token.split('_')
    if len(parts)!=4 or parts[0]!='tamv' or parts[1] not in ('test','live'):
        raise HTTPException(401,'AUTH_DENIED')
    row=await request.app.state.pool.fetchrow('SELECT tenant,owner_id,scopes,verifier,expires_at,revoked_at FROM api_keys WHERE id=$1',parts[2])
    if not row or row['revoked_at'] or row['expires_at'].timestamp()<=time.time() or not request.app.state.security.check(token,bytes(row['verifier'])):
        raise HTTPException(401,'AUTH_DENIED')
    if scope not in row['scopes']: raise HTTPException(403,'CROWN_DENIED')
    return {'owner':row['owner_id'],'tenant':row['tenant'],'scopes':row['scopes']}

@app.get('/healthz')
async def healthz(): return {'ok':True}

@app.post('/v1/events',status_code=201)
async def publish(req:Request,body:Publish):
    p=await principal(req,'events.write');eid=uuid.uuid4()
    seq=await req.app.state.pool.fetchval('INSERT INTO events(tenant,event_id,topic,payload) VALUES($1,$2,$3,$4::jsonb) RETURNING seq',p['tenant'],eid,body.topic,json.dumps(body.payload))
    return {'id':str(eid),'seq':seq}

@app.post('/v1/live/ticket')
async def ticket(req:Request):
    p=await principal(req,'events.read')
    return {'ticket':req.app.state.security.ticket(p),'expiresInSeconds':30}

@app.websocket('/v1/live')
async def live(ws:WebSocket):
    allowed=set(os.getenv('TAMV_ALLOWED_ORIGINS','').split(','))
    origin=ws.headers.get('origin','')
    proto=ws.headers.get('sec-websocket-protocol','')
    if origin not in allowed or not proto.startswith('tamv.ticket.'):
        await ws.close(code=1008);return
    data=ws.app.state.security.parse_ticket(proto[len('tamv.ticket.'):])
    if not data or 'events.read' not in data.get('scopes',[]):
        await ws.close(code=1008);return
    try:
        async with ws.app.state.pool.acquire() as conn:
            used=await conn.fetchval('INSERT INTO ws_ticket_used(jti,expires_at) VALUES($1,to_timestamp($2)) ON CONFLICT DO NOTHING RETURNING jti',uuid.UUID(data['jti']),data['exp'])
        if not used: await ws.close(code=1008);return
    except (ValueError,KeyError): await ws.close(code=1008);return
    await ws.accept(subprotocol=proto)
    try:
        while True:
            msg=await asyncio.wait_for(ws.receive_json(),timeout=60)
            if msg.get('type')!='resume' or type(msg.get('after')) is not int or msg['after']<0:
                await ws.close(code=1008);return
            rows=await ws.app.state.pool.fetch('SELECT seq,event_id,topic,payload FROM events WHERE tenant=$1 AND seq>$2 ORDER BY seq LIMIT 100',data['tenant'],msg['after'])
            for row in rows:
                await ws.send_json({'type':'event','seq':row['seq'],'id':str(row['event_id']),'topic':row['topic'],'payload':json.loads(row['payload']) if isinstance(row['payload'],str) else row['payload']})
            await ws.send_json({'type':'resume_complete','count':len(rows)})
    except (WebSocketDisconnect,asyncio.TimeoutError):
        if ws.client_state.name == 'CONNECTED':
            await ws.close()

@app.post('/v1/webhooks/inbound',status_code=202)
async def inbound(req:Request,x_tamv_timestamp:str=Header(),x_tamv_event_id:str=Header(),x_tamv_signature:str=Header()):
    raw=await req.body()
    if len(raw)>65536:raise HTTPException(413,'TOO_LARGE')
    sec=req.app.state.security
    try:valid=sec.verify_webhook(raw,x_tamv_event_id,int(x_tamv_timestamp),x_tamv_signature.removeprefix('v1='))
    except ValueError:valid=False
    if not valid:raise HTTPException(401,'INVALID_SIGNATURE')
    payload=json.loads(raw)
    tenant=payload.get('tenant')
    # Un secreto por tenant debe reemplazar esta verificacion global antes de multi-tenant publico.
    if not isinstance(tenant,str) or not tenant:raise HTTPException(400,'INVALID_TENANT')
    inserted=await req.app.state.pool.fetchval('INSERT INTO webhook_inbox(tenant,event_id,payload) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING RETURNING event_id',tenant,uuid.UUID(x_tamv_event_id),raw.decode())
    return {'accepted':bool(inserted)}

@app.post('/v1/hermes/chat')
async def hermes(req:Request,body:Chat):
    p=await principal(req,'hermes.chat')
    base=os.getenv('HERMES_BASE_URL','http://127.0.0.1:8642/v1').rstrip('/')
    parsed=urlparse(base)
    if not ((parsed.hostname in ('127.0.0.1','localhost') and parsed.scheme=='http') or parsed.scheme=='https'):
        raise HTTPException(500,'HERMES_DESTINATION_INVALID')
    key=os.environ['HERMES_API_KEY']
    try:
        res=await req.app.state.http.post(base+'/chat/completions',headers={'Authorization':'Bearer '+key,'X-Hermes-Session-Key':f"tamv:{p['tenant']}:{p['owner']}"},json={'model':'hermes-agent','messages':[{'role':'user','content':body.message}],'stream':False},follow_redirects=False)
        res.raise_for_status()
        return {'content':res.json()['choices'][0]['message']['content']}
    except (httpx.HTTPError,KeyError,ValueError):raise HTTPException(502,'HERMES_UNAVAILABLE')
