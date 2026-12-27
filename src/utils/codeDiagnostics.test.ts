import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeProjectFiles,
  checkCssBraces,
  checkDomIdMismatches,
  checkHtmlAssetLinks,
  checkJavaScriptSyntax,
  checkPlaceholders,
  extractJsonFromModelOutput,
  formatDiagnosticsForPrompt,
  mergeProposedEdits,
} from './codeDiagnostics.ts';

test('extractJsonFromModelOutput parses raw, fenced, prose-wrapped, and trailing-comma JSON', () => {
  assert.deepEqual(extractJsonFromModelOutput('{"explanation":"ok","edits":[]}'), {
    explanation: 'ok',
    edits: [],
  });

  const fenced = 'Here is the plan:\n```json\n{"explanation":"done","edits":[{"path":"app.js","content":"const x = 1;"}]}\n```';
  const parsedFenced = extractJsonFromModelOutput(fenced);
  assert.equal(parsedFenced.explanation, 'done');
  assert.ok(Array.isArray(parsedFenced.edits));

  const trailing = 'Output: {"explanation":"fixed","edits":[],} Hope this helps!';
  assert.deepEqual(extractJsonFromModelOutput(trailing), {
    explanation: 'fixed',
    edits: [],
  });

  assert.throws(() => extractJsonFromModelOutput('no json here at all'));
});

test('checkJavaScriptSyntax catches broken JS and accepts valid JS including ES imports and top-level await', () => {
  assert.equal(checkJavaScriptSyntax('const a = 1; function add(x, y) { return x + y; }', 'app.js').length, 0);
  assert.equal(
    checkJavaScriptSyntax('import { foo } from "./foo.js";\nexport function run() { return foo(); }', 'mod.js').length,
    0
  );
  assert.equal(
    checkJavaScriptSyntax('const data = await fetch("/api/ping"); console.log(data);', 'async.js').length,
    0
  );

  const broken = checkJavaScriptSyntax('const a = 1;\nfunction boom( {\n  return 2;\n}', 'broken.js');
  assert.equal(broken.length, 1);
  assert.equal(broken[0].severity, 'error');
  assert.equal(broken[0].code, 'js-syntax');
});

test('checkCssBraces catches unclosed blocks, extra closing braces, and ignores comments/strings', () => {
  assert.equal(
    checkCssBraces('/* } ignored { */\n.card::after { content: "}"; color: red; }', 'styles.css').length,
    0
  );

  const unclosed = checkCssBraces('.btn {\n  color: white;\n', 'styles.css');
  assert.equal(unclosed.length, 1);
  assert.equal(unclosed[0].severity, 'error');

  const extra = checkCssBraces('.btn { color: red; }\n}', 'styles.css');
  assert.equal(extra.length, 1);
  assert.equal(extra[0].severity, 'error');
});

test('checkPlaceholders detects lazy stubs and truncated comments', () => {
  assert.equal(checkPlaceholders('// Clean helper\nconst sum = (a, b) => a + b;', 'app.js').length, 0);

  const stub = checkPlaceholders('function init() {\n  // ... rest unchanged\n}', 'app.js');
  assert.equal(stub.length, 1);
  assert.equal(stub[0].code, 'placeholder');

  const todo = checkPlaceholders('// TODO: implement save logic', 'app.js');
  assert.equal(todo.length, 1);
});

test('checkDomIdMismatches flags missing IDs while honoring HTML templates and dynamic assignments', () => {
  const files = [
    { path: 'index.html', content: '<div id="app"></div><button id="saveBtn">Save</button>' },
    {
      path: 'app.js',
      content: [
        'const app = document.getElementById("app");',
        'app.innerHTML = `<span id="badge">0</span>`;',
        'document.getElementById("saveBtn").addEventListener("click", () => {});',
        'document.getElementById("badge").textContent = "1";',
        'const dyn = document.createElement("div"); dyn.id = "toast";',
        'document.getElementById("toast");',
        'document.querySelector("#missingCounter").textContent = "2";',
      ].join('\n'),
    },
  ];

  const warnings = checkDomIdMismatches(files);
  assert.equal(warnings.length, 1);
  assert.ok(warnings[0].message.includes('missingCounter'));
});

test('checkHtmlAssetLinks warns only on missing local css/js references', () => {
  const files = [
    {
      path: 'index.html',
      content: [
        '<link rel="stylesheet" href="./styles.css" />',
        '<link rel="stylesheet" href="https://cdn.example.com/lib.css" />',
        '<script src="app.js"></script>',
        '<script src="missing.js"></script>',
      ].join('\n'),
    },
    { path: 'styles.css', content: 'body { margin: 0; }' },
    { path: 'app.js', content: 'console.log("ok");' },
  ];

  const warnings = checkHtmlAssetLinks(files);
  assert.equal(warnings.length, 1);
  assert.ok(warnings[0].message.includes('missing.js'));
});

test('mergeProposedEdits, analyzeProjectFiles, and formatDiagnosticsForPrompt work end-to-end', () => {
  const base = [
    { path: 'index.html', content: '<div id="root"></div><script src="app.js"></script>' },
    { path: 'app.js', content: 'const root = document.getElementById("root");' },
  ];

  const cleanReport = analyzeProjectFiles(base);
  assert.equal(cleanReport.errors.length, 0);
  assert.equal(cleanReport.warnings.length, 0);
  assert.equal(cleanReport.score, 100);

  const mergedBroken = mergeProposedEdits(base, [
    { path: 'app.js', action: 'update', content: 'const x = (;\n// ... rest unchanged' },
  ]);
  const brokenReport = analyzeProjectFiles(mergedBroken);
  assert.ok(brokenReport.errors.length >= 1);
  assert.equal(brokenReport.hasPlaceholders, true);
  assert.ok(brokenReport.score < 80);

  const brief = formatDiagnosticsForPrompt(brokenReport, ['TypeError: Cannot read properties of null']);
  assert.ok(brief.includes('LIVE RUNTIME CONSOLE ERRORS'));
  assert.ok(brief.includes('TypeError'));
  assert.ok(brief.includes('STATIC CODE DIAGNOSTICS'));
});
