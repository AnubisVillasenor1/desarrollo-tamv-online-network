import test from 'node:test';import assert from 'node:assert/strict';import {randomBytes} from 'node:crypto';
import {signWebhook,verifyWebhook} from '../src/webhooks.js';import {TicketAuthority} from '../src/tickets.js';
test('webhook firma autentica',()=>{const secret='example-secret';const body=Buffer.from('{"ok":true}');const headers=signWebhook(secret,body);assert.equal(verifyWebhook(secret,body,headers),headers['x-tamv-event-id']);assert.throws(()=>verifyWebhook(secret,Buffer.from('{}'),headers));});
test('webhook expirado',()=>{const body=Buffer.from('{}');const headers=signWebhook('secret',body,100);assert.throws(()=>verifyWebhook('secret',body,headers,{now:1000}));});
test('ticket ws unico',()=>{const t=new TicketAuthority(randomBytes(32));const token=t.issue({owner:'a',tenant:'t',scopes:['events.read']});assert.equal(t.consume(token).tenant,'t');assert.throws(()=>t.consume(token));});
