export type TeamAgentRole = 'architect' | 'builder' | 'reviewer';
export type TeamAgentStatus = 'pending' | 'active' | 'done' | 'repaired';

export type SwarmSquadId = 'architecture' | 'core' | 'design' | 'hardening' | 'qa';

export interface SwarmAgentNode {
  id: number; // 1..50
  code: string; // A01..A50
  name: string;
  squad: SwarmSquadId;
  status: TeamAgentStatus;
  task: string;
}

export interface SwarmSquadMeta {
  id: SwarmSquadId;
  label: string;
  shortLabel: string;
  description: string;
  agents: string[];
}

export const SWARM_SQUADS: SwarmSquadMeta[] = [
  {
    id: 'architecture',
    label: 'Architecture & Systems',
    shortLabel: 'Arch',
    description: 'File tree, DOM contracts, state topology & schema.',
    agents: [
      'System Architect',
      'State Store Engineer',
      'Module Graph Planner',
      'Data Schema Designer',
      'Router & Nav Lead',
      'Event Bus Architect',
      'Persistence Engineer',
      'Contract Spec Lead',
      'Error Recovery Lead',
      'File Tree Planner',
    ],
  },
  {
    id: 'core',
    label: 'Core Feature Engineering',
    shortLabel: 'Core',
    description: 'Deep business logic, workflows, algorithms & interactivity.',
    agents: [
      'Core Logic Builder',
      'Algorithm Engineer',
      'CRUD Workflow Lead',
      'Search & Filter Lead',
      'Undo/Redo Engineer',
      'Async Flow Lead',
      'Keyboard Shortcuts Lead',
      'Motion Loop Engineer',
      'Import/Export Engineer',
      'Validation Specialist',
    ],
  },
  {
    id: 'design',
    label: 'Visual Craft & Design',
    shortLabel: 'UI',
    description: 'Responsive CSS system, typography, themes & polish.',
    agents: [
      'Design System Lead',
      'Typography Architect',
      'Color & Contrast Dir.',
      'Responsive Grid Lead',
      'Micro-Interaction Lead',
      'Transition Artist',
      'SVG & Icon Specialist',
      'Theme Token Lead',
      'Spatial Rhythm Lead',
      'Empty State Designer',
    ],
  },
  {
    id: 'hardening',
    label: 'Hardening & Safety',
    shortLabel: 'Safe',
    description: 'Null guards, XSS safety, a11y, edge cases & speed.',
    agents: [
      'Null-Safety Auditor',
      'XSS Security Guard',
      'Accessibility Lead',
      'Edge-Case Breaker',
      'Performance Profiler',
      'Memory Leak Hunter',
      'Input Sanitizer',
      'Mobile Touch Guard',
      'Cross-Browser Lead',
      'Resilience Engineer',
    ],
  },
  {
    id: 'qa',
    label: 'QA, CRTS & Integration',
    shortLabel: 'QA',
    description: 'AST checks, DOM ID matching, sandbox run & auto-repair.',
    agents: [
      'Static AST Analyzer',
      'DOM Contract Verifier',
      'CSS Cascade Auditor',
      'JS Syntax Verifier',
      'CRTS Sandbox Runner',
      'Smoke Test Engineer',
      'Regression Guard',
      'Integration Merger',
      'Polish Director',
      'Release Gatekeeper',
    ],
  },
];

export const SWARM_AGENT_COUNT = 50;

export function createSwarm50Agents(
  initialTask = 'Standing by in swarm queue.'
): SwarmAgentNode[] {
  const nodes: SwarmAgentNode[] = [];
  let id = 1;
  for (const squad of SWARM_SQUADS) {
    for (const name of squad.agents) {
      nodes.push({
        id,
        code: `A${String(id).padStart(2, '0')}`,
        name,
        squad: squad.id,
        status: 'pending',
        task: initialTask,
      });
      id++;
    }
  }
  return nodes;
}

export function updateSwarmSquadStatus(
  agents: SwarmAgentNode[],
  squad: SwarmSquadId,
  status: TeamAgentStatus,
  task?: string
): SwarmAgentNode[] {
  return agents.map((agent) =>
    agent.squad === squad
      ? {
          ...agent,
          status,
          task: task !== undefined ? task : agent.task,
        }
      : agent
  );
}

