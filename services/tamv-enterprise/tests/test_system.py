import os,tempfile
fd,path=tempfile.mkstemp();os.close(fd)
os.environ['TAMV_DB']=path
os.environ['TAMV_ADMIN_TOKEN']='integration-test-token'
from fastapi.testclient import TestClient
from app.main import app
HEAD={'Authorization':'Bearer integration-test-token'}
def test_all():
    with TestClient(app) as c:
        assert c.get('/health').status_code==200
        assert c.get('/v1/rdm/records').status_code==401
        r=c.post('/v1/governance/evaluate',headers=HEAD,json={'subject':'a','role':'citizen','resource':'rdm.record','action':'create'})
        assert r.json()['allowed'] is False
        r=c.post('/v1/rdm/records',headers=HEAD,json={'title':'RDM','owner':'test','payload':{'x':1}})
        assert r.status_code==201
        assert c.get('/v1/rdm/records/'+r.json()['id'],headers=HEAD).status_code==200
        assert c.post('/v1/consents',headers=HEAD,json={'subject':'a','purpose':'research','granted':False}).status_code==200
        assert c.post('/v1/isabella/execute',headers=HEAD,json={'subject':'a','skill':'echo','text':'hola'}).json()['output']=='hola'
        assert c.post('/v1/tools/execute',headers=HEAD,json={'subject':'a','tool':'word_count','content':'hola mundo'}).json()['result']['words']==2
        assert c.get('/v1/bookpi/verify',headers=HEAD).json()['valid'] is True
        assert c.get('/v1/latido/metrics',headers=HEAD).json()['audit_entries']>=4
        assert c.get('/openapi.json').status_code==200
