export type EpisodeKind =
  | 'project'
  | 'bug'
  | 'style'
  | 'goal'
  | 'preference'
  | 'architecture'
  | 'concept';

export type EpisodeEdgeRelation =
  | 'relates_to'
  | 'solves'
  | 'uses'
  | 'prefers'
  | 'builds_on';

export interface EpisodicNode {
  id: string;
  kind: EpisodeKind;
  title: string;
  content: string;
  tags: string[];
  embedding: number[];
  strength: number;
  accessCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface EpisodicEdge {
  from: string;
  to: string;
  relation: EpisodeEdgeRelation;
  weight: number;
}

export interface EpisodicGraph {
  version: 1;
  nodes: EpisodicNode[];
  edges: EpisodicEdge[];
  updatedAt: number;
}

export interface EpisodeDraft {
  kind: EpisodeKind;
  title: string;
  content: string;
  tags?: string[];
  source?: string;
}

export interface EpisodicQueryMatch {
  node: EpisodicNode;
  score: number;
  cosine: number;
  viaNeighbor?: string;
}

export interface EpisodicQueryResult {
  matches: EpisodicQueryMatch[];
  edges: EpisodicEdge[];
}

export const LTEM_STORAGE_KEY = 'noesis.ltem.graph.v1';
export const LTEM_EMBED_DIM = 64;
const MAX_NODES = 240;
const MAX_EDGES = 640;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'your', 'you', 'are', 'was',
  'were', 'have', 'has', 'had', 'not', 'but', 'can', 'will', 'all', 'one', 'our',
  'out', 'use', 'used', 'using', 'into', 'like', 'want', 'make', 'more', 'just',
  'about', 'also', 'when', 'what', 'which', 'how', 'why', 'who', 'then', 'than',
  'they', 'them', 'their', 'there', 'here', 'been', 'being', 'some', 'very',
  'only', 'need', 'does', 'did', 'its', 'any', 'could', 'would', 'should',
  'really', 'always', 'never', 'now', 'new', 'good', 'best', 'try', 'keep',
]);

function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic 64-dim L2-normalized dense embedding using hashed word unigrams
 * and character 3-grams. Runs fast offline in both browser and Node with zero API calls.
 */
export function embedText(text: string): number[] {
  const vec = new Array<number>(LTEM_EMBED_DIM).fill(0);
  const cleaned = (text || '').toLowerCase().replace(/[^a-z0-9\s._-]+/g, ' ').trim();
  if (!cleaned) return vec;

  const words = cleaned.split(/\s+/).filter((w) => w.length >= 2);
  for (const word of words) {
    if (STOP_WORDS.has(word)) continue;
    const h = fnv1aHash(`w:${word}`);
    const idx = h % LTEM_EMBED_DIM;
    const sign = (h & 1) === 0 ? 1 : -1;
    vec[idx] += sign * (word.length >= 5 ? 1.6 : 1.15);

    // Character 3-grams capture stems/typos (e.g. "debug"/"debugging", "fix"/"fixed", "auth"/"authentication")
    if (word.length === 3) {
      const th = fnv1aHash(`c:${word}`);
      vec[th % LTEM_EMBED_DIM] += ((th & 1) === 0 ? 1 : -1) * 0.55;
    } else if (word.length >= 4) {
      for (let i = 0; i <= word.length - 3 && i < 10; i += 1) {
        const tri = word.slice(i, i + 3);
        const th = fnv1aHash(`c:${tri}`);
        vec[th % LTEM_EMBED_DIM] += ((th & 1) === 0 ? 1 : -1) * 0.35;
      }
    }
  }

  let normSq = 0;
  for (let i = 0; i < vec.length; i += 1) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq);
  if (norm > 1e-8) {
    for (let i = 0; i < vec.length; i += 1) {
      vec[i] = Number((vec[i] / norm).toFixed(5));
    }
  }
  return vec;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (denom < 1e-8) return 0;
  return dot / denom;
}

