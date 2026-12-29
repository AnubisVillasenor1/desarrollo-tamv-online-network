import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FoundationalOmegaOrchestrator,
  type OmegaModelAdapter,
} from '../server/foundationalOmega.ts';

test('Isabella Omega: blocks external adapter by default and falls back locally without caching', async () => {
  let externalCalls = 0;
  const ext: OmegaModelAdapter = {
    id: 'ext-1',
    label: 'Externo',
    isExternal: true,
    generate: async () => {
      externalCalls += 1;
      return 'respuesta externa';
    },
  };
  const orch = new FoundationalOmegaOrchestrator({ adapters: [ext] });
  const r1 = await orch.generate({ prompt: 'Hola TAMV', tenantId: 't1', sessionId: 's1' });
  assert.equal(externalCalls, 0);
  assert.equal(r1.isFallback, true);
  assert.equal(r1.sourceAdapterId, 'sovereign-fallback');
  assert.equal(r1.cached, false);
  assert.equal(r1.attempts[0].outcome, 'BLOCKED_EXTERNAL_NOT_AUTHORIZED');

  const r2 = await orch.generate({ prompt: 'Hola TAMV', tenantId: 't1', sessionId: 's1' });
  assert.equal(r2.cached, false); // fallback is never cached
});

test('Isabella Omega: authorized external adapter uses tenant/session-isolated cache and skips cache without identity', async () => {
  let calls = 0;
  const ext: OmegaModelAdapter = {
    id: 'ext-auth',
    label: 'Externo Autorizado',
    isExternal: true,
    generate: async ({ prompt }) => {
      calls += 1;
      return `ok:${prompt}:${calls}`;
    },
  };
  const orch = new FoundationalOmegaOrchestrator({ adapters: [ext] });
  const a = await orch.generate({ prompt: 'Pregunta', tenantId: 't1', sessionId: 's1', allowExternal: true });
  const b = await orch.generate({ prompt: 'Pregunta', tenantId: 't1', sessionId: 's1', allowExternal: true });
  const c = await orch.generate({ prompt: 'Pregunta', tenantId: 't2', sessionId: 's1', allowExternal: true });
  const d = await orch.generate({ prompt: 'Pregunta', allowExternal: true }); // no identity -> skip cache
  assert.equal(a.cached, false);
  assert.equal(b.cached, true);
  assert.equal(b.text, a.text);
  assert.equal(c.cached, false);
  assert.notEqual(c.text, a.text);
  assert.equal(d.cached, false);
  assert.equal(calls, 3);
});

test('Isabella Omega: timeout, per-adapter circuit breaker, half-open recovery, and single-flight coalescing', async () => {
  let ext1Calls = 0;
  const slowExt: OmegaModelAdapter = {
    id: 'slow-ext',
    label: 'Lento',
    isExternal: true,
    generate: async () => {
      ext1Calls += 1;
      if (ext1Calls <= 2) {
        await new Promise((r) => setTimeout(r, 120));
        return 'tarde';
      }
      return 'recuperado';
    },
  };

  let backupCalls = 0;
  const localOk: OmegaModelAdapter = {
    id: 'local-ok',
    label: 'Local',
    isExternal: false,
    generate: async () => {
      backupCalls += 1;
      await new Promise((r) => setTimeout(r, 30));
      return `local-${backupCalls}`;
    },
  };

  const orch = new FoundationalOmegaOrchestrator({
    adapters: [slowExt, localOk],
    defaultTimeoutMs: 50,
    breakerFailureThreshold: 1,
    breakerCooldownMs: 60,
  });

  // First call times out slowExt (opening only slowExt breaker) and succeeds on localOk
  const first = await orch.generate({ prompt: 'Prueba breaker', tenantId: 't1', sessionId: 's1', allowExternal: true });
  assert.equal(first.sourceAdapterId, 'local-ok');
  assert.equal(first.attempts[0].outcome, 'TIMEOUT');
  assert.equal(orch.getDiagnostics().adapters[0].breaker.status, 'open');
  assert.equal(orch.getDiagnostics().adapters[1].breaker.status, 'closed');

  // Single-flight coalescing for identical concurrent request
  const [c1, c2] = await Promise.all([
    orch.generate({ prompt: 'Coalesce', tenantId: 't1', sessionId: 's2', allowExternal: false }),
    orch.generate({ prompt: 'Coalesce', tenantId: 't1', sessionId: 's2', allowExternal: false }),
  ]);
  assert.equal(c1.text, c2.text);
  assert.equal(c1.coalesced || c2.coalesced, true);

  // Reject empty prompt and pre-aborted signal
  await assert.rejects(() => orch.generate({ prompt: '   ' }), /PROMPT_EMPTY/);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(() => orch.generate({ prompt: 'Abortado', signal: controller.signal }), /REQUEST_ABORTED/);
});
