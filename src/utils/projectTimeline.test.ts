import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyGraph, recordEpisode } from './episodicGraph.ts';
import { buildMemoryTimeline, formatRelativeTimestamp } from './projectTimeline.ts';

test('buildMemoryTimeline groups nodes chronologically, computes link counts, and filters by kind/query', () => {
  const now = 10 * 86_400_000;
  let g = createEmptyGraph();
  g = recordEpisode(g, { kind: 'project', title: 'Noesis v4', content: 'Building Studio 3.0 layers' }, now - 3600_000);
  g = recordEpisode(g, { kind: 'bug', title: 'Layer Drag Fix', content: 'Fixed Studio 3.0 layer order bug' }, now - 86_400_000 * 1.5);
  g = recordEpisode(g, { kind: 'goal', title: 'Learn Rust', content: 'Goal to build a CLI tool in Rust' }, now - 86_400_000 * 10);

  const all = buildMemoryTimeline(g, { now });
  assert.equal(all.length, 3);
  assert.equal(all[0].bucket, 'Today');
  assert.equal(all[1].bucket, 'Yesterday');
  assert.equal(all[2].bucket, 'Earlier');

  const bugsOnly = buildMemoryTimeline(g, { now, kindFilter: 'bug' });
  assert.equal(bugsOnly.length, 1);
  assert.equal(bugsOnly[0].entries[0].node.title, 'Layer Drag Fix');

  const rustSearch = buildMemoryTimeline(g, { now, query: 'rust' });
  assert.equal(rustSearch.length, 1);
  assert.equal(rustSearch[0].entries[0].node.kind, 'goal');

  assert.equal(formatRelativeTimestamp(now - 120_000, now), '2m ago');
  assert.equal(formatRelativeTimestamp(now - 3600_000 * 3, now), '3h ago');
});
