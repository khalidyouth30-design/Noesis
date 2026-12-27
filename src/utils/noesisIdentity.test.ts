import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNoesisSelfKnowledge } from './noesisIdentity.ts';

test('buildNoesisSelfKnowledge describes v4.0 Nova (3.5 XP) identity and all new modules accurately', () => {
  const prompt = buildNoesisSelfKnowledge({
    appVersion: '4.0',
    activeMode: 'noisis08',
    acmEnabled: true,
    workspace: 'chat',
  });

  assert.ok(prompt.includes('Noesis v4.0 Nova'));
  assert.ok(prompt.includes('3.5 XP'));
  assert.ok(prompt.includes('Khalid'));
  assert.ok(prompt.includes('Live Voice Conversation Mode'));
  assert.ok(prompt.includes('Side-by-Side Chat Compare View'));
  assert.ok(prompt.includes('L-TEM'));
  assert.ok(prompt.includes('Timeline'));
  assert.ok(prompt.includes('CRTS'));
  assert.ok(prompt.includes('ACM): ACTIVE'));
  assert.ok(prompt.includes('512 MB Vault'));
  assert.ok(prompt.includes('Image 1.1 Pro'));
  assert.ok(prompt.includes('NCODE 2.0 Nova'));
  assert.ok(prompt.includes('Studio 3.0'));
  assert.ok(prompt.includes('Offline-First PWA'));
  assert.ok(prompt.includes('HONESTY RULE'));
  assert.ok(prompt.includes('AI software'));
  assert.ok(prompt.includes('noisis08'));
});

test('buildNoesisSelfKnowledge reflects ACM toggled off and NCODE 2.0 Nova workspace context', () => {
  const prompt = buildNoesisSelfKnowledge({
    appVersion: '4.0',
    acmEnabled: false,
    workspace: 'ncode',
  });

  assert.ok(prompt.includes('currently toggled off'));
  assert.ok(prompt.includes('Active workspace: **NCODE 2.0 Nova**'));
});
