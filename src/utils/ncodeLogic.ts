import type { FocusSession, NcodeProject, ProjectFile } from '../types';

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  files: ProjectFile[];
}

export const FOCUS_DURATION_OPTIONS: Array<{ minutes: number; label: string }> = [
  { minutes: 15, label: '15m' },
  { minutes: 30, label: '30m' },
  { minutes: 60, label: '1 hr' },
  { minutes: 120, label: '2 hr' },
  { minutes: 240, label: '4 hr' },
  { minutes: 0, label: 'Until done' },
];

export const NCODE_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'focus-timer',
    name: 'Focus Timer',
    description: 'Clean deep-work Pomodoro timer with presets & session counter.',
    files: [
      {
        path: 'index.html',
        language: 'html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NCODE 2.0 Nova Focus Timer</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <p class="eyebrow">NCODE 2.0 Nova Sandbox</p>
    <h1 id="display">25:00</h1>
    <p class="subtitle" id="status">Ready for deep focus</p>
    <div class="presets">
      <button data-min="5">5m</button>
      <button data-min="15">15m</button>
      <button data-min="25" class="active">25m</button>
      <button data-min="60">60m</button>
    </div>
    <div class="actions">
      <button id="toggle-btn" class="primary">Start</button>
      <button id="reset-btn">Reset</button>
    </div>
    <p class="sessions">Sessions completed: <strong id="count">0</strong></p>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        language: 'css',
        content: `:root {
  --bg: #f1f5f7;
  --surface: #ffffff;
  --ink: #0f172a;
  --muted: #64748b;
  --accent: #0f5c5c;
  --accent-hover: #0a4545;
  --line: #dbe4ea;
}

* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: var(--bg);
  color: var(--ink);
  font-family: system-ui, -apple-system, sans-serif;
  padding: 24px;
}
.card {
  width: min(100%, 400px);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 36px 28px;
  text-align: center;
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.08);
}
.eyebrow {
  margin: 0 0 8px;
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
  font-weight: 700;
}
h1 {
  margin: 0;
  font-size: 62px;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.04em;
}
.subtitle { margin: 8px 0 18px; color: var(--muted); font-size: 14px; }
.presets { display: flex; justify-content: center; gap: 6px; margin-bottom: 18px; }
.presets button {
  height: 32px; padding: 0 12px; font-size: 12px; border-radius: 8px;
  border: 1px solid var(--line); background: var(--bg); color: var(--ink); cursor: pointer;
}
.presets button.active {
  background: var(--accent); border-color: var(--accent); color: #fff;
}
.actions { display: flex; justify-content: center; gap: 10px; }
button.primary, #reset-btn {
  height: 42px; padding: 0 22px; border-radius: 10px; border: 1px solid var(--line);
  background: var(--surface); color: var(--ink); font-size: 14px; font-weight: 600; cursor: pointer;
}
button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
button.primary:hover { background: var(--accent-hover); }
.sessions { margin: 20px 0 0; font-size: 13px; color: var(--muted); }`,
      },
      {
        path: 'app.js',
        language: 'javascript',
        content: `const display = document.getElementById('display');
const statusEl = document.getElementById('status');
const toggleBtn = document.getElementById('toggle-btn');
const resetBtn = document.getElementById('reset-btn');
const countEl = document.getElementById('count');
const presetBtns = document.querySelectorAll('.presets button');

let baseMinutes = 25;
let remaining = baseMinutes * 60;
let sessions = 0;
let timerId = null;

function render() {
  const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
  const secs = String(remaining % 60).padStart(2, '0');
  display.textContent = mins + ':' + secs;
  countEl.textContent = String(sessions);
}

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    clearInterval(timerId);
    timerId = null;
    presetBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    baseMinutes = Number(btn.dataset.min || 25);
    remaining = baseMinutes * 60;
    toggleBtn.textContent = 'Start';
    statusEl.textContent = 'Preset set to ' + baseMinutes + ' min';
    console.log('Timer preset changed to', baseMinutes, 'minutes');
    render();
  });
});

toggleBtn.addEventListener('click', () => {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
    toggleBtn.textContent = 'Resume';
    statusEl.textContent = 'Paused';
    console.log('Timer paused at', display.textContent);
    return;
  }
  toggleBtn.textContent = 'Pause';
  statusEl.textContent = 'Focus mode active';
  console.log('Focus session started (' + baseMinutes + 'm)');
  timerId = setInterval(() => {
    if (remaining <= 0) {
      clearInterval(timerId);
      timerId = null;
      sessions += 1;
      remaining = baseMinutes * 60;
      toggleBtn.textContent = 'Start';
      statusEl.textContent = 'Session complete!';
      console.log('Completed session #' + sessions);
      render();
      return;
    }
    remaining -= 1;
    render();
  }, 1000);
});

resetBtn.addEventListener('click', () => {
  clearInterval(timerId);
  timerId = null;
  remaining = baseMinutes * 60;
  toggleBtn.textContent = 'Start';
  statusEl.textContent = 'Ready for deep focus';
  render();
});

console.log('Focus Timer ready inside NCODE 2.0 Nova');
render();`,
      },
    ],
  },
  {
    id: 'canvas-arcade',
    name: 'Orbit Arcade',
    description: 'Interactive HTML5 Canvas game runnable right inside NCODE 2.0 Nova.',
    files: [
      {
        path: 'index.html',
        language: 'html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Orbit Arcade</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="shell">
    <header>
      <span class="title">Orbit Catch</span>
      <span class="score">Score: <strong id="score">0</strong></span>
    </header>
    <canvas id="game" width="520" height="360"></canvas>
    <p class="hint">Move your mouse or touch to catch glowing orbs!</p>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        language: 'css',
        content: `* { box-sizing: border-box; }
body {
  margin: 0; min-height: 100vh; display: grid; place-items: center;
  background: #0c141a; color: #e2e8f0; font-family: system-ui, sans-serif; padding: 16px;
}
.shell { width: min(100%, 540px); text-align: center; }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 14px; }
.title { font-weight: 700; color: #5eead4; letter-spacing: 0.04em; }
canvas {
  width: 100%; height: auto; border-radius: 14px;
  border: 1px solid rgba(94,234,212,0.28); background: #0f1b24; display: block;
}
.hint { margin: 10px 0 0; font-size: 12px; color: #94a3b8; }`,
      },
      {
        path: 'app.js',
        language: 'javascript',
        content: `const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');

let score = 0;
let paddleX = canvas.width / 2;
const orbs = [];

function spawnOrb() {
  orbs.push({
    x: 24 + Math.random() * (canvas.width - 48),
    y: -12,
    r: 8 + Math.random() * 6,
    vy: 2 + Math.random() * 2.2,
    hue: Math.random() > 0.3 ? '#2dd4bf' : '#fbbf24',
  });
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  paddleX = ((e.clientX - rect.left) / rect.width) * canvas.width;
});

function tick() {
  ctx.fillStyle = 'rgba(15,27,36,0.35)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (Math.random() < 0.035) spawnOrb();

  const py = canvas.height - 26;
  const pw = 86;
  ctx.fillStyle = '#5eead4';
  ctx.fillRect(paddleX - pw / 2, py, pw, 10);

  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i];
    o.y += o.vy;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fillStyle = o.hue;
    ctx.fill();

    if (o.y + o.r >= py && o.y - o.r <= py + 12 && Math.abs(o.x - paddleX) < pw / 2 + o.r) {
      score += o.hue === '#fbbf24' ? 3 : 1;
      scoreEl.textContent = String(score);
      orbs.splice(i, 1);
    } else if (o.y > canvas.height + 20) {
      orbs.splice(i, 1);
    }
  }
  requestAnimationFrame(tick);
}

console.log('Orbit Catch game started');
tick();`,
      },
    ],
  },
  {
    id: 'notes-board',
    name: 'Quick Notes',
    description: 'Local sticky notes board with search and color tags.',
    files: [
      {
        path: 'index.html',
        language: 'html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Quick Notes</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="wrap">
    <h1>Notes Board</h1>
    <form id="note-form">
      <input id="note-input" placeholder="Capture a thought or task..." />
      <button type="submit">Add</button>
    </form>
    <div id="grid" class="grid"></div>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        language: 'css',
        content: `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; padding: 28px; }
.wrap { max-width: 680px; margin: 0 auto; }
h1 { margin: 0 0 16px; font-size: 26px; letter-spacing: -0.02em; }
form { display: flex; gap: 8px; margin-bottom: 20px; }
input { flex: 1; height: 42px; border-radius: 10px; border: 1px solid #cbd5e1; padding: 0 14px; font-size: 14px; }
button { height: 42px; padding: 0 18px; border-radius: 10px; border: 0; background: #0f5c5c; color: #fff; font-weight: 600; cursor: pointer; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.note { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; font-size: 14px; line-height: 1.5; position: relative; }
.note button { position: absolute; top: 8px; right: 8px; height: 24px; width: 24px; padding: 0; background: transparent; color: #94a3b8; font-size: 16px; }`,
      },
      {
        path: 'app.js',
        language: 'javascript',
        content: `const form = document.getElementById('note-form');
const input = document.getElementById('note-input');
const grid = document.getElementById('grid');

let notes = ['Brainstorm ideas for 3.5 XP', 'Build an app in NCODE 2.0 Nova'];

function render() {
  grid.innerHTML = '';
  notes.forEach((text, i) => {
    const card = document.createElement('div');
    card.className = 'note';
    card.textContent = text;
    const del = document.createElement('button');
    del.textContent = '×';
    del.onclick = () => {
      notes.splice(i, 1);
      render();
    };
    card.appendChild(del);
    grid.appendChild(card);
  });
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = input.value.trim();
  if (!val) return;
  notes.unshift(val);
  input.value = '';
  console.log('Added note:', val);
  render();
});

render();`,
      },
    ],
  },
  {
    id: 'blank-app',
    name: 'Blank Web App',
    description: 'Clean minimal HTML/CSS/JS starter ready to build anything.',
    files: [
      {
        path: 'index.html',
        language: 'html',
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>New NCODE Project</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main>
    <h1>Hello from NCODE 2.0 Nova</h1>
    <p>Ask the focus agent to build anything here and run it live.</p>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
      },
      {
        path: 'styles.css',
        language: 'css',
        content: `body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
main { text-align: center; padding: 32px; }`,
      },
      {
        path: 'app.js',
        language: 'javascript',
        content: `console.log('Blank project booted in NCODE 2.0 Nova');`,
      },
    ],
  },
];

