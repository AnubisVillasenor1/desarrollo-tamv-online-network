"""Loopback REST API. Bootstrap key is printed once at startup."""
import argparse,json,os,base64
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from .core import Core,Forbidden,BadInput
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def reply(self,status,data):
  body=json.dumps(data,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def actor(self):
  header=self.headers.get('Authorization','')
  if not header.startswith('Bearer '):raise Forbidden('AUTH_REQUIRED')
  return self.server.core.auth(header[7:])
 def do_GET(self):
  try:
   if self.path=='/health':return self.reply(200,{'status':'ok'})
   actor=self.actor()
   if self.path=='/v1/audit/verify':
    self.server.core.check(actor,'audit.read',actor['tenant']);return self.reply(200,{'valid':self.server.core.verify_audit()})
   return self.reply(404,{'error':'NOT_FOUND'})
  except Forbidden as e:self.reply(403,{'error':str(e)})
 def do_POST(self):
  try:
   size=int(self.headers.get('Content-Length','0'))
   if size<1 or size>210000:raise BadInput('BODY_LIMIT')
   data=json.loads(self.rfile.read(size));actor=self.actor();core=self.server.core
   if self.path=='/v1/docs':return self.reply(201,core.create_doc(actor,data.get('federation'),data.get('content'),data.get('parent')))
   if self.path=='/v1/search':return self.reply(200,{'results':core.search(actor,data.get('query'),data.get('limit',10))})
   if self.path=='/v1/verify':return self.reply(200,core.verify_doc(actor,data.get('id')))
   return self.reply(404,{'error':'NOT_FOUND'})
  except Forbidden as e:self.reply(403,{'error':str(e)})
  except (BadInput,ValueError,TypeError,KeyError) as e:self.reply(400,{'error':str(e)})
def main():
 p=argparse.ArgumentParser();p.add_argument('--db',default='tamv.db');p.add_argument('--port',type=int,default=8765);a=p.parse_args()
 key=os.environ.get('TAMV_MASTER_KEY_B64')
 if not key:raise SystemExit('Set TAMV_MASTER_KEY_B64 to a persistent 32-byte base64 secret')
 core=Core(Path(a.db),base64.b64decode(key,validate=True))
 bootstrap=os.environ.get('TAMV_BOOTSTRAP','')
 if bootstrap=='1':print('BOOTSTRAP (store securely, shown once):',core.issue('tamv','admin',['docs.read','docs.write','audit.read','admin'])['api_key'],flush=True)
 server=ThreadingHTTPServer(('127.0.0.1',a.port),Handler);server.core=core
 try:server.serve_forever()
 finally:server.server_close();core.close()
if __name__=='__main__':main()
