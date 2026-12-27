import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CODE_MODEL_IDS,
  ALL_STUDIO_MODEL_IDS,
  ASTRA_MODEL_NAME,
  CODE_MODELS,
  FAST_BACKEND_MODEL,
  NOESIS_36_MODEL_NAME,
  NCODE_BRAND_NAME,
  PRO_MODEL_NAME,
  STUDIO_BRAND_NAME,
  STUDIO_MODELS,
  SUPER_BACKEND_MODEL,
  buildChatAttemptPlan,
  normalizeCodeModelId,
  normalizeStudioModelId,
  resolveAutoThinking,
  resolveChatModelConfig,
  resolveCodeModelConfig,
  resolveFastThinkingLevel,
  resolveStudioModelConfig,
  shouldRetryChatError,
  trimHistoryForSpeed,
} from './modelRegistry.ts';

test('v4.0 Nova slots expose 3.5 XP, Noesis 3.6, Noesis Pro (5-Signal), and distinct Low/Ultra tiers', () => {
  const astra = resolveChatModelConfig('noisis08');
  assert.equal(astra.displayLabel, '3.5 XP');
  assert.equal(astra.displayLabel, ASTRA_MODEL_NAME);
  assert.equal(astra.model, SUPER_BACKEND_MODEL);
  assert.equal(astra.thinkingLevel, 'high');
  assert.equal(astra.includeThoughtSummaries, true);

  const v36 = resolveChatModelConfig('noesis36');
  assert.equal(v36.displayLabel, 'Noesis 3.6');
  assert.equal(v36.displayLabel, NOESIS_36_MODEL_NAME);
  assert.equal(v36.engineTier, 'v36');
  assert.equal(v36.thinkingLevel, 'high');
  assert.equal(v36.includeThoughtSummaries, true);

  const pro = resolveChatModelConfig('pro');
  assert.ok(pro.displayLabel.includes(PRO_MODEL_NAME));
  assert.equal(pro.engineTier, 'pro');
  assert.equal(pro.thinkingLevel, 'high');
  assert.equal(pro.includeThoughtSummaries, true);

  const low = resolveChatModelConfig('low');
  assert.equal(low.model, FAST_BACKEND_MODEL);
  assert.equal(low.thinkingLevel, 'minimal');
  assert.equal(low.includeThoughtSummaries, false);

  const ultra = resolveChatModelConfig('ultra');
  assert.ok(ultra.displayLabel.includes('3.5 XP'));
  assert.equal(ultra.model, SUPER_BACKEND_MODEL);
  assert.equal(ultra.thinkingLevel, 'high');
  assert.equal(ultra.includeThoughtSummaries, true);

  for (const mode of ['noisis08', 'noesis36', 'low', 'mid', 'high', 'pro', 'xhigh', 'ultra'] as const) {
    const cfg = resolveChatModelConfig(mode);
    assert.ok(cfg.model === FAST_BACKEND_MODEL || cfg.model === SUPER_BACKEND_MODEL);
    assert.ok(!cfg.displayLabel.includes('0.8'));
    assert.ok(!cfg.displayLabel.includes('NOISIS'));
    assert.ok(!cfg.displayLabel.includes('Moon'));
  }
});

test('resolveAutoThinking keeps Low non-thinking and 3.6/Pro/Ultra/XHigh always high', () => {
  for (const policy of ['free', 'balanced', 'focused'] as const) {
    assert.deepEqual(
      resolveAutoThinking('low', 'Prove the Riemann hypothesis step by step', true, policy),
      { thinkingLevel: 'minimal', includeThoughtSummaries: false }
    );
  }

  for (const mode of ['noesis36', 'pro', 'ultra', 'xhigh'] as const) {
    assert.deepEqual(resolveAutoThinking(mode, 'Explain recursion', false, 'free'), {
      thinkingLevel: 'high',
      includeThoughtSummaries: true,
    });
  }

  assert.deepEqual(resolveAutoThinking('noesis36', 'hi', false, 'focused'), {
    thinkingLevel: 'high',
    includeThoughtSummaries: true,
  });

  assert.deepEqual(resolveAutoThinking('noisis08', 'hi', false, 'free'), {
    thinkingLevel: 'low',
    includeThoughtSummaries: false,
  });
  assert.deepEqual(resolveAutoThinking('noisis08', 'Debug this TypeScript concurrency race', false, 'free'), {
    thinkingLevel: 'high',
    includeThoughtSummaries: true,
  });
  assert.equal(resolveFastThinkingLevel('noisis08', 'How do I organize my study schedule?', false, 'free'), 'high');

  assert.deepEqual(resolveAutoThinking('noisis08', 'Debug this TypeScript concurrency race', false, 'focused'), {
    thinkingLevel: 'medium',
    includeThoughtSummaries: false,
  });

  assert.deepEqual(resolveAutoThinking('mid', 'Solve 3x + 7 = 22 and explain', false, 'balanced'), {
    thinkingLevel: 'medium',
    includeThoughtSummaries: true,
  });
});