export function extractConceptTags(text: string, maxTags = 6): string[] {
  const counts = new Map<string, number>();
  const tokens = (text || '')
    .toLowerCase()
    .split(/[^a-z0-9.+#_-]+/)
    .map((t) => t.replace(/^[-_.]+|[-_.]+$/g, ''))
    .filter((t) => t.length >= 3 && t.length <= 28 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));

  for (const tok of tokens) {
    counts.set(tok, (counts.get(tok) || 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, maxTags)
    .map(([tok]) => tok);
}

export function createEmptyGraph(): EpisodicGraph {
  return { version: 1, nodes: [], edges: [], updatedAt: Date.now() };
}

export function sanitizeGraph(raw: unknown): EpisodicGraph {
  if (!raw || typeof raw !== 'object') return createEmptyGraph();
  const obj = raw as Partial<EpisodicGraph>;
  const validKinds = new Set<EpisodeKind>([
    'project',
    'bug',
    'style',
    'goal',
    'preference',
    'architecture',
    'concept',
  ]);
  const nodes: EpisodicNode[] = Array.isArray(obj.nodes)
    ? obj.nodes
        .filter(
          (n): n is EpisodicNode =>
            Boolean(n && typeof n === 'object' && typeof n.id === 'string' && typeof n.content === 'string')
        )
        .slice(-MAX_NODES)
        .map((n) => ({
          id: n.id.slice(0, 64),
          kind: validKinds.has(n.kind) ? n.kind : 'concept',
          title: typeof n.title === 'string' ? n.title.slice(0, 80) : n.content.slice(0, 60),
          content: n.content.slice(0, 420),
          tags: Array.isArray(n.tags)
            ? n.tags.filter((t): t is string => typeof t === 'string').slice(0, 8)
            : extractConceptTags(n.content),
          embedding:
            Array.isArray(n.embedding) && n.embedding.length === LTEM_EMBED_DIM
              ? n.embedding.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0))
              : embedText(`${n.title || ''} ${n.content}`),
          strength: typeof n.strength === 'number' && Number.isFinite(n.strength) ? Math.max(0.1, Math.min(10, n.strength)) : 1,
          accessCount: typeof n.accessCount === 'number' && Number.isFinite(n.accessCount) ? Math.max(0, Math.floor(n.accessCount)) : 0,
          createdAt: typeof n.createdAt === 'number' ? n.createdAt : Date.now(),
          updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : Date.now(),
        }))
    : [];

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges: EpisodicEdge[] = Array.isArray(obj.edges)
    ? obj.edges
        .filter(
          (e): e is EpisodicEdge =>
            Boolean(
              e &&
                typeof e === 'object' &&
                typeof e.from === 'string' &&
                typeof e.to === 'string' &&
                e.from !== e.to &&
                nodeIds.has(e.from) &&
                nodeIds.has(e.to)
            )
        )
        .slice(-MAX_EDGES)
        .map((e) => ({
          from: e.from,
          to: e.to,
          relation: e.relation || 'relates_to',
          weight: typeof e.weight === 'number' && Number.isFinite(e.weight) ? Math.max(0.1, Math.min(1, e.weight)) : 0.4,
        }))
    : [];

  return {
    version: 1,
    nodes,
    edges,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
  };
}

function chooseRelation(a: EpisodeKind, b: EpisodeKind): EpisodeEdgeRelation {
  if (a === 'bug' && (b === 'project' || b === 'architecture')) return 'solves';
  if (a === 'style' || a === 'preference') return 'prefers';
  if (a === 'project' && b === 'architecture') return 'uses';
  if (a === 'goal' && b === 'project') return 'builds_on';
  return 'relates_to';
}

export function recordEpisode(
  graph: EpisodicGraph,
  draft: EpisodeDraft,
  now = Date.now()
): EpisodicGraph {
  const content = (draft.content || '').replace(/\s+/g, ' ').trim().slice(0, 420);
  if (content.length < 6) return graph;
  const title = (draft.title || content).replace(/\s+/g, ' ').trim().slice(0, 80);
  const tags = Array.from(
    new Set([...(draft.tags || []), ...extractConceptTags(`${title} ${content}`, 6)])
  ).slice(0, 8);
  const embedding = embedText(`${title} ${content} ${tags.join(' ')}`);

  // Merge/reinforce if a nearly identical node already exists
  let existingIdx = -1;
  let bestSim = 0;
  for (let i = 0; i < graph.nodes.length; i += 1) {
    const sim = cosineSimilarity(embedding, graph.nodes[i].embedding);
    const sameText = graph.nodes[i].content.toLowerCase() === content.toLowerCase();
    if (sameText || (sim >= 0.88 && graph.nodes[i].kind === draft.kind)) {
      if (sim > bestSim || sameText) {
        bestSim = sameText ? 1 : sim;
        existingIdx = i;
      }
    }
  }

  let nodes: EpisodicNode[];
  let activeId: string;

  if (existingIdx >= 0) {
    const prev = graph.nodes[existingIdx];
    activeId = prev.id;
    const updated: EpisodicNode = {
      ...prev,
      title: title.length >= prev.title.length ? title : prev.title,
      content: content.length >= prev.content.length ? content : prev.content,
      tags: Array.from(new Set([...prev.tags, ...tags])).slice(0, 8),
      embedding: embedText(`${prev.title} ${content} ${tags.join(' ')}`),
      strength: Math.min(10, Number((prev.strength + 0.6).toFixed(2))),
      accessCount: prev.accessCount + 1,
      updatedAt: now,
    };
    nodes = [...graph.nodes];
    nodes[existingIdx] = updated;
  } else {
    activeId = `ep_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const nextNode: EpisodicNode = {
      id: activeId,
      kind: draft.kind,
      title,
      content,
      tags,
      embedding,
      strength: 1,
      accessCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    nodes = [...graph.nodes, nextNode];
  }

  // Prune weakest oldest nodes if over cap
  if (nodes.length > MAX_NODES) {
    nodes.sort((a, b) => b.strength - a.strength || b.updatedAt - a.updatedAt);
    nodes = nodes.slice(0, MAX_NODES);
  }
  const activeSet = new Set(nodes.map((n) => n.id));
  const activeNode = nodes.find((n) => n.id === activeId);
  const edges = graph.edges.filter((e) => activeSet.has(e.from) && activeSet.has(e.to));

  // Auto-link to top semantically related or tag-overlapping existing nodes
  if (activeNode) {
    const tagSet = new Set(activeNode.tags);
    const candidates: Array<{ target: EpisodicNode; weight: number }> = [];
    for (const other of nodes) {
      if (other.id === activeId) continue;
      const sim = cosineSimilarity(activeNode.embedding, other.embedding);
      let sharedTags = 0;
      for (const t of other.tags) {
        if (tagSet.has(t)) sharedTags += 1;
      }
      const combined = Math.min(1, sim * 0.72 + Math.min(0.45, sharedTags * 0.16));
      if (sim >= 0.25 || sharedTags >= 2) {
        candidates.push({ target: other, weight: Number(Math.max(0.2, combined).toFixed(2)) });
      }
    }
    candidates.sort((a, b) => b.weight - a.weight);

    for (const cand of candidates.slice(0, 4)) {
      const existingEdgeIdx = edges.findIndex(
        (e) =>
          (e.from === activeId && e.to === cand.target.id) ||
          (e.from === cand.target.id && e.to === activeId)
      );
      if (existingEdgeIdx >= 0) {
        edges[existingEdgeIdx] = {
          ...edges[existingEdgeIdx],
          weight: Math.min(1, Number((Math.max(edges[existingEdgeIdx].weight, cand.weight) + 0.05).toFixed(2))),
        };
      } else {
        edges.push({
          from: activeId,
          to: cand.target.id,
          relation: chooseRelation(activeNode.kind, cand.target.kind),
          weight: cand.weight,
        });
      }
    }
  }

  const trimmedEdges = edges.length > MAX_EDGES ? edges.sort((a, b) => b.weight - a.weight).slice(0, MAX_EDGES) : edges;

  return {
    version: 1,
    nodes,
    edges: trimmedEdges,
    updatedAt: now,
  };
}

export function deleteEpisodeNode(graph: EpisodicGraph, id: string): EpisodicGraph {
  return {
    version: 1,
    nodes: graph.nodes.filter((n) => n.id !== id),
    edges: graph.edges.filter((e) => e.from !== id && e.to !== id),
    updatedAt: Date.now(),
  };
}

/**
 * Hybrid retrieval: vector cosine similarity + concept tag overlap + 1-hop graph
 * spreading activation + reinforcement strength + recency.
 */
export function queryEpisodicGraph(
  graph: EpisodicGraph,
  query: string,
  maxNodes = 6,
  now = Date.now()
): EpisodicQueryResult {
  if (!graph || graph.nodes.length === 0) return { matches: [], edges: [] };
  const qVec = embedText(query);
  const qTags = new Set(extractConceptTags(query, 10));

  const scores = new Map<string, { score: number; cosine: number; viaNeighbor?: string }>();
  const seedIds: string[] = [];

  for (const node of graph.nodes) {
    const cosine = Math.max(0, cosineSimilarity(qVec, node.embedding));
    let tagHits = 0;
    for (const t of node.tags) {
      if (qTags.has(t)) tagHits += 1;
    }
    // Check full node title/content/kind for short technical terms (e.g. "bug", "fix", "ncode")
    const hay = `${node.kind} ${node.title} ${node.content}`.toLowerCase();
    let lexHits = 0;
    for (const t of qTags) {
      if (hay.includes(t)) lexHits += 1;
    }
    const ageDays = Math.max(0, (now - node.updatedAt) / 86400_000);
    const recency = Math.exp(-ageDays / 30) * 0.15;
    const strengthBoost = Math.min(0.25, (node.strength - 1) * 0.04);
    const score =
      cosine * 0.72 +
      Math.min(0.36, tagHits * 0.14) +
      Math.min(0.42, lexHits * 0.11) +
      recency +
      strengthBoost;

    scores.set(node.id, { score, cosine });
    if (cosine >= 0.2 || tagHits >= 1 || lexHits >= 2) {
      seedIds.push(node.id);
    }
  }

  // 1-hop graph spreading activation from top semantic seeds
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  for (const edge of graph.edges) {
    const fromSeed = seedIds.includes(edge.from);
    const toSeed = seedIds.includes(edge.to);
    if (fromSeed && !toSeed) {
      const base = scores.get(edge.from)?.score || 0;
      const cur = scores.get(edge.to);
      if (cur) {
        const boost = base * edge.weight * 0.42;
        if (boost > 0.05) {
          cur.score += boost;
          if (!cur.viaNeighbor) cur.viaNeighbor = nodeMap.get(edge.from)?.title;
        }
      }
    } else if (toSeed && !fromSeed) {
      const base = scores.get(edge.to)?.score || 0;
      const cur = scores.get(edge.from);
      if (cur) {
        const boost = base * edge.weight * 0.42;
        if (boost > 0.05) {
          cur.score += boost;
          if (!cur.viaNeighbor) cur.viaNeighbor = nodeMap.get(edge.to)?.title;
        }
      }
    }
  }

  const ranked = graph.nodes
    .map((node) => {
      const entry = scores.get(node.id)!;
      return {
        node,
        score: Number(entry.score.toFixed(3)),
        cosine: Number(entry.cosine.toFixed(3)),
        viaNeighbor: entry.viaNeighbor,
      };
    })
    .filter((item) => item.score >= 0.16)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(12, maxNodes)));

  const matchedIds = new Set(ranked.map((r) => r.node.id));
  const relevantEdges = graph.edges.filter((e) => matchedIds.has(e.from) && matchedIds.has(e.to));

  return { matches: ranked, edges: relevantEdges };
}

export function formatEpisodicContext(result: EpisodicQueryResult): string {
  if (!result || result.matches.length === 0) return '';
  const nodeMap = new Map(result.matches.map((m) => [m.node.id, m.node]));
  const lines = result.matches.map((m) => {
    const link = m.viaNeighbor ? ` (linked via "${m.viaNeighbor}")` : '';
    return `- [${m.node.kind}] ${m.node.title}: ${m.node.content}${link}`;
  });
  if (result.edges.length > 0) {
    lines.push('Graph connections:');
    for (const e of result.edges.slice(0, 6)) {
      const from = nodeMap.get(e.from)?.title;
      const to = nodeMap.get(e.to)?.title;
      if (from && to) lines.push(`  • ${from} —[${e.relation}]→ ${to}`);
    }
  }
  return lines.join('\n');
}

const EPISODE_EXTRACT_RULES: Array<{ re: RegExp; kind: EpisodeKind; prefix: string }> = [
  { re: /\b(?:fixed|solved|resolved|patched)\s+(.{8,160})/i, kind: 'bug', prefix: 'Solved: ' },
  { re: /\b(?:architecture|stack|schema|design pattern)(?:\s+is|\s*:)\s+(.{8,160})/i, kind: 'architecture', prefix: 'Architecture: ' },
  { re: /\b(?:my coding style|i write|i prefer)\s+(.{6,140})/i, kind: 'style', prefix: 'Style: ' },
  { re: /\b(?:i'?m building|we(?:'re| are) building|my project is|working on)\s+(.{6,160})/i, kind: 'project', prefix: 'Project: ' },
  { re: /\b(?:my long[- ]term goal|my goal is)\s+(.{6,160})/i, kind: 'goal', prefix: 'Goal: ' },
  { re: /\bremember(?:\s+that)?\s+(.{8,180})/i, kind: 'preference', prefix: '' },
];

export function detectEpisodesFromTurn(userText: string, assistantText = ''): EpisodeDraft[] {
  const drafts: EpisodeDraft[] = [];
  const combined = (userText || '').trim();
  if (!combined || combined.length < 10) return drafts;

  for (const rule of EPISODE_EXTRACT_RULES) {
    const m = combined.match(rule.re);
    if (!m || !m[1]) continue;
    const raw = m[1].split(/[.\n!?]/)[0].trim();
    if (raw.length < 6) continue;
    const content = `${rule.prefix}${raw}`.slice(0, 320);
    drafts.push({
      kind: rule.kind,
      title: raw.slice(0, 48),
      content,
      tags: extractConceptTags(`${combined} ${assistantText.slice(0, 180)}`, 5),
    });
    if (drafts.length >= 2) break;
  }

  return drafts;
}

export function computeGraphStats(graph: EpisodicGraph): {
  nodeCount: number;
  edgeCount: number;
  byKind: Record<string, number>;
  topConcepts: string[];
} {
  const byKind: Record<string, number> = {};
  const tagCounts = new Map<string, number>();

  for (const n of graph.nodes) {
    byKind[n.kind] = (byKind[n.kind] || 0) + 1;
    for (const t of n.tags) {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
  }

  const topConcepts = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([t]) => t);

  return {
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
    byKind,
    topConcepts,
  };
}
