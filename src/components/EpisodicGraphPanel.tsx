import { useMemo, useState } from 'react';
import { Clock, Code2, Network, Plus, Search, Trash2, X } from 'lucide-react';
import {
  computeGraphStats,
  queryEpisodicGraph,
  type EpisodeKind,
  type EpisodicGraph,
} from '../utils/episodicGraph';
import { buildMemoryTimeline, formatRelativeTimestamp } from '../utils/projectTimeline';

interface EpisodicGraphPanelProps {
  graph: EpisodicGraph;
  onAddNode: (input: { kind: EpisodeKind; title: string; content: string }) => void;
  onDeleteNode: (id: string) => void;
  onClearGraph: () => void;
  onResumeInChat?: (prompt: string) => void;
  onOpenInNcode?: () => void;
}

const KIND_COLORS: Record<EpisodeKind, string> = {
  project: '#0f5c5c',
  bug: '#dc2626',
  style: '#2563eb',
  goal: '#d97706',
  preference: '#7c3aed',
  architecture: '#0891b2',
  concept: '#4e5660',
};

const KIND_LABELS: Record<EpisodeKind, string> = {
  project: 'Project',
  bug: 'Bug Fix',
  style: 'Style',
  goal: 'Goal',
  preference: 'Preference',
  architecture: 'Architecture',
  concept: 'Concept',
};

