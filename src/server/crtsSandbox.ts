import vm from 'node:vm';

export interface CrtsFile {
  path: string;
  content: string;
}

export interface CrtsRunResult {
  passed: boolean;
  durationMs: number;
  executedFiles: string[];
  stdout: string[];
  stderr: string[];
  error?: string;
  timedOut?: boolean;
  checkedIdsCount: number;
}

const MAX_LOG_LINES = 40;
const MAX_LINE_LEN = 300;
const DEFAULT_TIMEOUT_MS = 350;

function truncate(val: unknown): string {
  let raw: string;
  if (typeof val === 'string') {
    raw = val;
  } else if (val instanceof Error) {
    raw = `${val.name}: ${val.message}`;
  } else {
    try {
      raw = JSON.stringify(val);
    } catch {
      raw = String(val);
    }
  }
  return raw.length > MAX_LINE_LEN ? `${raw.slice(0, MAX_LINE_LEN)}…` : raw;
}

function extractHtmlIds(files: CrtsFile[]): string[] {
  const ids = new Set<string>();
  const re = /\bid\s*=\s*["']([a-zA-Z][\w:-]*)["']/g;
  for (const f of files) {
    if (!f.path.toLowerCase().endsWith('.html')) continue;
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(f.content)) !== null) {
      ids.add(m[1]);
    }
  }
  return Array.from(ids);
}

function prepareJsForVm(code: string): string {
  // Neutralize static ES module import/export declarations so scripts run cleanly inside vm.Script
  return code
    .replace(/^(\s*)import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?/gm, '$1')
    .replace(/^(\s*)import\s+['"][^'"]+['"]\s*;?/gm, '$1')
    .replace(/^(\s*)export\s+default\s+/gm, '$1')
    .replace(/^(\s*)export\s+(?=(?:async\s+)?function|const|let|var|class)\b/gm, '$1')
    .replace(/^(\s*)export\s*\{[^}]*\}\s*;?/gm, '$1');
}

function createMockElement(tag: string, id = '') {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const classes = new Set<string>();
  const children: unknown[] = [];
  const attrs = new Map<string, string>();
  if (id) attrs.set('id', id);

  const el: Record<string, unknown> = {
    tagName: tag.toUpperCase(),
    id,
    value: '',
    checked: false,
    disabled: false,
    hidden: false,
    textContent: '',
    innerText: '',
    innerHTML: '',
    dataset: Object.create(null),
    style: Object.create(null),
    children,
    childNodes: children,
    classList: {
      add: (...names: string[]) => names.forEach((n) => classes.add(n)),
      remove: (...names: string[]) => names.forEach((n) => classes.delete(n)),
      toggle: (n: string, force?: boolean) => {
        if (force === true) { classes.add(n); return true; }
        if (force === false) { classes.delete(n); return false; }
        if (classes.has(n)) { classes.delete(n); return false; }
        classes.add(n);
        return true;
      },
      contains: (n: string) => classes.has(n),
    },
    setAttribute: (k: string, v: unknown) => attrs.set(String(k), String(v)),
    getAttribute: (k: string) => (attrs.has(String(k)) ? attrs.get(String(k)) : null),
    removeAttribute: (k: string) => attrs.delete(String(k)),
    hasAttribute: (k: string) => attrs.has(String(k)),
    appendChild: (child: unknown) => { children.push(child); return child; },
    append: (...items: unknown[]) => { children.push(...items); },
    prepend: (...items: unknown[]) => { children.unshift(...items); },
    removeChild: (child: unknown) => {
      const i = children.indexOf(child);
      if (i >= 0) children.splice(i, 1);
      return child;
    },
    replaceChildren: (...items: unknown[]) => { children.length = 0; children.push(...items); },
    remove: () => undefined,
    focus: () => undefined,
    blur: () => undefined,
    click: () => {
      const cbs = listeners.get('click') || [];
      cbs.forEach((cb) => cb({ preventDefault: () => undefined, stopPropagation: () => undefined, target: el, currentTarget: el }));
    },
    addEventListener: (type: string, cb: (...args: unknown[]) => void) => {
      if (typeof cb !== 'function') return;
      const list = listeners.get(type) || [];
      list.push(cb);
      listeners.set(type, list);
    },
    removeEventListener: (type: string, cb: (...args: unknown[]) => void) => {
      const list = listeners.get(type);
      if (!list) return;
      const i = list.indexOf(cb);
      if (i >= 0) list.splice(i, 1);
    },
    dispatchEvent: () => true,
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 100, bottom: 40, width: 100, height: 40 }),
    getContext: () => ({
      save: () => undefined,
      restore: () => undefined,
      clearRect: () => undefined,
      fillRect: () => undefined,
      strokeRect: () => undefined,
      beginPath: () => undefined,
      closePath: () => undefined,
      moveTo: () => undefined,
      lineTo: () => undefined,
      arc: () => undefined,
      fill: () => undefined,
      stroke: () => undefined,
      fillText: () => undefined,
      createLinearGradient: () => ({ addColorStop: () => undefined }),
      createRadialGradient: () => ({ addColorStop: () => undefined }),
    }),
  };
  return el;
}

