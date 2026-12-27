import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMessagePreview,
  computeSimpleDiff,
  deriveChatTitle,
  detectLanguageFromFilename,
  exportChatToMarkdown,
  extractDomain,
  extractFirstCodeBlock,
  extractRunnableHtmlFromMarkdown,
  filterChats,
  formatDuration,
  formatFileSize,
  groupChatsByRecency,
  isCreatorEmail,
  isCreatorOnlyMode,
  isSafeUrl,
  isValidFirestoreId,
  normalizeBrainMode,
  sanitizeSettings,
  sanitizeSvgMarkup,
  splitThinkingSteps,
} from './chatLogic';
import { parseInlineMarkdown, parseMarkdownBlocks } from './markdown';
import { CREATOR_EMAIL, DEFAULT_SETTINGS, type ChatMessage, type ChatThread } from '../types';

test('isValidFirestoreId accepts safe IDs and rejects poisoned IDs', () => {
  assert.equal(isValidFirestoreId('chat_1234abcd-ef'), true);
  assert.equal(isValidFirestoreId(''), false);
  assert.equal(isValidFirestoreId('bad id with spaces'), false);
  assert.equal(isValidFirestoreId('a/b'), false);
  assert.equal(isValidFirestoreId('x'.repeat(129)), false);
});

test('deriveChatTitle cleans whitespace and falls back to attachment name', () => {
  assert.equal(deriveChatTitle('  Explain quantum entanglement simply  '), 'Explain quantum entanglement simply');
  assert.equal(deriveChatTitle('', ['architecture.pdf']), 'Analysis: architecture.pdf');
  assert.equal(deriveChatTitle(''), 'New chat');
  const longPrompt = 'Compare distributed consensus algorithms including Raft, Paxos, and Zab for high-availability systems';
  const title = deriveChatTitle(longPrompt);
  assert.ok(title.length <= 53);
  assert.ok(title.endsWith('…'));
});

test('buildMessagePreview strips code fences and markdown marks', () => {
  const preview = buildMessagePreview('Here is code:\n```ts\nconst x = 1;\n```\n**Done**');
  assert.equal(preview, 'Here is code: [code] Done');
});

test('groupChatsByRecency separates pinned, today, yesterday, and earlier', () => {
  const now = new Date('2026-12-18T14:00:00Z').getTime();
  const chats: ChatThread[] = [
    {
      id: 'c1',
      ownerId: 'u1',
      title: 'Pinned chat',
      mode: 'high',
      pinned: true,
      messageCount: 2,
      lastMessagePreview: 'pin',
      createdAt: now - 5 * 86400000,
      updatedAt: now - 5 * 86400000,
    },
    {
      id: 'c2',
      ownerId: 'u1',
      title: 'Today chat',
      mode: 'mid',
      pinned: false,
      messageCount: 1,
      lastMessagePreview: 'hi',
      createdAt: now - 3600000,
      updatedAt: now - 3600000,
    },
    {
      id: 'c3',
      ownerId: 'u1',
      title: 'Yesterday chat',
      mode: 'low',
      pinned: false,
      messageCount: 1,
      lastMessagePreview: 'hey',
      createdAt: now - 26 * 3600000,
      updatedAt: now - 26 * 3600000,
    },
    {
      id: 'c4',
      ownerId: 'u1',
      title: 'Older chat',
      mode: 'mid',
      pinned: false,
      messageCount: 1,
      lastMessagePreview: 'old',
      createdAt: now - 10 * 86400000,
      updatedAt: now - 10 * 86400000,
    },
  ];
  const grouped = groupChatsByRecency(chats, now);
  assert.equal(grouped.pinned.length, 1);
  assert.equal(grouped.today.length, 1);
  assert.equal(grouped.yesterday.length, 1);
  assert.equal(grouped.earlier.length, 1);
  assert.equal(filterChats(chats, 'yesterday')[0]?.id, 'c3');
});