export function createProjectFromTemplate(templateId: string, customName?: string): NcodeProject {
  const tpl = NCODE_TEMPLATES.find((t) => t.id === templateId) || NCODE_TEMPLATES[0];
  return {
    id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: (customName || tpl.name).trim().slice(0, 60) || 'Untitled Project',
    description: tpl.description,
    templateId: tpl.id,
    files: tpl.files.map((f) => ({ ...f })),
    updatedAt: Date.now(),
  };
}

export function normalizeProjectFilePath(raw: string): string {
  return raw
    .trim()
    .replace(/\\/g, '/')
    .replace(/\.\.+/g, '')
    .replace(/\/+/g, '/')
    .replace(/^\/+/, '')
    .slice(0, 180);
}

const CONSOLE_BRIDGE_SCRIPT = `<script>
(function(){
  function send(level, args){
    try {
      var text = Array.prototype.slice.call(args).map(function(a){
        if (typeof a === 'object') {
          try { return JSON.stringify(a); } catch(e) { return String(a); }
        }
        return String(a);
      }).join(' ');
      parent.postMessage({ source: 'ncode-runner', level: level, message: text }, '*');
    } catch(e) {}
  }
  ['log','info','warn','error'].forEach(function(lvl){
    var orig = console[lvl];
    console[lvl] = function(){ send(lvl, arguments); if (orig) orig.apply(console, arguments); };
  });
  window.addEventListener('error', function(e){
    send('error', [e.message + (e.lineno ? ' (line ' + e.lineno + ')' : '')]);
  });
  window.addEventListener('unhandledrejection', function(e){
    send('error', ['Unhandled promise rejection:', e.reason]);
  });
})();
</script>`;

