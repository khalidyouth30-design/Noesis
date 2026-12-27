export interface MinimalCodeFile {
  path: string;
  content: string;
  language?: string;
  pendingContent?: string;
}

export interface MinimalCodeEdit {
  path: string;
  action?: 'create' | 'update';
  summary?: string;
  content: string;
}

export interface CodeDiagnostic {
  id: string;
  path: string;
  severity: 'error' | 'warning';
  code:
    | 'js-syntax'
    | 'css-braces'
    | 'placeholder'
    | 'dom-id'
    | 'missing-asset'
    | 'empty-file';
  line?: number;
  message: string;
}

export interface ProjectDiagnosticsReport {
  errors: CodeDiagnostic[];
  warnings: CodeDiagnostic[];
  hasPlaceholders: boolean;
  score: number;
  summary: string;
}

const PLACEHOLDER_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  {
    regex: /\/\/\s*\.{2,}\s*(?:rest|existing|remaining|unchanged|same|code|previous|more)/i,
    label: 'Truncated code placeholder comment',
  },
  {
    regex: /\/\*\s*\.{2,}\s*(?:rest|existing|remaining|unchanged|same|code|more)/i,
    label: 'Truncated block placeholder comment',
  },
  {
    regex: /<!--\s*\.{2,}\s*(?:rest|existing|remaining|unchanged|same|more)/i,
    label: 'Truncated HTML placeholder comment',
  },
  {
    regex: /(?:\/\/|\/\*|<!--)\s*TODO\s*:\s*implement\b/i,
    label: 'Unfinished TODO: implement stub',
  },
  {
    regex: /\bPLACEHOLDER_CODE\b/,
    label: 'Placeholder marker found',
  },
];

function stripSingleLineCommentsKeepingLines(source: string): string {
  return source
    .split('\n')
    .map((line) => line)
    .join('\n');
}

function getLineNumberFromIndex(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

/**
 * Strips leading/trailing markdown code fences or explanatory prose and parses
 * the outermost JSON object emitted by an LLM.
 */
export function extractJsonFromModelOutput(raw: string): Record<string, unknown> {
  if (!raw || typeof raw !== 'string') return {};
  let text = raw.trim();
  if (!text) return {};

  // Try direct parse first for the fast happy path
  try {
    const direct = JSON.parse(text);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fall through to resilient extraction
  }

  // Strip fenced ```json ... ``` blocks
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
    try {
      const fenced = JSON.parse(text);
      if (fenced && typeof fenced === 'object' && !Array.isArray(fenced)) {
        return fenced as Record<string, unknown>;
      }
    } catch {
      // Keep trying with outermost braces
    }
  }

  // Slice outermost { ... }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const candidate = text.slice(firstBrace, lastBrace + 1);
    try {
      const sliced = JSON.parse(candidate);
      if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
        return sliced as Record<string, unknown>;
      }
    } catch {
      // Attempt safe trailing-comma removal outside string literals
      const cleaned = stripTrailingCommasOutsideStrings(candidate);
      const repaired = JSON.parse(cleaned);
      if (repaired && typeof repaired === 'object' && !Array.isArray(repaired)) {
        return repaired as Record<string, unknown>;
      }
    }
  }

  throw new SyntaxError('Could not parse JSON object from model output.');
}

function stripTrailingCommasOutsideStrings(input: string): string {
  let out = '';
  let inString = false;
  let escape = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inString) {
      out += ch;
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === ',') {
      let j = i + 1;
      while (j < input.length && /\s/.test(input[j])) j += 1;
      if (input[j] === '}' || input[j] === ']') {
        continue;
      }
    }

    out += ch;
  }

  return out;
}

/**
 * Neutralizes ES module import/export syntax line-by-line (preserving line counts)
 * so standard `new Function(...)` can validate JS syntax in both Node and browsers.
 */
function prepareJsForSyntaxCheck(code: string): string {
  return code
    .replace(/^(\s*)import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?/gm, (m, indent: string) =>
      `${indent}${m.replace(/[^\n]/g, ' ')}`
    )
    .replace(/^(\s*)import\s+['"][^'"]+['"]\s*;?/gm, (m, indent: string) =>
      `${indent}${m.replace(/[^\n]/g, ' ')}`
    )
    .replace(/^(\s*)export\s+default\s+/gm, '$1/*exp*/ ')
    .replace(/^(\s*)export\s+(?=(?:async\s+)?function|const|let|var|class)\b/gm, '$1/*exp*/ ')
    .replace(/^(\s*)export\s*\{[^}]*\}\s*;?/gm, (m, indent: string) =>
      `${indent}${m.replace(/[^\n]/g, ' ')}`
    );
}

