"""TAMV native node inventory: single-flight, stale-while-revalidate, ordered commits."""
from __future__ import annotations
import copy, threading, time
from concurrent.futures import ThreadPoolExecutor, TimeoutError
from dataclasses import dataclass,field
from typing import Callable

STALE_AFTER_S=60.0
SNAPSHOT_WAIT_S=1.0
RELIST_WAIT_S=20.0

@dataclass
class Listing:
    machines:tuple[dict,...]=()
    listed_at:float|None=None
    error:str|None=None
    loading:bool=False
    seq:int=0

class MachineRegistry:
    def __init__(self,provider:Callable[[str],list[dict]],self_id:str='local'):
        self.provider=provider;self.self_id=self_id
        self.lock=threading.RLock();self.pool=ThreadPoolExecutor(max_workers=4,thread_name_prefix='tamv-relist')
        self.listings:dict[str,Listing]={};self.flights={};self.sequences={};self.nodes={};self.suppressed=set()
        self.active_accounts=set();self.epochs={}
    def hold(self,account):
        with self.lock:
            if account not in self.active_accounts:self.epochs[account]=self.epochs.get(account,0)+1
            self.active_accounts.add(account)
    def detach(self,account):
        with self.lock:
            self.active_accounts.discard(account)
            self.epochs[account]=self.epochs.get(account,0)+1
            self.listings.pop(account,None)
            self.nodes={k:v for k,v in self.nodes.items() if v.get('account')!=account or not v.get('auto')}
            for node in self.nodes.values():
                if node.get('account')==account:node.pop('account',None);node.pop('machine_id',None)
            self.suppressed={x for x in self.suppressed if x[0]!=account}
    def _relist(self,account,seq,epoch):
        try:
            machines=self.provider(account)
            if not isinstance(machines,list):raise ValueError('INVALID_LISTING')
            seen=set()
            for machine in machines:
                if not isinstance(machine,dict) or not isinstance(machine.get('id'),str) or not isinstance(machine.get('url'),str):raise ValueError('INVALID_MACHINE')
                if machine['id'] in seen:raise ValueError('DUPLICATE_MACHINE')
                seen.add(machine['id'])
            with self.lock:
                if account not in self.active_accounts or epoch!=self.epochs.get(account) or seq<self.listings.get(account,Listing()).seq:return
                self._reconcile(account,machines)
                self.listings[account]=Listing(tuple(copy.deepcopy(machines)),time.time(),None,False,seq)
        except Exception:
            with self.lock:
                previous=self.listings.get(account,Listing())
                if account in self.active_accounts and epoch==self.epochs.get(account) and seq>=previous.seq:
                    self.listings[account]=Listing(previous.machines,previous.listed_at,'LISTING_FAILED',False,seq)
    def _reconcile(self,account,machines):
        listed={m['id'] for m in machines}
        for key,node in list(self.nodes.items()):
            if node.get('account')==account and node.get('machine_id') not in listed:
                if node.get('auto'):del self.nodes[key]
                else:node.pop('account',None);node.pop('machine_id',None)
        for m in machines:
            if m['id']==self.self_id or (account,m['id']) in self.suppressed:continue
            url=m['url']
            if not url.startswith('https://') and not url.startswith('http://127.0.0.1:'):continue
            match=next((n for n in self.nodes.values() if n.get('account')==account and n.get('machine_id')==m['id']),None)
            if match:
                match['url']=url;match['status']=m.get('status','UNKNOWN');continue
            by_url=next((n for n in self.nodes.values() if n.get('url')==url),None)
            if by_url:
                by_url.update(account=account,machine_id=m['id']);continue
            self.nodes[f'{account}:{m["id"]}']={'account':account,'machine_id':m['id'],'url':url,'label':m.get('name',m['id']),'status':m.get('status','UNKNOWN'),'auto':True}
    def refresh(self,account,wait=RELIST_WAIT_S):
        with self.lock:
            if account not in self.active_accounts:return self.snapshot(account,False)
            flight=self.flights.get(account)
            if flight is None or flight.done():
                seq=self.sequences.get(account,0)+1;self.sequences[account]=seq
                old=self.listings.get(account,Listing())
                self.listings[account]=Listing(old.machines,old.listed_at,old.error,True,old.seq)
                flight=self.pool.submit(self._relist,account,seq,self.epochs[account]);self.flights[account]=flight
        try:flight.result(timeout=wait)
        except TimeoutError:pass
        return self.snapshot(account,False)
    def snapshot(self,account,auto_refresh=True):
        with self.lock:
            entry=copy.deepcopy(self.listings.get(account,Listing()))
            stale=entry.listed_at is None or time.time()-entry.listed_at>STALE_AFTER_S
        if auto_refresh and stale:return self.refresh(account,SNAPSHOT_WAIT_S)
        with self.lock:return {'state':'loading' if entry.loading else 'error' if entry.error else 'ready' if entry.listed_at else 'idle','machines':list(entry.machines),'listed_at':entry.listed_at,'error':entry.error,'connections':copy.deepcopy([n for n in self.nodes.values() if n.get('account')==account])}
    def disconnect(self,account,machine_id):
        with self.lock:
            self.suppressed.add((account,machine_id))
            self.nodes={k:v for k,v in self.nodes.items() if not(v.get('account')==account and v.get('machine_id')==machine_id and v.get('auto'))}
    def reconnect(self,account,machine_id):
        with self.lock:self.suppressed.discard((account,machine_id))
        return self.refresh(account)
