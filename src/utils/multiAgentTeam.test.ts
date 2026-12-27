import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SWARM_AGENT_COUNT,
  SWARM_SQUADS,
  buildFileContractReminder,
  buildParallelFilePlan,
  countLinesOfEdits,
  createInitialTeamStages,
  createSwarm50Agents,
  formatArchitectPlanForPrompt,
  mergeEditSets,
  stripMarkdownCodeFence,
  summarizeSwarm,
  updateSwarmAllStatus,
  updateSwarmSquadStatus,
  updateTeamStage,
} from './multiAgentTeam.ts';

test('multiAgentTeam manages Architect -> Builder -> Reviewer handoff stages and formats plans', () => {
  let stages = createInitialTeamStages();
  assert.equal(stages.length, 3);
  assert.equal(stages[0].role, 'architect');
  assert.equal(stages[1].role, 'builder');
  assert.equal(stages[2].role, 'reviewer');

  stages = updateTeamStage(stages, 'architect', { status: 'done', summary: 'Planned 3 DOM contracts' });
  assert.equal(stages[0].status, 'done');
  assert.equal(stages[1].status, 'pending');

  const promptBlock = formatArchitectPlanForPrompt({
    objective: 'Build a habit tracker',
    designSystem: 'Clean teal and warm stone surfaces',
    fileContracts: ['index.html defines #habit-form and #habit-list'],
    edgeCases: ['Empty habit name rejected gracefully'],
  });
  assert.ok(promptBlock.includes('ARCHITECT OBJECTIVE: Build a habit tracker'));
  assert.ok(promptBlock.includes('DESIGN SYSTEM: Clean teal'));
  assert.ok(promptBlock.includes('#habit-form'));
  assert.ok(promptBlock.includes('Empty habit name'));
});

test('50-agent swarm initializes 50 unique named specialists across 5 squads and tracks status', () => {
  let agents = createSwarm50Agents();
  assert.equal(agents.length, SWARM_AGENT_COUNT);
  assert.equal(SWARM_AGENT_COUNT, 50);
  assert.equal(SWARM_SQUADS.length, 5);
  assert.equal(new Set(agents.map((a) => a.code)).size, 50);
  assert.equal(agents[0].code, 'A01');
  assert.equal(agents[49].code, 'A50');

  agents = updateSwarmSquadStatus(agents, 'architecture', 'done', 'Blueprint locked');
  agents = updateSwarmSquadStatus(agents, 'core', 'active', 'Writing app.js');
  const stats = summarizeSwarm(agents);
  assert.equal(stats.done, 10);
  assert.equal(stats.active, 10);
  assert.equal(stats.pending, 30);

  agents = updateSwarmAllStatus(agents, 'repaired', 'Verified clean');
  assert.equal(summarizeSwarm(agents).completed, 50);
});

test('buildParallelFilePlan creates rich multi-file tasks, strips fences, and counts lines', () => {
  const starterPlan = buildParallelFilePlan(undefined, [], 'Build a Kanban board');
  assert.equal(starterPlan.length, 3);
  assert.deepEqual(
    starterPlan.map((t) => t.path),
    ['index.html', 'styles.css', 'app.js']
  );

  const customPlan = buildParallelFilePlan(
    [
      { path: '/index.html', purpose: 'Semantic board markup' },
      { path: 'styles.css', purpose: 'Design tokens & layout' },
      { path: 'app.js', purpose: 'Drag and drop state machine' },
      { path: 'app.js', purpose: 'Duplicate ignored' },
    ],
    [{ path: 'index.html' }],
    'Kanban'
  );
  assert.equal(customPlan.length, 3);
  assert.equal(customPlan[0].action, 'update');
  assert.equal(customPlan[1].action, 'create');

  const unfenced = stripMarkdownCodeFence('```javascript\nconst a = 1;\nconst b = 2;\n```');
  assert.equal(unfenced, 'const a = 1;\nconst b = 2;');
  assert.equal(
    stripMarkdownCodeFence('```html\n<div>hi</div>\n```\nNote: generated cleanly'),
    '<div>hi</div>'
  );
  assert.equal(countLinesOfEdits([{ content: unfenced }, { content: 'a\nb\nc' }]), 5);
});

test('buildFileContractReminder and mergeEditSets preserve multi-file integrity across repairs', () => {
  const plan = buildParallelFilePlan(undefined, [], 'Build a studio app');
  const reminder = buildFileContractReminder(plan);
  assert.ok(reminder.includes('<link rel="stylesheet" href="styles.css" />'));
  assert.ok(reminder.includes('<script src="app.js"></script>'));

  const base = [
    { path: 'index.html', content: '<html>v1</html>' },
    { path: 'styles.css', content: 'body{}' },
    { path: 'app.js', content: 'broken(' },
  ];
  const merged = mergeEditSets(base, [{ path: 'app.js', content: 'fixed();' }]);
  assert.equal(merged.length, 3);
  assert.equal(merged.find((e) => e.path === 'index.html')?.content, '<html>v1</html>');
  assert.equal(merged.find((e) => e.path === 'styles.css')?.content, 'body{}');
  assert.equal(merged.find((e) => e.path === 'app.js')?.content, 'fixed();');
});
