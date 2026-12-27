from pydantic import BaseModel,Field
from fastapi import HTTPException
from .core import database,append_event,digest
TOOLS={'sha256':{'side_effects':False,'network':False},'word_count':{'side_effects':False,'network':False},'json_validate':{'side_effects':False,'network':False}}
class ToolRequest(BaseModel):
    subject: str=Field(min_length=1)
    tool: str
    content: str=Field(max_length=12000)
def execute_tool(req):
    if req.tool not in TOOLS: raise HTTPException(404,'Tool not registered')
    if req.tool=='sha256': result={'sha256':digest(req.content)}
    elif req.tool=='word_count': result={'words':len(req.content.split())}
    else:
        import json
        try: result={'valid':True,'value':json.loads(req.content)}
        except json.JSONDecodeError as e: result={'valid':False,'error':str(e)}
    with database() as c:
        eid=append_event(c,'tool.executed',{'subject':req.subject,'tool':req.tool,'content_hash':digest(req.content)})
    return {'result':result,'audit_id':eid}
