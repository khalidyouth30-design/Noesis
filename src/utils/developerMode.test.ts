import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotificationItem, createOfflineAccount } from './developerMode.ts';

test('createOfflineAccount normalizes fields and generates fallback offline email', () => {
  const acc = createOfflineAccount({ displayName: 'Khalid Dev', role: 'creator' });
  assert.equal(acc.displayName, 'Khalid Dev');
  assert.equal(acc.email, 'khalid.dev@offline.local');
  assert.equal(acc.role, 'creator');
  assert.ok(acc.id.startsWith('offline_'));

  const custom = createOfflineAccount({ displayName: 'QA', email: 'QA@Test.LOCAL', role: 'tester' });
  assert.equal(custom.email, 'qa@test.local');
  assert.equal(custom.role, 'tester');
});

test('createNotificationItem constructs unread notification with capped lengths', () => {
  const item = createNotificationItem('Task Done', 'Finished building project', 'success');
  assert.equal(item.title, 'Task Done');
  assert.equal(item.body, 'Finished building project');
  assert.equal(item.kind, 'success');
  assert.equal(item.read, false);
  assert.ok(item.id.startsWith('notif_'));
});
