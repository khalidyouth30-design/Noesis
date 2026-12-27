import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSelfAwarenessCommand } from './selfAwareness.ts';

test('parseSelfAwarenessCommand handles external app launches safely', () => {
  const yt = parseSelfAwarenessCommand('open YouTube');
  assert.equal(yt?.type, 'open_url');
  assert.equal(yt?.url, 'https://www.youtube.com');
  assert.equal(yt?.requiresPermission, 'externalApps');

  const searchYt = parseSelfAwarenessCommand('search YouTube for lofi beats');
  assert.equal(searchYt?.type, 'open_url');
  assert.ok(searchYt?.url?.includes('youtube.com/results?search_query=lofi%20beats'));

  const site = parseSelfAwarenessCommand('open example.org');
  assert.equal(site?.type, 'open_url');
  assert.equal(site?.url, 'https://example.org');
});

test('parseSelfAwarenessCommand handles notify, vibrate, device status, theme, and workspaces', () => {
  const notif = parseSelfAwarenessCommand('notify me to drink water');
  assert.equal(notif?.type, 'notify');
  assert.equal(notif?.message, 'drink water');
  assert.equal(notif?.requiresPermission, 'notifications');

  assert.equal(parseSelfAwarenessCommand('vibrate')?.type, 'vibrate');
  assert.equal(parseSelfAwarenessCommand('device status')?.type, 'device_status');
  assert.equal(parseSelfAwarenessCommand('switch to dark mode')?.target, 'dark');
  assert.equal(parseSelfAwarenessCommand('switch to light mode')?.target, 'light');
  assert.equal(parseSelfAwarenessCommand('open ncode')?.target, 'ncode');
  assert.equal(parseSelfAwarenessCommand('open studio')?.target, 'studio');
  assert.equal(parseSelfAwarenessCommand('open vault')?.target, 'vault');
  assert.equal(parseSelfAwarenessCommand('Explain photosynthesis'), null);
});