export function checkJavaScriptSyntax(code: string, path = 'app.js'): CodeDiagnostic[] {
  if (!code || !code.trim()) return [];
  const prepared = prepareJsForSyntaxCheck(stripSingleLineCommentsKeepingLines(code));

  try {
    // eslint-disable-next-line no-new-func
    new Function(prepared);
    return [];
  } catch (err) {
    // Retry wrapped as async function to tolerate top-level await
    try {
      // eslint-disable-next-line no-new-func
      new Function(`return (async function(){\n${prepared}\n});`);
      return [];
    } catch {
      const msg = err instanceof Error ? err.message : 'Invalid JavaScript syntax';
      const lineMatch = msg.match(/line\s+(\d+)/i);
      let line = lineMatch ? Number(lineMatch[1]) : undefined;
      if (!line && err instanceof Error && err.stack) {
        const stackMatch = err.stack.match(/<anonymous>:(\d+):/);
        if (stackMatch) {
          // `new Function` prepends 2 header lines in V8 (`function anonymous(\n) {\n`)
          const parsedLine = Number(stackMatch[1]) - 2;
          if (parsedLine >= 1) line = parsedLine;
        }
      }
      return [
        {
          id: `${path}:js-syntax:${line ?? 0}`,
          path,
          severity: 'error',
          code: 'js-syntax',
          line,
          message: `JS syntax error: ${msg}`,
        },
      ];
    }
  }
}

export function checkCssBraces(code: string, path = 'styles.css'): CodeDiagnostic[] {
  if (!code || !code.trim()) return [];
  const issues: CodeDiagnostic[] = [];
  let depth = 0;
  let line = 1;
  let inComment = false;
  let quote: '"' | "'" | null = null;
  let escape = false;
  let lastOpenLine = 1;

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const next = code[i + 1];

    if (ch === '\n') line += 1;

    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }

    if (quote) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      inComment = true;
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }

    if (ch === '{') {
      if (depth === 0) lastOpenLine = line;
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth < 0) {
        issues.push({
          id: `${path}:css-extra:${line}`,
          path,
          severity: 'error',
          code: 'css-braces',
          line,
          message: `Unexpected closing brace "}" in CSS around line ${line}.`,
        });
        depth = 0;
      }
    }
  }

  if (inComment) {
    issues.push({
      id: `${path}:css-comment:${line}`,
      path,
      severity: 'error',
      code: 'css-braces',
      line,
      message: 'Unclosed CSS comment "/*" detected.',
    });
  }

  if (depth > 0) {
    issues.push({
      id: `${path}:css-unclosed:${lastOpenLine}`,
      path,
      severity: 'error',
      code: 'css-braces',
      line: lastOpenLine,
      message: `Unclosed CSS block (${depth} missing "}"), starting near line ${lastOpenLine}.`,
    });
  }

  return issues;
}

export function checkPlaceholders(code: string, path = 'file'): CodeDiagnostic[] {
  if (!code) return [];
  const issues: CodeDiagnostic[] = [];
  for (const pattern of PLACEHOLDER_PATTERNS) {
    const match = pattern.regex.exec(code);
    if (match) {
      const line = getLineNumberFromIndex(code, match.index);
      issues.push({
        id: `${path}:placeholder:${line}:${pattern.label}`,
        path,
        severity: 'warning',
        code: 'placeholder',
        line,
        message: `${pattern.label}: "${match[0].trim().slice(0, 60)}"`,
      });
    }
  }
  return issues;
}

