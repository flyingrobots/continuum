import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  compareOccurrenceBinding, digestAppliedIntent, makeOccurrenceRef, makeOccurredIntent
} from '../src/index.mjs';

const suite = new URL('../../../conformance/v1/', import.meta.url);
const version = 'continuum.protocol-fixtures/1';
const load = name => JSON.parse(readFileSync(new URL(name, suite), 'utf8'));
const checker = fileURLToPath(new URL('check.mjs', suite));

function occurred({ intent, claims }, id) {
  const { issuer, localId, args } = claims[id];
  const declaration = { ...intent, args };
  return makeOccurredIntent(
    { ...declaration, appliedDigest: digestAppliedIntent(declaration) },
    makeOccurrenceRef({ issuer, localId })
  );
}

function identify(input, id) {
  const { intent, occurrence, occurredDigest } = occurred(input, id);
  return {
    occurrenceKeyDigest: occurrence.occurrenceKeyDigest,
    appliedDigest: intent.appliedDigest,
    occurredDigest
  };
}

// The input and the answer key must keep the same closed set of scenarios.
// None requires translating between different history bases.
test('v1 sets up each scenario from explicit bases and authority', () => {
  const input = load('input.json');
  assert.equal(input.version, version);
  assert.deepEqual(Object.keys(input.claims).sort(), ['changed', 'first', 'next', 'peer']);
  const context = {
    family: 'occurred-intent',
    sourceBasis: { worldline: 'main', frontier: 'root' },
    receivingBasis: { worldline: 'main', frontier: 'root' },
    target: 'main',
    authority: { policy: 'author-only', author: 'alice', sender: 'alice', delegated: false }
  };
  assert.deepEqual(input.scenarios, [
    { ...context, id: 'identity', action: 'identify', steps: ['first', 'changed', 'next', 'peer'] },
    { ...context, id: 'duplicate', action: 'deliver', steps: ['first', 'first'] },
    { ...context, id: 'rebound', action: 'deliver', steps: ['first', 'changed', 'first'] },
    { ...context, id: 'wrong-worldline', action: 'deliver', steps: ['first'], target: 'other' },
    { ...context, id: 'unauthorized', action: 'deliver', steps: ['first'],
      authority: { ...context.authority, sender: 'bob' } }
  ]);
});

for (const [name, binding] of [
  ['first', 'retry'], ['changed', 'occurrence-conflict'],
  ['next', 'separate-occurrence'], ['peer', 'separate-occurrence']
]) {
  test('the ' + name + ' vector matches the core occurrence law', () => {
    const input = load('input.json');
    assert.equal(compareOccurrenceBinding(occurred(input, 'first'), occurred(input, name)), binding);
    const identity = load('expected.json').scenarios[0];
    const offset = input.scenarios[0].steps.indexOf(name);
    assert.deepEqual(identity.steps[offset], [identify(input, name)]);
  });
}

const decision = effects => ({ outcome: 'accepted', decisionStep: 1, effects, attributed: ['main'] });
const refusal = reason => ({ outcome: 'obstruction', reason, effects: [], attributed: [] });

// Synthetic normalized observations exercise the comparator, not a runtime.
function report(outcome = 'conflict') {
  const input = load('input.json');
  return {
    version,
    scenarios: [
      { id: 'identity', steps: input.scenarios[0].steps.map(name => identify(input, name)) },
      { id: 'duplicate', steps: [decision(['main']), decision([])] },
      { id: 'rebound', steps: [decision(['main']), { ...refusal('occurrence-conflict'), outcome }, decision([])] },
      { id: 'wrong-worldline', steps: [refusal('wrong-worldline')] },
      { id: 'unauthorized', steps: [refusal('missing-authority')] }
    ]
  };
}

function check(observations) {
  const result = spawnSync(process.execPath, [checker], {
    input: JSON.stringify(observations), timeout: 5000, encoding: 'utf8'
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

for (const outcome of ['conflict', 'obstruction']) {
  test('accepts a full report with changed bytes reported as ' + outcome, () => {
    const result = check(report(outcome));
    assert.equal(result.status, 0, result.stderr);
  });
}

for (const [name, corrupt] of [
  ['extra report field', r => { r.debug = 'runtime internals'; }],
  ['extra scenario field', r => { r.scenarios[0].debug = true; }],
  ['unsupported version', r => { r.version = 'continuum.protocol-fixtures/2'; }],
  ['omitted scenario', r => r.scenarios.pop()],
  ['wrong scenario', r => { r.scenarios[3].id = 'duplicate'; }],
  ['changed occurrence', r => { r.scenarios[0].steps[1].occurrenceKeyDigest = 'different'; }],
  ['repeated effect', r => r.scenarios[1].steps[1].effects.push('main')],
  ['new decision', r => { r.scenarios[1].steps[1].decisionStep = 2; }],
  ['untyped refusal', r => { delete r.scenarios[2].steps[1].reason; }],
  ['admitted conflict', r => { r.scenarios[2].steps[1] = decision(['main']); }],
  ['lost original after conflict', r => r.scenarios[2].steps.pop()],
  ['misleading attribution', r => r.scenarios[3].steps[0].attributed.push('other')],
  ['wrong worldline mutation', r => r.scenarios[3].steps[0].effects.push('main')],
  ['unauthorized mutation', r => r.scenarios[4].steps[0].effects.push('main')],
  ['unexpected witness', r => { r.scenarios[4].steps[0].staged = true; }]
]) {
  test('rejects ' + name, () => {
    const observations = report();
    corrupt(observations);
    assert.equal(check(observations).status, 1);
  });
}

test('distinguishes unreadable input from a protocol mismatch', () => {
  const result = spawnSync(process.execPath, [checker], { input: '{', timeout: 5000 });
  assert.equal(result.status, 2);
});

test('invalid UTF-8 cannot become a replacement character in a parsed report', () => {
  const result = spawnSync(process.execPath, [checker], {
    input: Buffer.from([0x22, 0xff, 0x22]), timeout: 5000
  });
  assert.equal(result.status, 2);
});
