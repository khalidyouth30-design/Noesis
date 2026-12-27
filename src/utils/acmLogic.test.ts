import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCriticTrace,
  parseCriticResult,
  shouldRunAdversarialCritic,
} from './acmLogic.ts';

test('shouldRunAdversarialCritic gates fast modes off, deep modes on, and substantive 3 XP prompts on', () => {
  assert.equal(shouldRunAdversarialCritic('low', 'Fix a race condition in auth', true), false);
  assert.equal(shouldRunAdversarialCritic('mid', 'Prove this theorem', true), false);
  assert.equal(shouldRunAdversarialCritic('pro', 'Compare SQL vs NoSQL trade-offs', true), true);
  assert.equal(shouldRunAdversarialCritic('noesis36', 'Plan a habit tracking app architecture', true), true);
  assert.equal(shouldRunAdversarialCritic('pro', 'hi', true), false);
  assert.equal(shouldRunAdversarialCritic('pro', 'Explain async/await race conditions', false), false);
  assert.equal(shouldRunAdversarialCritic('noisis08', 'hi there!', true), false);
  assert.equal(shouldRunAdversarialCritic('noisis08', 'Audit this auth endpoint for race conditions', true), true);
});

test('parseCriticResult and formatCriticTrace extract critiques safely and fall back cleanly', () => {
  const valid = JSON.stringify({
    passed: false,
    severity: 'high',
    critiques: ['Missing null check on user token', 'Race condition under concurrent writes'],
    improvedAnswer: 'Here is the hardened implementation with atomic locking and null checks.',
  });
  const parsed = parseCriticResult(valid, 'draft');
  assert.equal(parsed.passed, false);
  assert.equal(parsed.severity, 'high');
  assert.equal(parsed.critiques.length, 2);
  assert.ok(parsed.improvedAnswer.includes('hardened'));

  const trace = formatCriticTrace(parsed);
  assert.ok(trace.includes('HIGH'));
  assert.ok(trace.includes('Missing null check'));

  const broken = parseCriticResult('not valid json', 'Safe fallback draft');
  assert.equal(broken.passed, true);
  assert.equal(broken.improvedAnswer, 'Safe fallback draft');
});
