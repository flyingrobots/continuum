import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const suite = new URL('../../../conformance/v2/', import.meta.url);
const version = 'continuum.protocol-fixtures/2';
const sourceBasis = { runtime: 'sender', worldline: 'origin', frontier: 's1' };
const receivingBasis = { runtime: 'receiver', worldline: 'main', frontier: 'r2' };
const witness = { sourceAnchor: 's0', receivingAnchor: 'r0' };

test('transport vectors vary one relevant condition at a time, preserving authored identity', () => {
  const input = JSON.parse(readFileSync(new URL('input.json', suite), 'utf8'));
  assert.equal(input.version, version);
  const context = {
    action: 'transport', family: 'occurred-intent', sourceBasis, receivingBasis, target: 'main',
    authority: { policy: 'author-only', author: 'alice', sender: 'alice', delegated: false },
    comparison: { ...witness, sourceCommit: 'shared', receivingCommit: 'shared' },
    maxClaims: 1, steps: ['first']
  };
  assert.deepEqual(input.scenarios, [
    { ...context, id: 'missing-basis', comparison: { ...context.comparison, receivingAnchor: null, receivingCommit: null } },
    { ...context, id: 'incompatible-basis', comparison: { ...context.comparison, receivingCommit: 'unrelated' } },
    { ...context, id: 'limit', maxClaims: 0 },
    { ...context, id: 'denied', authority: { ...context.authority, sender: 'bob' } },
    { ...context, id: 'duplicate-transport', steps: ['first', 'first'] }
  ]);
  const original = JSON.parse(readFileSync(new URL('../v1/input.json', suite), 'utf8'));
  assert.deepEqual(input.intent, original.intent);
  assert.deepEqual(input.claims, { first: original.claims.first });
});

function refusal(id, reason, receivingAnchor = 'r0') {
  return { id, steps: [{
    outcome: 'obstruction', reason, witness: { ...witness, receivingAnchor },
    introductions: [], effects: [], attributed: []
  }] };
}

// Synthetic report. A receiver could suppress the second write while
// accidentally introducing a second family, so measure both.
function report() {
  const accepted = {
    outcome: 'accepted', transportStep: 1, decisionStep: 1,
    witness, normalizedAt: receivingBasis, introductions: ['first'], effects: ['main'], attributed: ['main']
  };
  return {
    version, scenarios: [
      refusal('missing-basis', 'missing-basis', null),
      refusal('incompatible-basis', 'incompatible-basis'),
      refusal('limit', 'resource-limit'),
      refusal('denied', 'missing-authority'),
      { id: 'duplicate-transport', steps: [accepted, { ...accepted, introductions: [], effects: [] }] }
    ]
  };
}

function check(value) {
  const command = fileURLToPath(new URL('check.mjs', suite));
  const result = spawnSync(process.execPath, [command], {
    input: JSON.stringify(value), encoding: 'utf8', timeout: 5000
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result.status;
}

test('accepts witnessed refusals and exactly one introduction on the comparable frontier', () => {
  assert.equal(check(report()), 0);
});

for (const [name, change] of [
  ['missing comparison witness', r => { delete r[0].steps[0].witness; }],
  ['invented ancestry', r => { r[0].steps[0].witness.receivingAnchor = 'r0'; }],
  ['incompatible treated as missing', r => { r[1].steps[0].reason = 'missing-basis'; }],
  ['partial introduction beyond budget', r => r[2].steps[0].introductions.push('first')],
  ['attribution despite denied authority', r => r[3].steps[0].attributed.push('main')],
  ['source used as target', r => { r[4].steps[0].normalizedAt = sourceBasis; }],
  ['second transport identity', r => { r[4].steps[1].transportStep = 2; }],
  ['second introduction', r => r[4].steps[1].introductions.push('first')],
  ['second admission decision', r => { r[4].steps[1].decisionStep = 2; }],
  ['repeated effect', r => r[4].steps[1].effects.push('main')],
  ['skipped retry', r => r[4].steps.pop()]
]) {
  test('transport checker rejects ' + name, () => {
    const value = report();
    assert.equal(check(value), 0);
    change(value.scenarios);
    assert.equal(check(value), 1);
  });
}