function collectDeclaredIds(files: MinimalCodeFile[]): Set<string> {
  const ids = new Set<string>();
  const idRegex = /\bid\s*=\s*["']([a-zA-Z][\w:-]*)["']/g;
  for (const f of files) {
    const lower = f.path.toLowerCase();
    if (!lower.endsWith('.html') && !lower.endsWith('.js') && !lower.endsWith('.mjs')) continue;
    const text = f.pendingContent ?? f.content;
    let m: RegExpExecArray | null;
    idRegex.lastIndex = 0;
    while ((m = idRegex.exec(text)) !== null) {
      ids.add(m[1]);
    }
  }
  return ids;
}

export function checkDomIdMismatches(files: MinimalCodeFile[]): CodeDiagnostic[] {
  const htmlFiles = files.filter((f) => f.path.toLowerCase().endsWith('.html'));
  if (htmlFiles.length === 0) return [];

  const declaredIds = collectDeclaredIds(files);
  const warnings: CodeDiagnostic[] = [];
  const seen = new Set<string>();

  const refPatterns = [
    /getElementById\(\s*['"]([a-zA-Z][\w:-]*)['"]\s*\)/g,
    /querySelector\(\s*['"]#([a-zA-Z][\w:-]*)['"]\s*\)/g,
  ];

  for (const f of files) {
    const lower = f.path.toLowerCase();
    if (!lower.endsWith('.js') && !lower.endsWith('.mjs')) continue;
    const text = f.pendingContent ?? f.content;

    for (const re of refPatterns) {
      let m: RegExpExecArray | null;
      re.lastIndex = 0;
      while ((m = re.exec(text)) !== null) {
        const refId = m[1];
        if (declaredIds.has(refId)) continue;
        // Skip if code also creates this id dynamically via `.id = 'foo'` or `setAttribute('id', 'foo')`
        if (
          text.includes(`.id = '${refId}'`) ||
          text.includes(`.id = "${refId}"`) ||
          text.includes(`'id', '${refId}'`) ||
          text.includes(`"id", "${refId}"`)
        ) {
          continue;
        }
        const key = `${f.path}:${refId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const line = getLineNumberFromIndex(text, m.index);
        warnings.push({
          id: `${f.path}:dom-id:${refId}`,
          path: f.path,
          severity: 'warning',
          code: 'dom-id',
          line,
          message: `DOM element "#${refId}" is queried but no matching id="${refId}" was found in HTML/templates.`,
        });
      }
    }
  }

  return warnings;
}

export function checkHtmlAssetLinks(files: MinimalCodeFile[]): CodeDiagnostic[] {
  const existingPaths = new Set(files.map((f) => f.path.replace(/^\.\//, '').replace(/^\/+/, '').toLowerCase()));
  const warnings: CodeDiagnostic[] = [];

  for (const f of files) {
    if (!f.path.toLowerCase().endsWith('.html')) continue;
    const html = f.pendingContent ?? f.content;

    const attrPatterns = [
      { regex: /<script[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, kind: 'script' },
      { regex: /<link[^>]*\bhref=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi, kind: 'stylesheet' },
    ];

    for (const pat of attrPatterns) {
      let m: RegExpExecArray | null;
      pat.regex.lastIndex = 0;
      while ((m = pat.regex.exec(html)) !== null) {
        const rawHref = m[1].trim();
        if (/^(?:https?:|\/\/|data:|blob:)/i.test(rawHref)) continue;
        const cleanHref = rawHref.split('?')[0].split('#')[0].replace(/^\.\//, '').replace(/^\/+/, '');
        if (!cleanHref) continue;
        if (!existingPaths.has(cleanHref.toLowerCase())) {
          const line = getLineNumberFromIndex(html, m.index);
          warnings.push({
            id: `${f.path}:missing:${cleanHref}`,
            path: f.path,
            severity: 'warning',
            code: 'missing-asset',
            line,
            message: `Referenced ${pat.kind} "${cleanHref}" is missing from the project files.`,
          });
        }
      }
    }
  }

  return warnings;
}

export function mergeProposedEdits(
  baseFiles: MinimalCodeFile[],
  edits: MinimalCodeEdit[]
): MinimalCodeFile[] {
  const map = new Map<string, MinimalCodeFile>();
  for (const f of baseFiles) {
    const clean = f.path.trim().replace(/^\/+/, '');
    if (!clean) continue;
    map.set(clean, { path: clean, content: f.content, language: f.language });
  }
  for (const edit of edits) {
    const clean = edit.path.trim().replace(/^\/+/, '');
    if (!clean) continue;
    map.set(clean, { path: clean, content: edit.content });
  }
  return Array.from(map.values());
}

export function analyzeProjectFiles(files: MinimalCodeFile[]): ProjectDiagnosticsReport {
  const errors: CodeDiagnostic[] = [];
  const warnings: CodeDiagnostic[] = [];
  let hasPlaceholders = false;

  for (const file of files) {
    const content = file.pendingContent ?? file.content;
    const lower = file.path.toLowerCase();

    if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) {
      errors.push(...checkJavaScriptSyntax(content, file.path));
    } else if (lower.endsWith('.css')) {
      errors.push(...checkCssBraces(content, file.path));
    }

    const placeholders = checkPlaceholders(content, file.path);
    if (placeholders.length > 0) {
      hasPlaceholders = true;
      warnings.push(...placeholders);
    }
  }

  warnings.push(...checkDomIdMismatches(files));
  warnings.push(...checkHtmlAssetLinks(files));

  const penalty = errors.length * 24 + warnings.length * 6 + (hasPlaceholders ? 10 : 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));

  const summary =
    errors.length === 0 && warnings.length === 0
      ? 'Clean — no syntax or wiring issues detected.'
      : [
          errors.length > 0 ? `${errors.length} error${errors.length === 1 ? '' : 's'}` : '',
          warnings.length > 0 ? `${warnings.length} warning${warnings.length === 1 ? '' : 's'}` : '',
        ]
          .filter(Boolean)
          .join(', ');

  return {
    errors,
    warnings,
    hasPlaceholders,
    score,
    summary,
  };
}

export function formatDiagnosticsForPrompt(
  report: ProjectDiagnosticsReport | null,
  consoleErrors: string[] = []
): string {
  const lines: string[] = [];

  if (consoleErrors.length > 0) {
    lines.push('LIVE RUNTIME CONSOLE ERRORS:');
    for (const err of consoleErrors.slice(-8)) {
      lines.push(`- ${err.trim().slice(0, 320)}`);
    }
  }

  if (report && (report.errors.length > 0 || report.warnings.length > 0)) {
    if (lines.length > 0) lines.push('');
    lines.push('STATIC CODE DIAGNOSTICS:');
    for (const item of [...report.errors, ...report.warnings].slice(0, 16)) {
      const loc = item.line ? `:${item.line}` : '';
      lines.push(`- [${item.severity.toUpperCase()}] ${item.path}${loc} — ${item.message}`);
    }
  }

  return lines.join('\n');
}
