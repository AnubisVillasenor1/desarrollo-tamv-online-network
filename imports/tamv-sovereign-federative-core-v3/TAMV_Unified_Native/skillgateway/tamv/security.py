import base64, hashlib, hmac, json, secrets, time, uuid

def b64(data): return base64.urlsafe_b64encode(data).decode().rstrip('=')
def unb64(data): return base64.urlsafe_b64decode(data + '=' * (-len(data) % 4))

class Security:
    def __init__(self, pepper: bytes):
        if len(pepper) < 32: raise ValueError('pepper >= 32 bytes')
        self.pepper = pepper
    def issue(self, environment='test'):
        if environment not in ('test','live'): raise ValueError('environment')
        kid = b64(secrets.token_bytes(12))
        token = f'tamv_{environment}_{kid}_{b64(secrets.token_bytes(32))}'
        return kid, token, self.verifier(token)
    def verifier(self, token): return hmac.new(self.pepper, token.encode(), hashlib.sha256).digest()
    def check(self, token, expected): return hmac.compare_digest(self.verifier(token), expected)
    def sign_webhook(self, body: bytes, event_id: str, timestamp: int):
        return hmac.new(self.pepper, f'{timestamp}.{event_id}.'.encode()+body, hashlib.sha256).hexdigest()
    def verify_webhook(self, body, event_id, timestamp, signature, window=300):
        if abs(int(time.time()) - int(timestamp)) > window: return False
        return hmac.compare_digest(self.sign_webhook(body,event_id,int(timestamp)), signature)
    def ticket(self, principal, ttl=30):
        payload = {'sub':principal['owner'],'tenant':principal['tenant'],'scopes':principal['scopes'],'exp':int(time.time())+ttl,'jti':str(uuid.uuid4())}
        raw=b64(json.dumps(payload,separators=(',',':')).encode())
        sig=b64(hmac.new(self.pepper,raw.encode(),hashlib.sha256).digest())
        return raw+'.'+sig
    def parse_ticket(self, ticket):
        try:
            raw,sig=ticket.split('.')
            expected=b64(hmac.new(self.pepper,raw.encode(),hashlib.sha256).digest())
            if not hmac.compare_digest(sig,expected): return None
            data=json.loads(unb64(raw))
            return data if data['exp']>=int(time.time()) else None
        except (ValueError,KeyError,TypeError): return None