export function updateSwarmAllStatus(
  agents: SwarmAgentNode[],
  status: TeamAgentStatus,
  task?: string
): SwarmAgentNode[] {
  return agents.map((agent) => ({
    ...agent,
    status,
    task: task !== undefined ? task : agent.task,
  }));
}

export function summarizeSwarm(agents: SwarmAgentNode[]): {
  total: number;
  pending: number;
  active: number;
  done: number;
  repaired: number;
  completed: number;
} {
  let pending = 0;
  let active = 0;
  let done = 0;
  let repaired = 0;
  for (const a of agents) {
    if (a.status === 'active') active++;
    else if (a.status === 'done') done++;
    else if (a.status === 'repaired') repaired++;
    else pending++;
  }
  return {
    total: agents.length,
    pending,
    active,
    done,
    repaired,
    completed: done + repaired,
  };
}

export interface SwarmFileTask {
  path: string;
  action: 'create' | 'update';
  purpose: string;
  squad: SwarmSquadId;
  targetLines: string;
}

export function inferSquadForFile(filePath: string): SwarmSquadId {
  const lower = (filePath || '').toLowerCase();
  if (/\.css$|\.scss$|\.svg$/.test(lower)) return 'design';
  if (/\.html?$/.test(lower)) return 'design';
  if (/test|spec/.test(lower)) return 'qa';
  if (/security|sanitize|validat|guard/.test(lower)) return 'hardening';
  return 'core';
}

export function buildParallelFilePlan(
  rawPlan: unknown,
  existingFiles: Array<{ path: string; language?: string }>,
  instruction: string
): SwarmFileTask[] {
  const existingSet = new Set(existingFiles.map((f) => f.path.trim().replace(/^\/+/, '')));
  const seen = new Set<string>();
  const tasks: SwarmFileTask[] = [];

  if (Array.isArray(rawPlan)) {
    for (const item of rawPlan) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const rawPath = typeof obj.path === 'string' ? obj.path.trim().replace(/^\/+/, '').slice(0, 140) : '';
      if (!rawPath || seen.has(rawPath)) continue;
      seen.add(rawPath);
      const squad = inferSquadForFile(rawPath);
      tasks.push({
        path: rawPath,
        action: existingSet.has(rawPath) ? 'update' : 'create',
        purpose:
          typeof obj.purpose === 'string' && obj.purpose.trim()
            ? obj.purpose.trim().slice(0, 260)
            : `Implement complete, production-grade ${rawPath}`,
        squad,
        targetLines:
          typeof obj.targetLines === 'string' && obj.targetLines.trim()
            ? obj.targetLines.trim().slice(0, 40)
            : /\.css$/i.test(rawPath)
              ? '280–520 lines'
              : /\.html?$/i.test(rawPath)
                ? '140–280 lines'
                : '360–680 lines',
      });
      if (tasks.length >= 5) break;
    }
  }

  if (tasks.length === 0) {
    if (existingFiles.length === 0) {
      return [
        {
          path: 'index.html',
          action: 'create',
          purpose: `Semantic HTML5 structure with accessible controls, modals, and rich layout for: ${instruction.slice(0, 120)}`,
          squad: 'design',
          targetLines: '140–260 lines',
        },
        {
          path: 'styles.css',
          action: 'create',
          purpose: 'Cohesive CSS design system with custom properties, responsive layouts, micro-interactions, and dark/light polish.',
          squad: 'design',
          targetLines: '320–560 lines',
        },
        {
          path: 'app.js',
          action: 'create',
          purpose: 'Complete interactive application logic with state store, localStorage persistence, validation, keyboard shortcuts, and rich UI feedback.',
          squad: 'core',
          targetLines: '400–720 lines',
        },
      ];
    }
    for (const file of existingFiles.slice(0, 4)) {
      tasks.push({
        path: file.path,
        action: 'update',
        purpose: `Upgrade and thoroughly implement requested changes in ${file.path}.`,
        squad: inferSquadForFile(file.path),
        targetLines: 'Complete file',
      });
    }
  }

  return tasks;
}