test('isSafeUrl blocks javascript and non-http protocols', () => {
  assert.equal(isSafeUrl('https://example.com/docs'), true);
  assert.equal(isSafeUrl('http://localhost:3000'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>'), false);
  assert.equal(extractDomain('https://www.nature.com/articles/123'), 'nature.com');
});

test('format helpers format durations, file sizes, and thought steps', () => {
  assert.equal(formatDuration(450), '450ms');
  assert.equal(formatDuration(2340), '2.3s');
  assert.equal(formatDuration(14800), '15s');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.deepEqual(splitThinkingSteps('Step 1\n\nStep 2\n\n'), ['Step 1', 'Step 2']);
});

test('sanitizeSettings enforces lengths and enum fallbacks', () => {
  const sanitized = sanitizeSettings({
    ...DEFAULT_SETTINGS,
    displayName: ' '.repeat(3) + 'A'.repeat(120),
    aboutUser: 'b'.repeat(2000),
    responseInstructions: 'c'.repeat(2000),
    theme: 'invalid' as 'light',
    defaultMode: 'turbo' as 'mid',
    tone: 'wild' as 'balanced',
  });
  assert.equal(sanitized.displayName.length, 80);
  assert.equal(sanitized.aboutUser.length, 1500);
  assert.equal(sanitized.responseInstructions.length, 1500);
  assert.equal(sanitized.theme, 'light');
  assert.equal(sanitized.defaultMode, 'mid');
  assert.equal(sanitized.tone, 'balanced');
});

test('exportChatToMarkdown includes thinking trace and safe citations', () => {
  const chat: ChatThread = {
    id: 'c1',
    ownerId: 'u1',
    title: 'Test Thread',
    mode: 'high',
    pinned: false,
    messageCount: 2,
    lastMessagePreview: 'Answer',
    createdAt: 1700000000000,
    updatedAt: 1700000001000,
  };
  const messages: ChatMessage[] = [
    { id: 'm1', chatId: 'c1', ownerId: 'u1', role: 'user', content: 'Hello', mode: 'high', createdAt: 1700000000000 },
    {
      id: 'm2',
      chatId: 'c1',
      ownerId: 'u1',
      role: 'assistant',
      content: 'World',
      thinking: 'Consider greeting.',
      thinkingDurationMs: 1200,
      mode: 'high',
      sources: [
        { title: 'Good', url: 'https://example.com' },
        { title: 'Bad', url: 'javascript:evil()' },
      ],
      createdAt: 1700000001000,
    },
  ];
  const md = exportChatToMarkdown(chat, messages);
  assert.ok(md.includes('# Test Thread'));
  assert.ok(md.includes('Consider greeting.'));
  assert.ok(md.includes('[Good](https://example.com)'));
  assert.ok(!md.includes('javascript:evil()'));
});

test('parseMarkdownBlocks parses headings, code blocks, lists, and tables', () => {
  const md = [
    '# Title',
    '',
    'Paragraph with **bold** and `code`.',
    '',
    '- One',
    '- Two',
    '',
    '| A | B |',
    '| --- | --- |',
    '| 1 | 2 |',
    '',
    '```ts',
    'const n = 42;',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(md);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'list');
  assert.equal(blocks[3].type, 'table');
  assert.equal(blocks[4].type, 'code');

  const inline = parseInlineMarkdown('Use **Noesis** with `logic` and [docs](https://example.com)');
  assert.equal(inline[1].type, 'bold');
  assert.equal(inline[3].type, 'code');
  assert.equal(inline[5].type, 'link');
});

test('sanitizeSettings preserves Noesis 2 Astra mode key and validates v2.0 fields', () => {
  const valid = sanitizeSettings({
    ...DEFAULT_SETTINGS,
    defaultMode: 'noisis08',
    fontSize: 'large',
    autoTitleChats: false,
    neuralVoiceEnabled: true,
    ttsVoice: 'Fenrir',
    directness: 'minimal_guardrails',
    responseLength: 'brief',
    warmth: 'warm',
    thinkingPolicy: 'free',
    creativityLevel: 'inventive',
    autoSaveMemories: true,
    memoryContextLimit: 20,
    autoRunProjects: true,
    compactCodeFont: true,
  });
  assert.equal(valid.defaultMode, 'noisis08');
  assert.equal(valid.fontSize, 'large');
  assert.equal(valid.autoTitleChats, false);
  assert.equal(valid.neuralVoiceEnabled, true);
  assert.equal(valid.ttsVoice, 'Fenrir');
  assert.equal(valid.directness, 'minimal_guardrails');
  assert.equal(valid.responseLength, 'brief');
  assert.equal(valid.warmth, 'warm');
  assert.equal(valid.thinkingPolicy, 'free');
  assert.equal(valid.creativityLevel, 'inventive');
  assert.equal(valid.memoryContextLimit, 20);
  assert.equal(valid.compactCodeFont, true);

  const fallback = sanitizeSettings({
    ...DEFAULT_SETTINGS,
    fontSize: 'huge' as 'comfortable',
    ttsVoice: 'Robot' as 'Kore',
    directness: 'unknown' as 'direct',
    responseLength: 'infinite' as 'balanced',
    warmth: 'boiling' as 'warm',
    thinkingPolicy: 'chaos' as 'free',
    memoryContextLimit: 999,
  });
  assert.equal(fallback.fontSize, 'comfortable');
  assert.equal(fallback.ttsVoice, 'Kore');
  assert.equal(fallback.directness, 'direct');
  assert.equal(fallback.responseLength, 'balanced');
  assert.equal(fallback.warmth, 'warm');
  assert.equal(fallback.thinkingPolicy, 'free');
  assert.equal(fallback.memoryContextLimit, 30);
});

test('detectLanguageFromFilename maps extensions and falls back to text', () => {
  assert.equal(detectLanguageFromFilename('app.tsx'), 'tsx');
  assert.equal(detectLanguageFromFilename('script.PY'), 'python');
  assert.equal(detectLanguageFromFilename('README.md'), 'markdown');
  assert.equal(detectLanguageFromFilename('notes.unknown'), 'text');
});

test('computeSimpleDiff calculates exact added/removed lines', () => {
  const before = ['const a = 1;', 'const b = 2;', 'export { a, b };'].join('\n');
  const after = ['const a = 1;', 'const b = 3;', 'const c = 4;', 'export { a, b, c };'].join('\n');
  const diff = computeSimpleDiff(before, after);
  assert.equal(diff.removed, 2);
  assert.equal(diff.added, 3);
  assert.ok(diff.lines.some((l) => l.type === 'same' && l.text === 'const a = 1;'));
});

test('extractFirstCodeBlock returns inner code without trailing newline', () => {
  const md = 'Updated file:\n```ts\nconst x = 1;\nconst y = 2;\n```\n\n**Changes**\n- Added y';
  assert.equal(extractFirstCodeBlock(md), 'const x = 1;\nconst y = 2;');
  assert.equal(extractFirstCodeBlock('No code fence here'), null);
});

test('extractRunnableHtmlFromMarkdown detects self-contained HTML apps and companion CSS/JS', () => {
  const md = 'Try this:\n```html\n<!DOCTYPE html><html><body><h1>Hi</h1></body></html>\n```\n```css\nbody{color:red}\n```\n```js\nconsole.log(1)\n```';
  const bundle = extractRunnableHtmlFromMarkdown(md);
  assert.ok(bundle && bundle.html.includes('<h1>Hi</h1>'));
  assert.equal(bundle?.css, 'body{color:red}');
  assert.equal(bundle?.js, 'console.log(1)');
  assert.equal(extractRunnableHtmlFromMarkdown('```ts\nconst a = 1;\n```'), null);
});

test('v2.0 creator checks and mode normalization handle legacy and 2 Astra aliases', () => {
  assert.equal(isCreatorEmail(CREATOR_EMAIL), true);
  assert.equal(isCreatorEmail(` ${CREATOR_EMAIL.toUpperCase()} `), true);
  assert.equal(isCreatorEmail('someone@example.com'), false);
  assert.equal(isCreatorEmail(null), false);

  assert.equal(isCreatorOnlyMode('xhigh'), true);
  assert.equal(isCreatorOnlyMode('ultra'), true);
  assert.equal(isCreatorOnlyMode('high'), false);

  assert.equal(normalizeBrainMode('quick'), 'low');
  assert.equal(normalizeBrainMode('balanced'), 'mid');
  assert.equal(normalizeBrainMode('deep'), 'high');
  assert.equal(normalizeBrainMode('ultra', true), 'ultra');
  assert.equal(normalizeBrainMode('ultra', false), 'high');
  assert.equal(normalizeBrainMode('xhigh', false), 'high');
  assert.equal(normalizeBrainMode('noisis08', false), 'noisis08');
  assert.equal(normalizeBrainMode('2 Astra', false), 'noisis08');
  assert.equal(normalizeBrainMode('Noesis 2 Astra', false), 'noisis08');
  assert.equal(normalizeBrainMode('nosis 2 astra', false), 'noisis08');
  assert.equal(normalizeBrainMode('2.0', false), 'noisis08');
  assert.equal(normalizeBrainMode('2.6 Luna XP', false), 'noisis08');
  assert.equal(normalizeBrainMode('3 XP', false), 'noisis08');
  assert.equal(normalizeBrainMode('3.0 XP', false), 'noisis08');
  assert.equal(normalizeBrainMode('v3 xp', false), 'noisis08');
  assert.equal(normalizeBrainMode('Noesis 3 XP', false), 'noisis08');
  assert.equal(normalizeBrainMode('2.3 Moon', false), 'noesis36');
  assert.equal(normalizeBrainMode('moon23', false), 'noesis36');
  assert.equal(normalizeBrainMode('3.6', false), 'noesis36');
  assert.equal(normalizeBrainMode('Noesis 3.6', false), 'noesis36');
  assert.equal(normalizeBrainMode('noesis36', false), 'noesis36');
  assert.equal(normalizeBrainMode('pro', false), 'pro');
  assert.equal(normalizeBrainMode('5-signal', false), 'pro');
  assert.equal(normalizeBrainMode('unknown', false), 'mid');

  const v26 = sanitizeSettings({
    ...DEFAULT_SETTINGS,
    useVaultInChat: true,
    selfAwarenessEnabled: true,
    developerModeEnabled: true,
    accountMode: 'offline',
    activeOfflineAccountId: 'offline_123',
    notificationsEnabled: true,
    reduceMotion: true,
  });
  assert.equal(v26.useVaultInChat, true);
  assert.equal(v26.selfAwarenessEnabled, true);
  assert.equal(v26.developerModeEnabled, true);
  assert.equal(v26.accountMode, 'offline');
  assert.equal(v26.activeOfflineAccountId, 'offline_123');
  assert.equal(v26.notificationsEnabled, true);
  assert.equal(v26.reduceMotion, true);
});

test('sanitizeSvgMarkup strips dangerous tags, handlers, and external links', () => {
  const dirty =
    'Here:\n<svg viewBox="0 0 100 100" onload="alert(1)"><script>evil()</script><foreignObject><div>x</div></foreignObject><a href="https://evil.test"><circle cx="50" cy="50" r="20" onclick="boom()" fill="#0f5c5c"/></a><rect href="#grad" width="10" height="10"/></svg>';
  const clean = sanitizeSvgMarkup(dirty);
  assert.ok(clean.startsWith('<svg '));
  assert.ok(clean.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('<foreignObject'));
  assert.ok(!clean.includes('onload='));
  assert.ok(!clean.includes('onclick='));
  assert.ok(!clean.includes('https://evil.test'));
  assert.ok(clean.includes('href="#grad"'));
  assert.equal(sanitizeSvgMarkup('not an svg'), '');
});
