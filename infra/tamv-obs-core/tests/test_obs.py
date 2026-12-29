import json,sys,unittest
from pathlib import Path
import yaml
from jsonschema import Draft202012Validator,FormatChecker
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'sdk/python'))
from tamv_obs import unsigned_event,seal,verify,evaluate_fail_closed,otlp_payload
class Tests(unittest.TestCase):
 def setUp(self):self.event=unsigned_event(federation='F3',service='isabella',latency_ms=14.25,status_code=200)
 def test_schema(self):
  schema=json.loads((ROOT/'contracts/tamv-obs-schema.json').read_text(encoding='utf-8'));Draft202012Validator.check_schema(schema)
  Draft202012Validator(schema,format_checker=FormatChecker()).validate(seal(self.event))
 def test_signature(self):
  key=Ed25519PrivateKey.generate();event=seal(self.event,key,'test');self.assertTrue(verify(event,key.public_key()));self.assertFalse(verify(event))
 def test_tamper(self):
  event=seal(self.event);event['telemetry']['latency_ms']=999;self.assertFalse(verify(event))
 def test_fail_closed(self):self.assertEqual(evaluate_fail_closed({'identity':True,'authority':True,'policy':True,'evidence':True}), 'DENY')
 def test_no_fake_governance(self):self.assertEqual(self.event['governance']['decision'],'NOT_EVALUATED')
 def test_otlp(self):self.assertEqual(otlp_payload(seal(self.event))['resourceLogs'][0]['scopeLogs'][0]['logRecords'][0]['traceId'],self.event['trace_id'])
 def test_yaml(self):
  for p in list((ROOT/'config').glob('*.yaml'))+list(ROOT.glob('*.yml'))+list((ROOT/'grafana').rglob('*.yaml'))+list((ROOT/'contracts').glob('*.yaml')):self.assertIsNotNone(yaml.safe_load(p.read_text(encoding='utf-8')),str(p))
 def test_collector_loki(self):
  c=yaml.safe_load((ROOT/'config/otel-collector.yaml').read_text(encoding='utf-8'));self.assertEqual(c['exporters']['otlphttp/loki']['endpoint'],'http://loki:3100/otlp')
 def test_compose_local_ports(self):
  c=yaml.safe_load((ROOT/'docker-compose.yml').read_text(encoding='utf-8'));self.assertTrue(all(str(port).startswith('127.0.0.1:') for s in c['services'].values() for port in s.get('ports',[])))
 def test_no_default_password(self):self.assertIn(':?Set TAMV_GRAFANA_PASSWORD', (ROOT/'docker-compose.yml').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()