export function stripMarkdownCodeFence(raw: string): string {
  const trimmed = (raw || '').trim();
  const exact = trimmed.match(/^```[a-zA-Z0-9_-]*\s*\r?\n([\s\S]*?)\r?\n?```$/);
  if (exact) return exact[1].trim();
  if (trimmed.startsWith('```')) {
    const firstNewline = trimmed.indexOf('\n');
    const lastFence = trimmed.lastIndexOf('```');
    if (firstNewline !== -1 && lastFence > firstNewline) {
      return trimmed.slice(firstNewline + 1, lastFence).trim();
    }
  }
  return trimmed;
}

export function buildFileContractReminder(tasks: SwarmFileTask[]): string {
  const cssFiles = tasks.filter((t) => /\.css$/i.test(t.path)).map((t) => t.path);
  const jsFiles = tasks.filter((t) => /\.(m?js|ts)$/i.test(t.path)).map((t) => t.path);
  const lines = ['PROJECT FILE LINKS (match exact relative paths):'];
  if (cssFiles.length > 0) {
    lines.push(`- Stylesheets to link in index.html <head>: ${cssFiles.map((p) => `<link rel="stylesheet" href="${p}" />`).join(', ')}`);
  }
  if (jsFiles.length > 0) {
    lines.push(`- Scripts to load in index.html before </body> in order: ${jsFiles.map((p) => `<script src="${p}"></script>`).join(', ')}`);
  }
  return lines.join('\n');
}

export function mergeEditSets<T extends { path: string }>(baseEdits: T[], patchEdits: T[]): T[] {
  const map = new Map<string, T>();
  for (const edit of baseEdits) {
    map.set(edit.path, edit);
  }
  for (const patch of patchEdits) {
    map.set(patch.path, patch);
  }
  return Array.from(map.values());
}

export function countLinesOfEdits(edits: Array<{ content: string }>): number {
  let total = 0;
  for (const edit of edits) {
    if (!edit.content) continue;
    total += edit.content.split(/\r?\n/).length;
  }
  return total;
}

export interface TeamAgentStage {
  role: TeamAgentRole;
  title: string;
  status: TeamAgentStatus;
  summary: string;
}

export function createInitialTeamStages(): TeamAgentStage[] {
  return [
    {
      role: 'architect',
      title: 'Architect (A01–A10)',
      status: 'pending',
      summary: 'Waiting to plan multi-file contracts and edge cases.',
    },
    {
      role: 'builder',
      title: 'Builders (A11–A40)',
      status: 'pending',
      summary: 'Waiting to write complete files in parallel.',
    },
    {
      role: 'reviewer',
      title: 'QA & CRTS (A41–A50)',
      status: 'pending',
      summary: 'Waiting to run diagnostics & isolated sandbox checks.',
    },
  ];
}

export function updateTeamStage(
  stages: TeamAgentStage[],
  role: TeamAgentRole,
  patch: Partial<Pick<TeamAgentStage, 'status' | 'summary'>>
): TeamAgentStage[] {
  return stages.map((stage) => (stage.role === role ? { ...stage, ...patch } : stage));
}

export function formatArchitectPlanForPrompt(plan: {
  objective?: string;
  designSystem?: string;
  fileContracts?: string[];
  edgeCases?: string[];
}): string {
  const lines: string[] = [];
  if (plan.objective) lines.push(`ARCHITECT OBJECTIVE: ${plan.objective}`);
  if (plan.designSystem) lines.push(`DESIGN SYSTEM: ${plan.designSystem}`);
  if (Array.isArray(plan.fileContracts) && plan.fileContracts.length > 0) {
    lines.push('FILE & DOM CONTRACTS:');
    for (const item of plan.fileContracts.slice(0, 12)) {
      lines.push(`- ${String(item).slice(0, 220)}`);
    }
  }
  if (Array.isArray(plan.edgeCases) && plan.edgeCases.length > 0) {
    lines.push('EDGE CASES TO GUARD:');
    for (const item of plan.edgeCases.slice(0, 10)) {
      lines.push(`- ${String(item).slice(0, 220)}`);
    }
  }
  return lines.join('\n');
}
