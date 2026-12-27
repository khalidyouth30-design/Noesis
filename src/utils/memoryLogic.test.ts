import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectMemoryCandidatesFromPrompt,
  formatMemoriesForPrompt,
  isDuplicateMemory,
  normalizeMemoryCategory,
  sanitizeMemoryContent,
  selectRelevantMemories,
} from './memoryLogic.ts';
import type { MemoryItem } from '../types.ts';

test('normalizeMemoryCategory and sanitizeMemoryContent enforce clean values', () => {
  assert.equal(normalizeMemoryCategory('project'), 'project');
  assert.equal(normalizeMemoryCategory('unknown'), 'fact');
  assert.equal(sanitizeMemoryContent('  Hello   world  '), 'Hello world');
  assert.equal(sanitizeMemoryContent('x'.repeat(600)).length, 500);
});

test('isDuplicateMemory catches punctuation and case differences', () => {
  const existing: MemoryItem[] = [
    {
      id: 'm1',
      ownerId: 'u1',
      content: 'Prefers TypeScript and React!',
      category: 'preference',
      createdAt: 1000,
      updatedAt: 1000,
    },
  ];
  assert.equal(isDuplicateMemory(existing, 'prefers typescript and react'), true);
  assert.equal(isDuplicateMemory(existing, 'Lives in Seattle'), false);
  assert.equal(isDuplicateMemory(existing, '   '), true);
});

test('selectRelevantMemories prioritizes pinned items and keyword overlap', () => {
  const memories: MemoryItem[] = [
    {
      id: 'm1',
      ownerId: 'u1',
      content: 'Enjoys hiking on weekends',
      category: 'fact',
      createdAt: 1,
      updatedAt: Date.now() - 10 * 86400_000,
    },
    {
      id: 'm2',
      ownerId: 'u1',
      content: 'Building a TypeScript focus timer app in NCODE',
      category: 'project',
      createdAt: 2,
      updatedAt: Date.now(),
    },
    {
      id: 'm3',
      ownerId: 'u1',
      content: 'Call me Khalid',
      category: 'preference',
      pinned: true,
      createdAt: 3,
      updatedAt: 3,
    },
  ];
  const top = selectRelevantMemories(memories, 'Help improve my TypeScript timer', 2);
  assert.equal(top.length, 2);
  assert.equal(top[0].id, 'm3');
  assert.equal(top[1].id, 'm2');
  assert.ok(formatMemoriesForPrompt(top).includes('[preference] Call me Khalid'));
});

test('detectMemoryCandidatesFromPrompt captures clear facts and skips questions', () => {
  const c1 = detectMemoryCandidatesFromPrompt('Remember that I prefer warm concise explanations.');
  assert.ok(c1.length >= 1);
  assert.ok(c1.some((c) => c.content.includes('warm concise explanations')));

  const c2 = detectMemoryCandidatesFromPrompt('I am building a music visualizer game.');
  assert.equal(c2.length, 1);
  assert.equal(c2[0].category, 'project');

  const q = detectMemoryCandidatesFromPrompt('Do you remember what I said yesterday?');
  assert.equal(q.length, 0);
});
