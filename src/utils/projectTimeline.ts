import type { EpisodeKind, EpisodicGraph, EpisodicNode } from './episodicGraph.ts';

export type TimelineBucketLabel = 'Today' | 'Yesterday' | 'This Week' | 'Earlier';

export interface TimelineEntry {
  node: EpisodicNode;
  relationCount: number;
  bucket: TimelineBucketLabel;
}

export interface TimelineGroup {
  bucket: TimelineBucketLabel;
  entries: TimelineEntry[];
}

export interface TimelineFilterOptions {
  kindFilter?: EpisodeKind | 'all';
  query?: string;
  now?: number;
}

const BUCKET_ORDER: TimelineBucketLabel[] = ['Today', 'Yesterday', 'This Week', 'Earlier'];

function classifyBucket(updatedAt: number, now: number): TimelineBucketLabel {
  const ageMs = Math.max(0, now - updatedAt);
  const dayMs = 86_400_000;
  if (ageMs < dayMs) return 'Today';
  if (ageMs < dayMs * 2) return 'Yesterday';
  if (ageMs < dayMs * 7) return 'This Week';
  return 'Earlier';
}

export function buildMemoryTimeline(
  graph: EpisodicGraph,
  options: TimelineFilterOptions = {}
): TimelineGroup[] {
  const now = options.now ?? Date.now();
  const kindFilter = options.kindFilter ?? 'all';
  const q = (options.query || '').trim().toLowerCase();

  const relationCounts = new Map<string, number>();
  for (const edge of graph.edges) {
    relationCounts.set(edge.from, (relationCounts.get(edge.from) || 0) + 1);
    relationCounts.set(edge.to, (relationCounts.get(edge.to) || 0) + 1);
  }

  const filtered = graph.nodes
    .filter((node) => {
      if (kindFilter !== 'all' && node.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        node.title.toLowerCase().includes(q) ||
        node.content.toLowerCase().includes(q) ||
        node.kind.toLowerCase().includes(q) ||
        node.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const grouped = new Map<TimelineBucketLabel, TimelineEntry[]>();
  for (const node of filtered) {
    const bucket = classifyBucket(node.updatedAt, now);
    const list = grouped.get(bucket) || [];
    list.push({
      node,
      relationCount: relationCounts.get(node.id) || 0,
      bucket,
    });
    grouped.set(bucket, list);
  }

  return BUCKET_ORDER.filter((b) => (grouped.get(b)?.length || 0) > 0).map((bucket) => ({
    bucket,
    entries: grouped.get(bucket)!,
  }));
}

export function formatRelativeTimestamp(ts: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
