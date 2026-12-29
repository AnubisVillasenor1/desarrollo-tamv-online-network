"""Cliente WebSocket con reconexion, cursor y backoff limitado."""
import asyncio, json, random
import websockets

class ReconnectingClient:
    def __init__(self,url,get_ticket,on_event):
        self.url=url;self.get_ticket=get_ticket;self.on_event=on_event;self.cursor=0;self.stopped=False
    async def run(self):
        attempt=0
        while not self.stopped:
            try:
                ticket=await self.get_ticket()
                async with websockets.connect(self.url,subprotocols=['tamv.ticket.'+ticket],max_size=65536,ping_interval=20,ping_timeout=20) as ws:
                    attempt=0
                    while not self.stopped:
                        await ws.send(json.dumps({'type':'resume','after':self.cursor}))
                        async for raw in ws:
                            item=json.loads(raw)
                            if item.get('type')=='event':
                                if item['seq']>self.cursor:
                                    await self.on_event(item)
                                    self.cursor=item['seq']
                            if item.get('type')=='resume_complete':break
                        await asyncio.sleep(2)
            except (OSError,websockets.WebSocketException,ValueError):
                delay=min(30,0.5*2**min(attempt,6));attempt+=1
                await asyncio.sleep(delay*(0.5+random.random()/2))
    def stop(self):self.stopped=True