export function EpisodicGraphPanel({
  graph,
  onAddNode,
  onDeleteNode,
  onClearGraph,
  onResumeInChat,
  onOpenInNcode,
}: EpisodicGraphPanelProps) {
  const [viewMode, setViewMode] = useState<'graph' | 'timeline'>('timeline');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<EpisodeKind | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newKind, setNewKind] = useState<EpisodeKind>('project');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const stats = useMemo(() => computeGraphStats(graph), [graph]);

  const queryResults = useMemo(() => {
    if (!search.trim()) return null;
    return queryEpisodicGraph(graph, search.trim(), 8);
  }, [graph, search]);

  const timelineGroups = useMemo(
    () => buildMemoryTimeline(graph, { kindFilter, query: search }),
    [graph, kindFilter, search]
  );

  // Lay out up to 16 most-connected/strongest nodes on a balanced ring
  const visualGraph = useMemo(() => {
    const nodes = [...graph.nodes]
      .sort((a, b) => b.strength - a.strength || b.updatedAt - a.updatedAt)
      .slice(0, 16);
    const idSet = new Set(nodes.map((n) => n.id));
    const edges = graph.edges.filter((e) => idSet.has(e.from) && idSet.has(e.to));
    const width = 460;
    const height = 220;
    const cx = width / 2;
    const cy = height / 2;
    const pos = new Map<string, { x: number; y: number }>();

    if (nodes.length === 1) {
      pos.set(nodes[0].id, { x: cx, y: cy });
    } else {
      nodes.forEach((n, i) => {
        const angle = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
        const rx = i % 2 === 0 ? 158 : 112;
        const ry = i % 2 === 0 ? 78 : 54;
        pos.set(n.id, {
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
        });
      });
    }
    return { nodes, edges, pos, width, height };
  }, [graph]);

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === selectedId) || null,
    [graph.nodes, selectedId]
  );

  const displayedNodes = queryResults
    ? queryResults.matches.map((m) => m.node)
    : [...graph.nodes].sort((a, b) => b.updatedAt - a.updatedAt);

  const handleSubmit = () => {
    const trimmed = newContent.trim();
    if (trimmed.length < 6) return;
    onAddNode({
      kind: newKind,
      title: newTitle.trim() || trimmed.slice(0, 42),
      content: trimmed,
    });
    setNewTitle('');
    setNewContent('');
  };

  return (
    <div className="space-y-4 pt-2 border-t border-[var(--border-hairline)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-semibold text-[var(--text-primary)]">
            Long-Term Episodic Memory (L-TEM)
          </h4>
          <p className="text-xs text-[var(--text-muted)]">
            Local vector knowledge graph &amp; chronological project timeline across sessions.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 pt-0.5">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--bg-subtle)] text-[11px]">
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`h-6 px-2 inline-flex items-center gap-1 rounded-md font-medium transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('graph')}
              className={`h-6 px-2 inline-flex items-center gap-1 rounded-md font-medium transition-colors ${
                viewMode === 'graph'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Network className="w-3 h-3" />
              <span>Graph</span>
            </button>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            {stats.nodeCount} · {stats.edgeCount}
          </span>
          {stats.nodeCount > 0 && (
            <button
              type="button"
              onClick={onClearGraph}
              className="text-[11px] text-red-600 hover:underline font-sans"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* View Mode Content */}
      {viewMode === 'graph' ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
          {visualGraph.nodes.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
              No episodes yet. Chat about projects, bugs you fix, or preferences — or add one below.
            </p>
          ) : (
            <svg
              viewBox={`0 0 ${visualGraph.width} ${visualGraph.height}`}
              role="img"
              aria-label="L-TEM episodic knowledge graph"
              className="w-full h-48 block"
            >
              {visualGraph.edges.map((e, i) => {
                const a = visualGraph.pos.get(e.from);
                const b = visualGraph.pos.get(e.to);
                if (!a || !b) return null;
                return (
                  <line
                    key={`${e.from}-${e.to}-${i}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="currentColor"
                    strokeOpacity={Math.max(0.18, e.weight * 0.55)}
                    strokeWidth={1 + e.weight * 1.4}
                    className="text-[var(--text-muted)]"
                  />
                );
              })}
              {visualGraph.nodes.map((node) => {
                const p = visualGraph.pos.get(node.id);
                if (!p) return null;
                const isSelected = selectedId === node.id;
                const r = 6 + Math.min(5, node.strength * 1.2);
                const shortLabel =
                  node.title.length > 20 ? `${node.title.slice(0, 19).trimEnd()}…` : node.title;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedId(isSelected ? null : node.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={r + (isSelected ? 3 : 0)}
                      fill={KIND_COLORS[node.kind]}
                      fillOpacity={isSelected ? 1 : 0.85}
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <text
                      x={p.x}
                      y={p.y + r + 11}
                      textAnchor="middle"
                      fontSize={9}
                      fill="currentColor"
                      className="text-[var(--text-secondary)] font-sans select-none"
                    >
                      {shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          {selectedNode && (
            <div className="px-3.5 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-start justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-[var(--text-primary)]">
                  [{KIND_LABELS[selectedNode.kind]}] {selectedNode.title}
                </p>
                <p className="text-[var(--text-secondary)] mt-0.5">{selectedNode.content}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close node detail"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Kind filter tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] text-[11px]">
            {(['all', 'project', 'bug', 'architecture', 'style', 'goal'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`px-2 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                  kindFilter === k
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {k === 'all' ? 'All' : KIND_LABELS[k]}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] max-h-64 overflow-y-auto p-3 space-y-3">
            {timelineGroups.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                No matching timeline milestones yet. Add one below or chat with Noesis.
              </p>
            ) : (
              timelineGroups.map((group) => (
                <div key={group.bucket} className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {group.bucket}
                  </p>
                  <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    {group.entries.map(({ node, relationCount }) => (
                      <div key={node.id} className="px-3 py-2 space-y-1 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)] truncate">
                              {node.title}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {KIND_LABELS[node.kind]}
                              <span aria-hidden="true"> · </span>
                              <span className="tabular-nums">{formatRelativeTimestamp(node.updatedAt)}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="tabular-nums">{relationCount} links</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onResumeInChat && (
                              <button
                                type="button"
                                onClick={() => onResumeInChat(`Let's continue working on: ${node.title} — ${node.content}`)}
                                className="h-6 px-2 rounded border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]"
                              >
                                Chat
                              </button>
                            )}
                            {onOpenInNcode && node.kind === 'project' && (
                              <button
                                type="button"
                                onClick={onOpenInNcode}
                                aria-label={`Open ${node.title} in NCODE`}
                                className="h-6 px-2 inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)]"
                              >
                                <Code2 className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteNode(node.id)}
                              aria-label={`Delete episode ${node.title}`}
                              className="p-1 text-[var(--text-muted)] hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                          {node.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Add episode */}
      <div className="p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as EpisodeKind)}
            aria-label="Episode type"
            className="h-8 px-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
          >
            {(Object.keys(KIND_LABELS) as EpisodeKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Short title (optional)"
            className="flex-1 h-8 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit();
            }}
            placeholder="Example: Fixed iframe regex bug by using a callback replacer"
            className="flex-1 h-8 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            disabled={newContent.trim().length < 6}
            onClick={handleSubmit}
            className="h-8 px-3 inline-flex items-center gap-1 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* Semantic vector recall search */}
      {graph.nodes.length > 0 && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search memory graph & timeline by concept…"
              className="w-full h-8 pl-8 pr-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          {viewMode === 'graph' && (
            <div className="max-h-36 overflow-y-auto divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              {displayedNodes.map((n) => (
                <div key={n.id} className="px-3 py-2 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)] truncate">
                      {n.title}{' '}
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        · {KIND_LABELS[n.kind]}
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{n.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNode(n.id)}
                    aria-label={`Delete episode ${n.title}`}
                    className="text-[var(--text-muted)] hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
