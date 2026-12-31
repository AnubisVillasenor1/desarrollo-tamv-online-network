import re
from pydantic import BaseModel,Field
from fastapi import HTTPException
from .core import database,append_event,digest
SKILLS={
 'echo':{'version':'1.0.0','description':'Echo text','network':False,'effects':False},
 'extractive_summary':{'version':'1.0.0','description':'Return up to three first sentences','network':False,'effects':False},
 'keywords':{'version':'1.0.0','description':'Extract frequent tokens','network':False,'effects':False}
}
class SkillRequest(BaseModel):
    subject: str=Field(min_length=1,max_length=128)
    skill: str
    text: str=Field(min_length=1,max_length=12000)
def run_skill(req):
    if req.skill not in SKILLS: raise HTTPException(404,'Unknown skill')
    if req.skill=='echo': output=req.text
    elif req.skill=='extractive_summary': output=' '.join(re.split(r'(?<=[.!?])\s+',req.text.strip())[:3])[:1800]
    else:
        from collections import Counter
        words=re.findall(r'\w{4,}',req.text.lower(),flags=re.UNICODE)
        output=', '.join(w for w,n in Counter(words).most_common(12))
    with database() as c:
        eid=append_event(c,'isabella.skill.executed',{'subject':req.subject,'skill':req.skill,'input_hash':digest(req.text)})
    return {'status':'completed','skill':req.skill,'output':output,'audit_id':eid,'model_used':False}
