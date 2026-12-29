"""Instrumental local de evidencia. No es BookPI productivo."""
from __future__ import annotations
import argparse,hashlib,json,os
from datetime import datetime,timezone
from pathlib import Path

def canonical(obj):
    return json.dumps(obj,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode('utf-8')

def gate(identity=False,authority=False,policy=False,evidence=False,safety=False):
    checks={'IDENTITY':identity,'AUTHORITY':authority,'POLICY':policy,'EVIDENCE':evidence,'SAFETY':safety}
    return {'allowed':all(v is True for v in checks.values()),'failed':[k for k,v in checks.items() if v is not True]}

def sha256(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
    return h.hexdigest()

def manifest(root):
    base=Path(root).resolve()
    if not base.is_dir():raise ValueError('Ruta no es directorio')
    files=[]
    for f in sorted(base.rglob('*')):
        if f.is_file() and not any(x in {'.git','node_modules','.next'} for x in f.relative_to(base).parts):
            files.append({'path':f.relative_to(base).as_posix(),'sha256':sha256(f),'bytes':f.stat().st_size})
    return {'root':str(base),'files':files,'count':len(files)}

def append_event(path,event):
    p=Path(path);p.parent.mkdir(parents=True,exist_ok=True)
    previous='0'*64
    if p.exists() and p.stat().st_size:
        valid=verify_chain(path)
        if not valid['valid']:raise ValueError('Cadena existente inválida')
        previous=valid['head']
    payload={'timestamp':datetime.now(timezone.utc).isoformat(),'event':event,'previous':previous}
    payload['hash']=hashlib.sha256(canonical(payload)).hexdigest()
    with p.open('a',encoding='utf-8') as f:
        f.write(json.dumps(payload,ensure_ascii=False,sort_keys=True)+'\n');f.flush();os.fsync(f.fileno())
    return payload

def verify_chain(path):
    previous='0'*64;count=0
    try:
        with open(path,encoding='utf-8') as f:
            for line in f:
                obj=json.loads(line)
                digest=obj.pop('hash')
                if obj['previous']!=previous or hashlib.sha256(canonical(obj)).hexdigest()!=digest:
                    return {'valid':False,'count':count,'head':previous}
                previous=digest;count+=1
        return {'valid':True,'count':count,'head':previous}
    except (OSError,ValueError,KeyError,TypeError):return {'valid':False,'count':count,'head':previous}

def main():
    a=argparse.ArgumentParser();sub=a.add_subparsers(dest='cmd',required=True)
    x=sub.add_parser('manifest');x.add_argument('path')
    x=sub.add_parser('verify');x.add_argument('path')
    x=sub.add_parser('record');x.add_argument('path');x.add_argument('message')
    x=sub.add_parser('gate');x.add_argument('--all-approved',action='store_true')
    v=a.parse_args()
    if v.cmd=='manifest':result=manifest(v.path)
    elif v.cmd=='verify':result=verify_chain(v.path)
    elif v.cmd=='record':result=append_event(v.path,{'message':v.message})
    else:result=gate(*([True]*5 if v.all_approved else [False]*5))
    print(json.dumps(result,indent=2,ensure_ascii=False))
if __name__=='__main__':main()
