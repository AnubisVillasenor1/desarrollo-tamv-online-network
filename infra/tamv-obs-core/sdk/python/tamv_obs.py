"""TAMV OBS v2: canonical signed events and optional OTLP log shipping."""
import base64,hashlib,json,math,re,secrets,time,urllib.request
from datetime import datetime,timezone
from typing import Any
ATTRIBUTION = "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses"
STAGES={'CAPABILITY','AUTHORITY','EXECUTION','EVIDENCE','LEARNING','PRODUCTION'}
FEDERATIONS={'F1','F2','F3','F4','F5','F6','F7'}
def canonical(value:dict)->bytes:
 return json.dumps(value,sort_keys=True,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode('utf-8')
def evaluate_fail_closed(g:dict)->str:
 return 'ALLOW' if all(g.get(k) is True for k in ('identity','authority','policy','evidence','safety')) else 'DENY'
def unsigned_event(*,federation:str,service:str,latency_ms:float,status_code:int,governance:dict|None=None,level='L0',sublevel='P0',runtime='python',stage='EXECUTION',error_code=None,trace_id=None,span_id=None,timestamp=None)->dict:
 if federation not in FEDERATIONS or not re.fullmatch(r'L([0-9]|10)',level) or not re.fullmatch(r'P([0-9]|10)',sublevel):raise ValueError('invalid TAMV context')
 if stage not in STAGES or not isinstance(service,str) or not 1<=len(service)<=128:raise ValueError('invalid service or stage')
 if not isinstance(latency_ms,(float,int)) or not math.isfinite(latency_ms) or latency_ms<0 or not isinstance(status_code,int) or not 100<=status_code<=599:raise ValueError('invalid telemetry')
 trace_id=trace_id or secrets.token_hex(16);span_id=span_id or secrets.token_hex(8)
 if not re.fullmatch('[0-9a-f]{32}',trace_id) or not re.fullmatch('[0-9a-f]{16}',span_id):raise ValueError('invalid trace')
 decision=evaluate_fail_closed(governance) if governance is not None else 'NOT_EVALUATED'
 return {'schema_version':'2.0.0','timestamp':timestamp or datetime.now(timezone.utc).isoformat().replace('+00:00','Z'),'trace_id':trace_id,'span_id':span_id,'tamv_context':{'federation':federation,'level':level,'sublevel':sublevel,'service':service,'runtime':runtime},'telemetry':{'latency_ms':round(latency_ms,3),'status_code':status_code,'error_code':error_code},'governance':{'stage':stage,'decision':decision,'policy_version':'crown-v1','authorization_verified':False},'attribution':ATTRIBUTION}
def seal(payload:dict,private_key=None,key_id=None)->dict:
 if 'bookpi' in payload:raise ValueError('already sealed')
 raw=canonical(payload);digest=hashlib.sha256(raw).hexdigest();bookpi={'sha256':digest,'algorithm':'tamv-c14n-json-v1'}
 if private_key is not None:
  sig=private_key.sign(raw);bookpi['ed25519_sig']=base64.b64encode(sig).decode('ascii')
  if key_id:bookpi['key_id']=key_id
 return {**payload,'bookpi':bookpi}
def verify(event:dict,public_key=None)->bool:
 try:
  bookpi=event['bookpi'];payload={k:v for k,v in event.items() if k!='bookpi'};raw=canonical(payload)
  if hashlib.sha256(raw).hexdigest()!=bookpi['sha256']:return False
  if 'ed25519_sig' in bookpi:
   if public_key is None:return False
   public_key.verify(base64.b64decode(bookpi['ed25519_sig'],validate=True),raw)
  return True
 except (ValueError,KeyError,TypeError,Exception):return False
def otlp_payload(event:dict)->dict:
 ctx=event['tamv_context'];ns=str(int(time.time_ns()))
 return {'resourceLogs':[{'resource':{'attributes':[{'key':'service.name','value':{'stringValue':ctx['service']}},{'key':'tamv.federation','value':{'stringValue':ctx['federation']}}]},'scopeLogs':[{'scope':{'name':'tamv-obs-core'},'logRecords':[{'timeUnixNano':ns,'traceId':event['trace_id'],'spanId':event['span_id'],'severityText':'ERROR' if event['telemetry']['status_code']>=500 else 'INFO','body':{'stringValue':json.dumps(event,ensure_ascii=False)}}]}]}]}
def ship(event:dict,endpoint='http://127.0.0.1:4318/v1/logs',timeout=2.0)->bool:
 if not verify(event):return False
 data=json.dumps(otlp_payload(event)).encode()
 req=urllib.request.Request(endpoint,data=data,headers={'Content-Type':'application/json'},method='POST')
 try:
  with urllib.request.urlopen(req,timeout=timeout) as response:return 200<=response.status<300
 except Exception:return False
