import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWinnerMessage,
  createCompareSession,
  updateCompareColumn,
} from './compareChat.ts';

test('compareChat tracks dual independent streams and promotes the chosen winner', () => {
  let session = createCompareSession('Compare recursion vs iteration', 'noisis08', 'pro');
  assert.equal(session.left.status, 'streaming');
  assert.equal(session.right.status, 'streaming');

  session = updateCompareColumn(session, 'left', (c) => ({
    ...c,
    modelName: '3.5 XP',
    content: 'Recursion uses the call stack.',
    status: 'done',
  }));
  session = updateCompareColumn(session, 'right', (c) => ({
    ...c,
    modelName: 'Noesis Pro · 5-Signal',
    content: 'Iteration avoids stack overflow on deep inputs.',
    thinking: 'Check stack depth bounds.',
    status: 'done',
  }));

  const winner = buildWinnerMessage(session, 'right', 'chat_1', 'user_1', '3.5 XP', 12345);
  assert.ok(winner);
  assert.equal(winner.mode, 'pro');
  assert.equal(winner.modelName, 'Noesis Pro · 5-Signal');
  assert.equal(winner.content, 'Iteration avoids stack overflow on deep inputs.');
  assert.equal(winner.thinking, 'Check stack depth bounds.');
});
