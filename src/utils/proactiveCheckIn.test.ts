import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROACTIVE_IDLE_DELAY_MS,
  buildProactiveCheckIn,
  shouldTriggerCheckIn,
  splitIntoTypingChunks,
} from './proactiveCheckIn.ts';

test('shouldTriggerCheckIn respects enabled state, idle delay, role, and single-fire guard', () => {
  const base = {
    enabled: true,
    workspaceView: 'chat',
    isGenerating: false,
    hasActiveChat: true,
    lastMessageId: 'msg_1',
    lastMessageRole: 'assistant' as const,
    lastMessageAt: 1000,
    lastIsAutomatedCheckIn: false,
    sentForMessageId: null,
    now: 1000 + PROACTIVE_IDLE_DELAY_MS,
  };

  assert.equal(shouldTriggerCheckIn(base), true);
  assert.equal(shouldTriggerCheckIn({ ...base, enabled: false }), false);
  assert.equal(shouldTriggerCheckIn({ ...base, workspaceView: 'ncode' }), false);
  assert.equal(shouldTriggerCheckIn({ ...base, isGenerating: true }), false);
  assert.equal(shouldTriggerCheckIn({ ...base, lastMessageRole: 'user' }), false);
  assert.equal(shouldTriggerCheckIn({ ...base, lastIsAutomatedCheckIn: true }), false);
  assert.equal(shouldTriggerCheckIn({ ...base, sentForMessageId: 'msg_1' }), false);
  assert.equal(shouldTriggerCheckIn({ ...base, now: 1000 + PROACTIVE_IDLE_DELAY_MS - 1 }), false);
});

test('buildProactiveCheckIn references chat topic or L-TEM episode without claiming humanity or sentience', () => {
  const topicMsg = buildProactiveCheckIn({
    lastUserMessage: 'Help me build a pomodoro timer with sound',
    displayName: 'Khalid',
    seed: 0,
  });
  assert.ok(topicMsg.includes('Khalid'));
  assert.ok(topicMsg.includes('pomodoro timer'));
  assert.equal(/i am alive|i am human|i feel lonely|conscious person/i.test(topicMsg), false);

  const epMsg = buildProactiveCheckIn({
    topEpisodeTitle: 'Noesis Workbench v3',
    topEpisodeKind: 'project',
    seed: 1,
  });
  assert.ok(epMsg.includes('Noesis Workbench v3'));

  const chunks = splitIntoTypingChunks(topicMsg);
  assert.equal(chunks.join(''), topicMsg);
  assert.ok(chunks.length >= 4);
});
