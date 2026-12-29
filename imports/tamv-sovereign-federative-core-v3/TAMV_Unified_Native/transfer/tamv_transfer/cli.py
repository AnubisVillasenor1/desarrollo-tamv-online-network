import argparse,base64,json,os,sys
from pathlib import Path
from .core import TransferCore,TransferError

def main(argv=None):
 p=argparse.ArgumentParser(prog='tamv-transfer');p.add_argument('--root',default=os.getenv('TAMV_HOME','./tamv-home'))
 sub=p.add_subparsers(dest='action',required=True)
 sub.add_parser('list');b=sub.add_parser('backup');b.add_argument('--label',default='manual')
 r=sub.add_parser('restore');r.add_argument('--archive',required=True)
 u=sub.add_parser('undo');u.add_argument('--transfer',required=True)
 t=sub.add_parser('transfer');t.add_argument('--source',required=True);t.add_argument('--only',action='append');t.add_argument('--replace',action='store_true');t.add_argument('--yes',action='store_true')
 args=p.parse_args(argv)
 key=base64.b64decode(os.environ['TAMV_TRANSFER_KEY_B64'],validate=True)
 core=TransferCore(Path(args.root),key)
 try:
  if args.action=='list':result=core.list_agents()
  elif args.action=='backup':result={'backup':core.backup(args.label)}
  elif args.action=='restore':core.restore(args.archive);result={'restored':args.archive}
  elif args.action=='undo':result={'restored':core.undo(args.transfer)}
  else:
   rename={};only=[]
   for spec in args.only or []:
    old,sep,new=spec.partition('=');only.append(old)
    if sep:rename[old]=new
   if args.replace and not args.yes:raise TransferError('REPLACE_REQUIRES_YES')
   result=core.transfer(Path(args.source),only or None,rename,args.replace).__dict__
  print(json.dumps(result,indent=2));return 0
 except (TransferError,ValueError,FileNotFoundError) as exc:
  print(f'TAMV_TRANSFER_ERROR: {exc}',file=sys.stderr);return 1
if __name__=='__main__':sys.exit(main())
