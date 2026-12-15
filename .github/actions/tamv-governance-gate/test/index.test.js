'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { canonicalJson, evaluatePolicy, readInput } = require('../index.js');

const policy = { allowedCapabilities: ['test', 'publish'], requireApprovalFor: ['publish'] };

test('allows explicitly permitted capability', () => {
  assert.equal(evaluatePolicy({ capability: 'test', policy, approvalGranted: false, mode: 'enforce' }).decision, 'allow');
});
test('denies unlisted capability', () => {
  assert.equal(evaluatePolicy({ capability: 'deploy', policy, approvalGranted: true, mode: 'enforce' }).decision, 'deny');
});
test('requires human approval for protected capability', () => {
  assert.equal(evaluatePolicy({ capability: 'publish', policy, approvalGranted: false, mode: 'enforce' }).reason, 'HUMAN_APPROVAL_REQUIRED');
});
test('allows protected capability only with approval', () => {
  assert.equal(evaluatePolicy({ capability: 'publish', policy, approvalGranted: true, mode: 'enforce' }).decision, 'allow');
});
test('dry-run never grants permission', () => {
  assert.equal(evaluatePolicy({ capability: 'test', policy, approvalGranted: false, mode: 'dry-run' }).decision, 'would_allow');
});
test('rejects malformed policy and mode', () => {
  assert.equal(evaluatePolicy({ capability: 'test', policy: {}, approvalGranted: true, mode: 'enforce' }).decision, 'deny');
  assert.equal(evaluatePolicy({ capability: 'test', policy, approvalGranted: true, mode: 'execute' }).reason, 'INVALID_MODE');
});
test('canonical JSON is stable across key order', () => {
  assert.equal(canonicalJson({ z: 1, a: { d: 2, b: 3 } }), '{"a":{"b":3,"d":2},"z":1}');
});


test('reads GitHub Actions inputs with their declared hyphenated environment names', () => {
  const env = {
    'INPUT_POLICY-JSON': '{"allowedCapabilities":["test"]}',
    'INPUT_APPROVAL-GRANTED': 'true',
    'INPUT_AUDIT-DIRECTORY': '.tamv/receipts',
    INPUT_CAPABILITY: 'test',
    INPUT_MODE: 'enforce',
  };
  assert.equal(readInput('policy-json', env), '{"allowedCapabilities":["test"]}');
  assert.equal(readInput('approval-granted', env), 'true');
  assert.equal(readInput('audit-directory', env), '.tamv/receipts');
  assert.equal(readInput('capability', env), 'test');
  assert.equal(readInput('mode', env), 'enforce');
});

test('keeps underscore aliases as a compatibility fallback and defaults fail closed', () => {
  const env = {
    INPUT_POLICY_JSON: '{"allowedCapabilities":["test"]}',
    INPUT_APPROVAL_GRANTED: 'false',
    INPUT_AUDIT_DIRECTORY: '.tamv/legacy',
  };
  assert.equal(readInput('policy-json', env), '{"allowedCapabilities":["test"]}');
  assert.equal(readInput('approval-granted', env), 'false');
  assert.equal(readInput('audit-directory', env), '.tamv/legacy');
  assert.equal(readInput('missing-input', env), '');
  assert.equal(readInput('missing-input', env, 'fallback'), 'fallback');
});

test('hyphenated approval input is applied to protected capabilities', () => {
  const env = { 'INPUT_APPROVAL-GRANTED': 'true' };
  const allowed = evaluatePolicy({
    capability: 'publish',
    policy,
    approvalGranted: readInput('approval-granted', env).toLowerCase() === 'true',
    mode: 'enforce',
  });
  assert.equal(allowed.decision, 'allow');
});
