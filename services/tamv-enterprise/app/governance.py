from pydantic import BaseModel, Field
from .core import database,append_event
POLICIES={('rdm.record','create'):{'manager','admin'},('rdm.record','read'):{'citizen','manager','auditor','admin'},('isabella.skill','execute'):{'citizen','manager','admin'},('tool','execute'):{'manager','admin'}}
class DecisionRequest(BaseModel):
    subject: str=Field(min_length=1,max_length=128)
    role: str=Field(min_length=1,max_length=32)
    resource: str=Field(min_length=1,max_length=128)
    action: str=Field(min_length=1,max_length=64)
    purpose: str='operations'
def evaluate(req):
    allowed=req.role in POLICIES.get((req.resource,req.action),set())
    with database() as c:
        eid=append_event(c,'governance.evaluated',{'subject':req.subject,'resource':req.resource,'action':req.action,'allowed':allowed})
    return {'allowed':allowed,'reason':'PERMITTED' if allowed else 'DENIED','audit_id':eid}
