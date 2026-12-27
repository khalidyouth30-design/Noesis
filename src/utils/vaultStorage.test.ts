import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VAULT_MAX_BYTES,
  computeVaultUsage,
  formatVaultSize,
  formatVaultFilesForPrompt,
  selectRelevantVaultItems,
  type VaultItem,
} from './vaultStorage.ts';

test('formatVaultSize formats bytes, KB, MB, and GB accurately', () => {
  assert.equal(formatVaultSize(0), '0 B');
  assert.equal(formatVaultSize(512), '512 B');
  assert.equal(formatVaultSize(2048), '2.0 KB');
  assert.equal(formatVaultSize(5 * 1024 * 1024), '5.00 MB');
  assert.equal(formatVaultSize(VAULT_MAX_BYTES), '512.00 MB');
});

test('computeVaultUsage aggregates photo, file, and memory sizes against 512 MB limit', () => {
  const items: VaultItem[] = [
    {
      id: '1',
      ownerId: 'u',
      kind: 'photo',
      name: 'dog.png',
      mimeType: 'image/png',
      sizeBytes: 2 * 1024 * 1024,
      dataUrl: 'data:image/png;base64,AAAA',
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: '2',
      ownerId: 'u',
      kind: 'file',
      name: 'notes.md',
      mimeType: 'text/markdown',
      sizeBytes: 1024 * 1024,
      textContent: 'Project roadmap details',
      createdAt: 2,
      updatedAt: 2,
    },
  ];
  const usage = computeVaultUsage(items);
  assert.equal(usage.photoCount, 1);
  assert.equal(usage.fileCount, 1);
  assert.equal(usage.usedBytes, 3 * 1024 * 1024);
  assert.ok(usage.percent > 0 && usage.percent < 1);
});

test('selectRelevantVaultItems prioritizes pinned and matching items for chat injection', () => {
  const items: VaultItem[] = [
    {
      id: 'p1',
      ownerId: 'u',
      kind: 'photo',
      name: 'kitchen-remodel.png',
      mimeType: 'image/png',
      sizeBytes: 1000,
      dataUrl: 'data:image/png;base64,BBBB',
      pinned: true,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'f1',
      ownerId: 'u',
      kind: 'file',
      name: 'budget.csv',
      mimeType: 'text/csv',
      sizeBytes: 500,
      textContent: 'item,cost\nsofa,800',
      createdAt: 2,
      updatedAt: 2,
    },
  ];
  const selected = selectRelevantVaultItems(items, 'Analyze my budget file please');
  assert.equal(selected.photos.length, 1); // pinned photo included
  assert.equal(selected.files.length, 1);
  assert.equal(selected.files[0].id, 'f1');

  const formatted = formatVaultFilesForPrompt(selected.files);
  assert.ok(formatted.includes('budget.csv'));
  assert.ok(formatted.includes('sofa,800'));
});
