import { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu } from 'lucide-react';
import {
  SWARM_SQUADS,
  summarizeSwarm,
  type SwarmAgentNode,
} from '../utils/multiAgentTeam';

interface SwarmMatrixPanelProps {
  agents: SwarmAgentNode[];
  totalLines?: number;
  isLive?: boolean;
  defaultExpanded?: boolean;
}

export function SwarmMatrixPanel({
  agents,
  totalLines = 0,
  isLive = false,
  defaultExpanded = false,
}: SwarmMatrixPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const stats = summarizeSwarm(agents);

  const cellClass = (status: SwarmAgentNode['status']) => {
    if (status === 'active') return 'bg-[var(--accent)] animate-pulse';
    if (status === 'repaired') return 'bg-amber-500';
    if (status === 'done') return 'bg-[var(--accent)]/85';
    return 'bg-[var(--border-hairline)]';
  };

  return (
    <div
      aria-label="50-agent coding swarm"
      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-subtle)]/60 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Cpu className={`w-3.5 h-3.5 shrink-0 ${isLive ? 'text-[var(--accent-text)] animate-pulse' : 'text-[var(--accent-text)]'}`} />
          <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
            {stats.total}-Agent Swarm
          </span>
          <span className="font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums shrink-0">
            {isLive && stats.active > 0
              ? `${stats.completed + stats.active}/${stats.total} active`
              : `${stats.completed}/${stats.total} done`}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {totalLines > 0 && (
            <span className="font-mono text-[10.5px] font-medium text-[var(--accent-text)] tabular-nums">
              +{totalLines.toLocaleString()} lines
            </span>
          )}
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          )}
        </div>
      </button>

      {/* Compact 5 x 10 status matrix */}
      <div className="px-3 pb-2.5 space-y-1">
        {SWARM_SQUADS.map((squad) => {
          const squadAgents = agents.filter((a) => a.squad === squad.id);
          if (squadAgents.length === 0) return null;
          const activeCount = squadAgents.filter((a) => a.status === 'active').length;
          const doneCount = squadAgents.filter((a) => a.status === 'done' || a.status === 'repaired').length;
          return (
            <div key={squad.id} className="flex items-center gap-2">
              <span
                title={squad.label}
                className="w-8 font-mono text-[10px] text-[var(--text-muted)] shrink-0"
              >
                {squad.shortLabel}
              </span>
              <div className="flex-1 grid grid-cols-10 gap-1">
                {squadAgents.map((agent) => (
                  <span
                    key={agent.code}
                    title={`${agent.code} · ${agent.name} — ${agent.task}`}
                    className={`h-2 rounded-[3px] transition-colors ${cellClass(agent.status)}`}
                  />
                ))}
              </div>
              <span className="w-8 text-right font-mono text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                {activeCount > 0 ? `${activeCount}*` : `${doneCount}/10`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Expandable directory of all 50 named specialist agents */}
      {expanded && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-2.5 max-h-80 overflow-y-auto space-y-3">
          {SWARM_SQUADS.map((squad) => {
            const squadAgents = agents.filter((a) => a.squad === squad.id);
            if (squadAgents.length === 0) return null;
            return (
              <div key={squad.id} className="space-y-1.5">
                <div className="space-y-0.5">
                  <p className="text-[10.5px] font-semibold text-[var(--text-primary)] leading-tight">
                    {squad.label}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] leading-tight">
                    {squad.description}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {squadAgents.map((agent) => (
                    <div
                      key={agent.code}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] min-w-0"
                      title={agent.task}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cellClass(agent.status)}`} />
                      <span className="font-mono text-[9.5px] text-[var(--text-muted)] shrink-0">
                        {agent.code}
                      </span>
                      <span className="text-[10.5px] text-[var(--text-primary)] truncate">
                        {agent.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
