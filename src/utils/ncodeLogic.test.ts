import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCombinedPreviewHtml,
  createProjectFromTemplate,
  formatFocusClock,
  getNextPendingStep,
  isFocusTimeExpired,
  NCODE_TEMPLATES,
  normalizeProjectFilePath,
} from './ncodeLogic.ts';
import type { FocusSession } from '../types.ts';

test('NCODE_TEMPLATES create runnable projects with safe file paths', () => {
  assert.ok(NCODE_TEMPLATES.length >= 4);
  const proj = createProjectFromTemplate('canvas-arcade', 'My Arcade');
  assert.equal(proj.name, 'My Arcade');
  assert.ok(proj.files.some((f) => f.path === 'index.html'));
  assert.equal(normalizeProjectFilePath('..\\../src\\app.js'), '/src/app.js'.replace(/^\/+/, ''));
});

test('buildCombinedPreviewHtml inlines CSS/JS and injects console bridge', () => {
  const proj = createProjectFromTemplate('focus-timer');
  const html = buildCombinedPreviewHtml(proj.files);
  assert.ok(html.includes('ncode-runner'));
  assert.ok(html.includes('<style>'));
  assert.ok(html.includes('<script>'));
  assert.ok(!html.includes('<link rel="stylesheet" href="styles.css"'));
  assert.ok(!html.includes('<script src="app.js"></script>'));
});

test('formatFocusClock and focus session helpers handle multi-hour timers', () => {
  assert.equal(formatFocusClock(65_000), '01:05');
  assert.equal(formatFocusClock(3_661_000), '1:01:01');

  const session: FocusSession = {
    id: 'f1',
    goal: 'Build app',
    durationMinutes: 60,
    status: 'running',
    startedAt: 1_000,
    elapsedMs: 59 * 60_000,
    autoApplyEdits: true,
    iterations: 2,
    steps: [
      { id: 's1', title: 'Done step', status: 'done' },
      { id: 's2', title: 'Next step', status: 'pending' },
    ],
  };

  assert.equal(getNextPendingStep(session)?.id, 's2');
  assert.equal(isFocusTimeExpired(session, 30_000), false);
  assert.equal(isFocusTimeExpired(session, 62_000), true);

  const unlimited: FocusSession = { ...session, durationMinutes: 0 };
  assert.equal(isFocusTimeExpired(unlimited, 999_999_999), false);
});
