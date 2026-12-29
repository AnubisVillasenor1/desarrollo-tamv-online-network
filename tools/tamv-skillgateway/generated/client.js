// Generado desde openapi.json. No editar a mano.
export class TamvClient {
  constructor(baseUrl, getToken) { this.baseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl; this.getToken = getToken; }
  async request(method, path, body) {
    const token = await this.getToken();
    const res = await fetch(this.baseUrl + path, { method, redirect: 'error', headers: { 'authorization': 'Bearer ' + token, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) throw new Error('TAMV_HTTP_' + res.status);
    return res.status === 204 ? null : res.json();
  }
  health(body) { return this.request('GET', '/healthz', undefined); }
  createLiveTicket(body) { return this.request('POST', '/v1/live/ticket', body); }
  publishEvent(body) { return this.request('POST', '/v1/events', body); }
  hermesChat(body) { return this.request('POST', '/v1/hermes/chat', body); }
}