test('buildChatAttemptPlan preserves thinking depth when stripping web_search and falls back safely', () => {
  const plan = buildChatAttemptPlan({
    model: SUPER_BACKEND_MODEL,
    displayLabel: 'Noesis Pro · 5-Signal',
    requestedTools: [{ type: 'google_search' }, { type: 'url_context' }],
    thinkingLevel: 'high',
    includeThoughtSummaries: true,
  });
  assert.ok(plan.length >= 4);
  assert.equal(plan[0].timeoutMs, 6000);
  assert.equal(plan[0].tools.length, 2);
  assert.equal(plan[1].thinkingLevel, 'high');
  assert.equal(plan[1].timeoutMs, 24000);
  assert.equal(plan[plan.length - 1].model, FAST_BACKEND_MODEL);
  assert.equal(plan[plan.length - 1].thinkingLevel, 'minimal');
  assert.equal(plan[plan.length - 1].tools.length, 0);

  const cooled = buildChatAttemptPlan({
    model: SUPER_BACKEND_MODEL,
    displayLabel: 'Noesis 3 XP High',
    requestedTools: [{ type: 'google_search' }],
    thinkingLevel: 'high',
    includeThoughtSummaries: true,
    skipWebSearch: true,
  });
  assert.equal(cooled[0].tools.length, 0);
  assert.ok(cooled[0].note?.includes('cooldown'));
});

test('shouldRetryChatError retries transient/timeout/empty errors and stops on auth errors', () => {
  assert.equal(shouldRetryChatError(new Error('429 RESOURCE_EXHAUSTED')), true);
  const abortErr = new Error('aborted');
  abortErr.name = 'AbortError';
  assert.equal(shouldRetryChatError(abortErr), true);
  assert.equal(shouldRetryChatError(new Error('Empty response from model')), true);
  assert.equal(shouldRetryChatError(new Error('503 Service Unavailable')), true);
  assert.equal(shouldRetryChatError(Object.assign(new Error('denied'), { status: 403 })), false);
  assert.equal(shouldRetryChatError(new Error('GEMINI_API_KEY is not configured')), false);
});

test('NCODE 2.0 Nova and Studio 3.0 expose dedicated models including Image 1.1 Pro', () => {
  assert.equal(NCODE_BRAND_NAME, 'NCODE 2.0 Nova');
  assert.equal(STUDIO_BRAND_NAME, 'Studio 3.0');
  assert.deepEqual(ALL_CODE_MODEL_IDS, ['code_max', 'code_fast']);
  assert.deepEqual(ALL_STUDIO_MODEL_IDS, ['image_1_1_pro', 'studio_max', 'studio_fast']);

  assert.equal(CODE_MODELS.code_fast.name, 'NCODE 2.0 Nova Fast');
  assert.equal(CODE_MODELS.code_max.name, 'NCODE 2.0 Nova · 50-Agent Swarm');
  assert.equal(STUDIO_MODELS.image_1_1_pro.name, 'Image 1.1 Pro');
  assert.equal(STUDIO_MODELS.studio_fast.name, 'Studio 3.0 Fast');
  assert.equal(STUDIO_MODELS.studio_max.name, 'Studio 3.0 Max');

  assert.equal(normalizeCodeModelId('code_fast'), 'code_fast');
  assert.equal(normalizeCodeModelId('invalid'), 'code_max');
  assert.equal(resolveCodeModelConfig('code_fast').thinkingLevel, 'medium');
  assert.equal(resolveCodeModelConfig(undefined).thinkingLevel, 'high');

  assert.equal(normalizeStudioModelId('studio_max'), 'studio_max');
  assert.equal(normalizeStudioModelId('studio_fast'), 'studio_fast');
  assert.equal(normalizeStudioModelId('other'), 'image_1_1_pro');
  assert.equal(resolveStudioModelConfig('image_1_1_pro').thinkingLevel, 'high');
  assert.equal(resolveStudioModelConfig('studio_max').thinkingLevel, 'medium');
  assert.equal(resolveStudioModelConfig('studio_fast').thinkingLevel, 'low');
  assert.equal(resolveStudioModelConfig(null).id, 'image_1_1_pro');
});

test('trimHistoryForSpeed caps length and merges consecutive same-role turns', () => {
  const longHistory = Array.from({ length: 20 }, (_, i) => ({
    role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
    content: `${i}:` + 'a'.repeat(12000),
  }));
  const trimmed = trimHistoryForSpeed(longHistory, 10, 8000);
  assert.equal(trimmed.length, 10);
  assert.ok(trimmed[0].content.startsWith('10:'));
  assert.equal(trimmed[0].content.length, 8000);

  const duped = trimHistoryForSpeed([
    { role: 'user' as const, content: 'First' },
    { role: 'user' as const, content: 'Second' },
    { role: 'assistant' as const, content: 'Reply' },
  ]);
  assert.equal(duped.length, 2);
  assert.equal(duped[0].content, 'First\n\nSecond');
  assert.deepEqual(trimHistoryForSpeed([], 10, 8000), []);
});
