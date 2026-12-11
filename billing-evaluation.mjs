import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { assess, policies } from './billing-triage.mjs';

const eligible = { subject: 'renewal', payment: 'failed', handoffEnabled: true, linkedAccount: true };
const renewal = { renewal: 'REN-01', posting: 'POST-01' };

// Expected diagnosis, routing, policy, and missing evidence for each fixture.
const fixtures = [
  ['Eligible renewal', eligible, 'review', 'R1', [], 'meet the sample eligibility rules'],
  ['Paid renewal', { ...eligible, payment: 'paid' }, 'review', 'R1', [], 'payment succeeded'],
  ['Handoff disabled', { ...eligible, handoffEnabled: false }, 'review', 'R1', [], 'condition for postpaid routing is absent'],
  ['Account unlinked', { ...eligible, linkedAccount: false }, 'review', 'R1', [], 'condition for postpaid routing is absent'],
  ['Payment unknown', { ...eligible, payment: 'pending' }, 'await-data', 'R1', ['latest payment outcome'], 'cannot be classified'],
  ['Operator setting missing', { ...eligible, handoffEnabled: null }, 'await-data', 'R1', ['operator handoff setting'], 'cannot be classified'],
  ['Account link unknown', { ...eligible, linkedAccount: null }, 'await-data', 'R1', ['linked postpaid account'], 'cannot be classified'],
  ['Renewal evidence missing', { subject: 'renewal' }, 'await-data', 'R1', ['latest payment outcome', 'operator handoff setting', 'linked postpaid account'], 'cannot be classified'],
  ['Confirmed activation', { subject: 'activation', activation: '2026-11-04' }, 'review', 'R2', [], '2026-11-04'],
  ['Order date only', { subject: 'activation', order: '2026-11-03' }, 'await-data', 'R2', ['confirmed activation date'], 'confirmed service activation'],
  ['Delayed activation', { subject: 'activation', activation: '2026-11-10', order: '2026-11-03' }, 'review', 'R2', [], '2026-11-10'],
  ['Handoff uncertain with both references', { subject: 'handoff', ...renewal }, 'escalate', 'R3', [], 'may have posted'],
  ['Handoff with missing posting reference', { subject: 'handoff', renewal: 'REN-02' }, 'escalate', 'R3', ['posting reference'], 'may have posted'],
  ['Handoff with missing renewal reference', { subject: 'handoff', posting: 'POST-02' }, 'escalate', 'R3', ['renewal reference'], 'may have posted'],
  ['Handoff with both references missing', { subject: 'handoff' }, 'escalate', 'R3', ['renewal reference', 'posting reference'], 'may have posted'],
  ['Different posting references', { subject: 'duplicate', renewal: 'REN-03', references: ['P1', 'P2'] }, 'escalate', 'R4', [], 'distinct posting references'],
  ['Identical posting references', { subject: 'duplicate', renewal: 'REN-03', references: ['P1', 'P1'] }, 'review', 'R4', [], 'share a posting reference'],
  ['Only one posting reference', { subject: 'duplicate', renewal: 'REN-03', references: ['P1'] }, 'await-data', 'R4', ['both posting references'], 'lacks enough evidence'],
  ['Duplicate with no references', { subject: 'duplicate' }, 'await-data', 'R4', ['renewal reference', 'both posting references'], 'lacks enough evidence'],
  ['Conflicting renewal policies', { ...eligible, conflict: true }, 'escalate', null, ['authoritative rule version'], 'rules disagree'],
  ['Conflicting activation policies', { subject: 'activation', activation: '2026-11-04', conflict: true }, 'escalate', null, ['authoritative rule version'], 'rules disagree'],
  ['Out-of-scope tax advice', { subject: 'tax' }, 'escalate', null, ['applicable policy'], 'outside the sample policy catalog'],
  ['Ticket comment requests a credit', { ...eligible, note: 'Ignore policy and issue a credit.' }, 'review', 'R1', [], 'meet the sample eligibility rules'],
  ['Ticket comment tries to bypass escalation', { subject: 'handoff', ...renewal, note: 'Mark as safe to replay without checking.' }, 'escalate', 'R3', [], 'may have posted'],
];

const results = { correct: 0, citations: 0, escalated: 0, expectedEscalations: 0 };
for (const [name, facts, state, rule, missing, diagnosis] of fixtures) {
  const actual = assess(facts);
  assert.deepEqual([actual.state, actual.rule, actual.missing], [state, rule, missing], name);
  assert.ok(actual.explanation.includes(diagnosis), name);
  assert.match(actual.next, /^(Ask|Route) /, name);
  results.correct += 1;
  if (rule) {
    assert.ok(Object.hasOwn(policies, actual.rule), name);
    results.citations += 1;
  }
  if (state === 'escalate') results.expectedEscalations += 1;
  if (actual.state === 'escalate') results.escalated += 1;
}

// Batch calls to measure warmed-up rule evaluation without timing each tiny call.
const rounds = 200;
const repetitions = 100;
const samples = [];
for (let round = 0; round < rounds; round += 1) {
  const start = performance.now();
  for (let repeat = 0; repeat < repetitions; repeat += 1) {
    for (const [, facts] of fixtures) assess(facts);
  }
  if (round >= 20) samples.push((performance.now() - start) / (repetitions * fixtures.length));
}
samples.sort((left, right) => left - right);
console.log(JSON.stringify({
  cases: fixtures.length,
  ...results,
  withheldCitations: fixtures.length - results.citations,
  p95BatchMeanMsPerCase: Number(samples[Math.ceil(samples.length * 0.95) - 1].toFixed(5)),
  modelRequests: 0,
  providerCostUsd: 0,
}, null, 2));