export function buildCombinedPreviewHtml(
  files: ProjectFile[],
  options?: { includeConsoleBridge?: boolean }
): string {
  const includeConsoleBridge = options?.includeConsoleBridge ?? true;
  const htmlFile =
    files.find((f) => f.path.toLowerCase().endsWith('index.html')) ||
    files.find((f) => f.path.toLowerCase().endsWith('.html'));

  const getContent = (f: ProjectFile) => f.pendingContent ?? f.content;

  if (!htmlFile) {
    return `<!DOCTYPE html><html><body style="font-family:system-ui;padding:24px;color:#334155"><h3>No HTML entry file</h3><p>Add an <code>index.html</code> file to run this project live.</p></body></html>`;
  }

  let html = getContent(htmlFile);

  if (includeConsoleBridge) {
    if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${CONSOLE_BRIDGE_SCRIPT}`);
    } else {
      html = `${CONSOLE_BRIDGE_SCRIPT}\n${html}`;
    }
  }

  for (const file of files) {
    if (file.path.toLowerCase().endsWith('.css')) {
      const escaped = file.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const linkRegex = new RegExp(`<link[^>]*href=["'](?:\\.\\/)?${escaped}["'][^>]*>`, 'i');
      const styleTag = `<style>\n${getContent(file)}\n</style>`;
      if (linkRegex.test(html)) {
        html = html.replace(linkRegex, () => styleTag);
      } else if (html.includes('</head>')) {
        html = html.replace('</head>', () => `${styleTag}\n</head>`);
      } else {
        html = `${styleTag}\n${html}`;
      }
    }
  }

  for (const file of files) {
    if (file.path.toLowerCase().endsWith('.js')) {
      const escaped = file.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const scriptRegex = new RegExp(
        `<script[^>]*src=["'](?:\\.\\/)?${escaped}["'][^>]*>\\s*<\\/script>`,
        'i'
      );
      const safeJs = getContent(file).replace(/<\/script/gi, '<\\/script');
      const scriptTag = `<script>\n${safeJs}\n</script>`;
      if (scriptRegex.test(html)) {
        html = html.replace(scriptRegex, () => scriptTag);
      } else if (html.includes('</body>')) {
        html = html.replace('</body>', () => `${scriptTag}\n</body>`);
      } else {
        html = `${html}\n${scriptTag}`;
      }
    }
  }

  return html;
}

export function buildStandaloneHtml(files: ProjectFile[]): string {
  return buildCombinedPreviewHtml(files, { includeConsoleBridge: false });
}

export function formatFocusClock(ms: number): string {
  const safeSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getNextPendingStep(session: FocusSession | null) {
  if (!session) return null;
  return session.steps.find((s) => s.status === 'pending' || s.status === 'active') || null;
}

export function isFocusTimeExpired(session: FocusSession, nowMs: number = Date.now()): boolean {
  if (session.durationMinutes <= 0) return false;
  const maxMs = session.durationMinutes * 60 * 1000;
  const currentElapsed =
    session.status === 'running' ? session.elapsedMs + Math.max(0, nowMs - session.startedAt) : session.elapsedMs;
  return currentElapsed >= maxMs;
}