/**
 * Executes JS workspace files inside a tightly restricted Node `vm` context:
 * - null-prototype global object with NO access to process, require, fs, network, or Buffer
 * - dynamic eval / Function / WASM code generation disabled
 * - hard execution timeout (default 350ms)
 * - safe DOM shim seeded with actual `id="..."` attributes from project HTML
 */
export function runInCrtsSandbox(
  files: CrtsFile[],
  options?: { timeoutMs?: number; extraTestScript?: string }
): CrtsRunResult {
  const start = Date.now();
  const timeoutMs = Math.max(50, Math.min(1000, options?.timeoutMs ?? DEFAULT_TIMEOUT_MS));
  const stdout: string[] = [];
  const stderr: string[] = [];
  const executedFiles: string[] = [];

  const pushLog = (arr: string[], args: unknown[]) => {
    if (arr.length >= MAX_LOG_LINES) return;
    arr.push(args.map(truncate).join(' ').slice(0, MAX_LINE_LEN));
  };

  const jsFiles = files.filter((f) => {
    const lower = f.path.toLowerCase();
    return lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs');
  });

  if (jsFiles.length === 0 && !options?.extraTestScript) {
    return {
      passed: true,
      durationMs: Date.now() - start,
      executedFiles: [],
      stdout: ['No JavaScript files to execute.'],
      stderr: [],
      checkedIdsCount: 0,
    };
  }

  const htmlIds = extractHtmlIds(files);
  const domElements = new Map<string, Record<string, unknown>>();
  for (const id of htmlIds) {
    domElements.set(id, createMockElement('div', id));
  }

  const storageMap = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => (storageMap.has(String(k)) ? storageMap.get(String(k))! : null),
    setItem: (k: string, v: unknown) => {
      if (storageMap.size < 200) storageMap.set(String(k), String(v).slice(0, 8000));
    },
    removeItem: (k: string) => { storageMap.delete(String(k)); },
    clear: () => { storageMap.clear(); },
    key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
    get length() { return storageMap.size; },
  };

  const domReadyListeners: Array<() => void> = [];
  const docBody = createMockElement('body');
  const docHead = createMockElement('head');
  const docElement = createMockElement('html');

  const resolveSelector = (sel: string): Record<string, unknown> | null => {
    if (typeof sel !== 'string') return null;
    const trimmed = sel.trim();
    if (trimmed.startsWith('#') && /^#[\w:-]+$/.test(trimmed)) {
      return domElements.get(trimmed.slice(1)) || null;
    }
    if (trimmed === 'body') return docBody;
    if (trimmed === 'head') return docHead;
    if (trimmed === 'html') return docElement;
    // Unknown class/attribute selectors safely return null unless matched
    return null;
  };

  const mockDocument = {
    readyState: 'complete',
    body: docBody,
    head: docHead,
    documentElement: docElement,
    title: 'CRTS Sandbox',
    getElementById: (id: string) => domElements.get(String(id)) || null,
    querySelector: (sel: string) => resolveSelector(sel),
    querySelectorAll: (sel: string) => {
      const hit = resolveSelector(sel);
      return hit ? [hit] : [];
    },
    createElement: (tag: string) => createMockElement(String(tag || 'div')),
    createDocumentFragment: () => createMockElement('fragment'),
    createTextNode: (text: string) => ({ textContent: String(text || '') }),
    addEventListener: (type: string, cb: () => void) => {
      if (type === 'DOMContentLoaded' && typeof cb === 'function') domReadyListeners.push(cb);
    },
    removeEventListener: () => undefined,
  };

  const safeConsole = Object.freeze({
    log: (...args: unknown[]) => pushLog(stdout, args),
    info: (...args: unknown[]) => pushLog(stdout, args),
    debug: (...args: unknown[]) => pushLog(stdout, args),
    warn: (...args: unknown[]) => pushLog(stderr, args),
    error: (...args: unknown[]) => pushLog(stderr, args),
    assert: (cond: unknown, ...args: unknown[]) => {
      if (!cond) pushLog(stderr, ['Assertion failed:', ...args]);
    },
  });

  const sandboxObj: Record<string, unknown> = Object.create(null);
  sandboxObj.console = safeConsole;
  sandboxObj.document = mockDocument;
  sandboxObj.localStorage = mockStorage;
  sandboxObj.sessionStorage = mockStorage;
  sandboxObj.location = Object.freeze({ href: 'https://sandbox.local/', pathname: '/', search: '', hash: '' });
  sandboxObj.navigator = Object.freeze({ userAgent: 'CRTS-Sandbox/1.0', language: 'en-US' });
  sandboxObj.matchMedia = () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined });
  sandboxObj.requestAnimationFrame = () => 0;
  sandboxObj.cancelAnimationFrame = () => undefined;
  sandboxObj.setTimeout = () => 0;
  sandboxObj.clearTimeout = () => undefined;
  sandboxObj.setInterval = () => 0;
  sandboxObj.clearInterval = () => undefined;
  sandboxObj.addEventListener = () => undefined;
  sandboxObj.removeEventListener = () => undefined;
  sandboxObj.alert = (...args: unknown[]) => pushLog(stdout, ['[alert]', ...args]);
  sandboxObj.confirm = () => false;
  sandboxObj.prompt = () => null;
  sandboxObj.crypto = Object.freeze({
    randomUUID: () => '00000000-0000-4000-8000-000000000000',
  });
  sandboxObj.Math = Math;
  sandboxObj.Date = Date;
  sandboxObj.JSON = JSON;
  sandboxObj.Array = Array;
  sandboxObj.Object = Object;
  sandboxObj.String = String;
  sandboxObj.Number = Number;
  sandboxObj.Boolean = Boolean;
  sandboxObj.RegExp = RegExp;
  sandboxObj.Map = Map;
  sandboxObj.Set = Set;
  sandboxObj.WeakMap = WeakMap;
  sandboxObj.WeakSet = WeakSet;
  sandboxObj.Symbol = Symbol;
  sandboxObj.Promise = Promise;
  sandboxObj.Error = Error;
  sandboxObj.TypeError = TypeError;
  sandboxObj.RangeError = RangeError;
  sandboxObj.SyntaxError = SyntaxError;
  sandboxObj.URLSearchParams = URLSearchParams;
  sandboxObj.parseInt = parseInt;
  sandboxObj.parseFloat = parseFloat;
  sandboxObj.isNaN = isNaN;
  sandboxObj.isFinite = isFinite;
  sandboxObj.encodeURIComponent = encodeURIComponent;
  sandboxObj.decodeURIComponent = decodeURIComponent;
  sandboxObj.window = sandboxObj;
  sandboxObj.self = sandboxObj;

  const context = vm.createContext(sandboxObj, {
    name: 'CRTS-Sandbox',
    codeGeneration: { strings: false, wasm: false },
  });

  try {
    for (const file of jsFiles) {
      const prepared = prepareJsForVm(file.content);
      const script = new vm.Script(prepared, { filename: file.path });
      script.runInContext(context, { timeout: timeoutMs });
      executedFiles.push(file.path);
    }

    for (const cb of domReadyListeners.slice(0, 8)) {
      cb();
    }

    if (options?.extraTestScript && options.extraTestScript.trim()) {
      const testScript = new vm.Script(prepareJsForVm(options.extraTestScript), {
        filename: '__crts_test__.js',
      });
      testScript.runInContext(context, { timeout: timeoutMs });
      executedFiles.push('__crts_test__.js');
    }

    const hasAssertionErr = stderr.some((line) => line.startsWith('Assertion failed:'));
    return {
      passed: !hasAssertionErr,
      durationMs: Date.now() - start,
      executedFiles,
      stdout,
      stderr,
      ...(hasAssertionErr ? { error: stderr.find((l) => l.startsWith('Assertion failed:')) } : {}),
      checkedIdsCount: htmlIds.length,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    const timedOut = rawMsg.includes('Script execution timed out');
    const cleanMsg = timedOut
      ? `Execution timed out after ${timeoutMs}ms (possible infinite loop).`
      : rawMsg.slice(0, 400);
    stderr.push(cleanMsg);
    return {
      passed: false,
      durationMs: Date.now() - start,
      executedFiles,
      stdout,
      stderr,
      error: cleanMsg,
      timedOut,
      checkedIdsCount: htmlIds.length,
    };
  }
}

export function formatCrtsReportForPrompt(result: CrtsRunResult): string {
  const lines: string[] = [
    `CRTS SANDBOX RESULT: ${result.passed ? 'PASSED' : 'FAILED'} (${result.durationMs}ms, ${result.executedFiles.length} file(s), ${result.checkedIdsCount} HTML ID(s) mocked)`,
  ];
  if (result.error) lines.push(`RUNTIME ERROR: ${result.error}`);
  if (result.stderr.length > 0) {
    lines.push('STDERR:');
    for (const s of result.stderr.slice(-8)) lines.push(`- ${s}`);
  }
  if (result.stdout.length > 0) {
    lines.push('STDOUT:');
    for (const s of result.stdout.slice(-6)) lines.push(`- ${s}`);
  }
  return lines.join('\n');
}
