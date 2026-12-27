import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGraphStats,
  cosineSimilarity,
  createEmptyGraph,
  deleteEpisodeNode,
  detectEpisodesFromTurn,
  embedText,
  formatEpisodicContext,
  queryEpisodicGraph,
  recordEpisode,
  sanitizeGraph,
} from './episodicGraph.ts';

test('embedText produces L2-normalized vectors with higher similarity for related concepts', () => {
  const a = embedText('TypeScript React state management bug fix');
  const b = embedText('React TypeScript component state debugging');
  const c = embedText('sourdough bread baking oven temperature');

  assert.equal(a.length, 64);
  const simRelated = cosineSimilarity(a, b);
  const simUnrelated = cosineSimilarity(a, c);
  assert.ok(simRelated > simUnrelated, `Expected ${simRelated} > ${simUnrelated}`);
  assert.ok(simRelated > 0.35);
});

test('recordEpisode creates weighted edges and deduplicates near-identical nodes', () => {
  let g = createEmptyGraph();
  g = recordEpisode(g, {
    kind: 'project',
    title: 'Focus Timer App',
    content: 'Building a Pomodoro focus timer web app with localStorage stats and dark mode',
  });
  g = recordEpisode(g, {
    kind: 'bug',
    title: 'Timer Drift Fix',
    content: 'Fixed Pomodoro focus timer drift by switching to Date.now() delta calculation',
  });
  g = recordEpisode(g, {
    kind: 'style',
    title: 'Clean TypeScript Style',
    content: 'Prefers concise pure helper functions with strict TypeScript types and unit tests',
  });

  assert.equal(g.nodes.length, 3);
  assert.ok(g.edges.length >= 1, 'Related Pomodoro nodes should auto-link');

  // Re-recording the same preference strengthens it instead of duplicating
  const strengthened = recordEpisode(g, {
    kind: 'style',
    title: 'Clean TypeScript Style',
    content: 'Prefers concise pure helper functions with strict TypeScript types and unit tests',
  });
  assert.equal(strengthened.nodes.length, 3);
  const styleNode = strengthened.nodes.find((n) => n.kind === 'style')!;
  assert.ok(styleNode.strength > 1);
});

test('queryEpisodicGraph performs hybrid vector + 1-hop graph retrieval and formats context', () => {
  let g = createEmptyGraph();
  g = recordEpisode(g, {
    kind: 'project',
    title: 'Noesis Workbench',
    content: 'Noesis uses NCODE sandboxed iframe runner and static diagnostics',
  });
  g = recordEpisode(g, {
    kind: 'bug',
    title: 'Regex Replace Corruption',
    content: 'Fixed NCODE iframe script injection regex bug with function replacer',
  });
  g = recordEpisode(g, {
    kind: 'goal',
    title: 'Half Marathon',
    content: 'Goal is to train for a sub-2-hour half marathon this autumn',
  });

  const res = queryEpisodicGraph(g, 'how did we fix the NCODE iframe bug?', 4);
  assert.ok(res.matches.length >= 1);
  assert.equal(res.matches[0].node.kind, 'bug');

  const promptBlock = formatEpisodicContext(res);
  assert.ok(promptBlock.includes('Regex Replace Corruption'));

  const stats = computeGraphStats(g);
  assert.equal(stats.nodeCount, 3);
  assert.ok(stats.edgeCount >= 1);

  const afterDel = deleteEpisodeNode(g, res.matches[0].node.id);
  assert.equal(afterDel.nodes.length, 2);
});

test('detectEpisodesFromTurn and sanitizeGraph handle real chat turns and malformed storage safely', () => {
  const drafts = detectEpisodesFromTurn(
    "I'm building a habit tracker app and remember that I prefer clean dark UI.",
    'Sounds great!'
  );
  assert.ok(drafts.length >= 1);
  assert.equal(sanitizeGraph(null).nodes.length, 0);
  assert.equal(sanitizeGraph({ nodes: [{ id: 'x', content: 'Valid node', kind: 'unknown' }] }).nodes[0].kind, 'concept');
});
