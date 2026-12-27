import test from 'node:test';
import assert from 'node:assert/strict';
import { clampMicLevel, cleanTextForSpeech, getVoiceStatusLabel } from './voiceLogic.ts';

test('voiceLogic cleans markdown/code for natural TTS and clamps microphone levels safely', () => {
  assert.equal(getVoiceStatusLabel('listening'), 'Listening…');
  assert.equal(clampMicLevel(1.8), 1);
  assert.equal(clampMicLevel(-0.4), 0);
  assert.equal(clampMicLevel(Number.NaN), 0);

  const spoken = cleanTextForSpeech(
    '## Summary\nUse **TypeScript** and check [docs](https://example.com).\n```ts\nconst x = 1;\n```'
  );
  assert.ok(spoken.includes('Summary'));
  assert.ok(spoken.includes('TypeScript'));
  assert.ok(spoken.includes('docs'));
  assert.ok(spoken.includes('code block on screen'));
  assert.equal(spoken.includes('```'), false);
  assert.equal(spoken.includes('https://example.com'), false);
});
