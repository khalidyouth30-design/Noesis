import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCrtsReportForPrompt, runInCrtsSandbox } from './crtsSandbox.ts';

test('runInCrtsSandbox executes valid browser app.js against mocked HTML IDs and captures stdout', () => {
  const res = runInCrtsSandbox([
    { path: 'index.html', content: '<button id="go">Go</button><div id="out"></div>' },
    {
      path: 'app.js',
      content: `
        const btn = document.getElementById('go');
        const out = document.getElementById('out');
        btn.addEventListener('click', () => { out.textContent = 'Clicked!'; });
        console.log('booted ok', 2 + 2);
        btn.click();
        console.log('state:', out.textContent);
      `,
    },
  ]);

  assert.equal(res.passed, true);
  assert.equal(res.checkedIdsCount, 2);
  assert.ok(res.stdout.some((l) => l.includes('booted ok 4')));
  assert.ok(res.stdout.some((l) => l.includes('state: Clicked!')));
  assert.ok(formatCrtsReportForPrompt(res).includes('PASSED'));
});

test('runInCrtsSandbox catches missing DOM null errors, infinite loops, and blocks host escapes', () => {
  const nullErr = runInCrtsSandbox([
    { path: 'index.html', content: '<div id="app"></div>' },
    { path: 'app.js', content: `document.getElementById('missing').addEventListener('click', () => {});` },
  ]);
  assert.equal(nullErr.passed, false);
  assert.ok(nullErr.error?.includes('TypeError'));

  const loop = runInCrtsSandbox(
    [{ path: 'loop.js', content: 'while (true) {}' }],
    { timeoutMs: 80 }
  );
  assert.equal(loop.passed, false);
  assert.equal(loop.timedOut, true);

  const escape = runInCrtsSandbox([
    { path: 'bad.js', content: 'console.log(typeof process, typeof require); eval("1+1");' },
  ]);
  assert.equal(escape.passed, false);
  assert.ok(escape.stdout.some((l) => l.includes('undefined undefined')));
  assert.ok(escape.error?.includes('EvalError') || escape.error?.includes('Code generation'));
});

test('runInCrtsSandbox fails cleanly on assertion failures', () => {
  const res = runInCrtsSandbox(
    [{ path: 'math.js', content: 'const add = (a, b) => a - b;' }],
    { extraTestScript: 'console.assert(add(2, 3) === 5, "add broken");' }
  );
  assert.equal(res.passed, false);
  assert.ok(res.error?.includes('add broken'));
});
