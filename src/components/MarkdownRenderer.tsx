import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { parseInlineMarkdown, parseMarkdownBlocks, type InlineToken } from '../utils/markdown';

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="my-3 rounded-lg border border-[var(--border-hairline)] bg-[#14181d] text-[#e6edf3] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10 bg-white/[0.03]">
        <span className="font-mono text-xs text-neutral-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Code copied' : 'Copy code'}
          className="inline-flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white transition-colors px-2 py-1 rounded hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineTokens(tokens: InlineToken[], keyPrefix: string): ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-[var(--text-primary)]">
            {renderInlineTokens(token.children, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {renderInlineTokens(token.children, key)}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            className="font-mono text-[0.875em] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-hairline)]"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--accent-text)] underline decoration-[var(--accent-text)]/40 underline-offset-2 hover:decoration-[var(--accent-text)] transition-colors"
          >
            {token.text}
          </a>
        );
      case 'text':
      default:
        return token.value;
    }
  });
}

function InlineText({ text, keyPrefix }: { text: string; keyPrefix: string }) {
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, i) => (
        <span key={`${keyPrefix}-l-${i}`}>
          {renderInlineTokens(parseInlineMarkdown(line), `${keyPrefix}-l-${i}`)}
          {i < lines.length - 1 && <br />}
        </span>
      ))}
    </>
  );
}

export function MarkdownRenderer({ content }: { content: string }) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-3 text-[15px] leading-[1.68] text-[var(--text-primary)] max-w-[74ch]">
      {blocks.map((block, index) => {
        const key = `b-${index}`;
        switch (block.type) {
          case 'heading': {
            const cls =
              block.level === 1
                ? 'font-display text-xl font-semibold mt-5 mb-2 tracking-tight'
                : block.level === 2
                  ? 'font-display text-lg font-semibold mt-4 mb-1.5 tracking-tight'
                  : block.level === 3
                    ? 'font-display text-base font-semibold mt-3.5 mb-1'
                    : 'text-sm font-semibold mt-3 mb-1';
            return (
              <div key={key} className={cls}>
                <InlineText text={block.text} keyPrefix={key} />
              </div>
            );
          }
          case 'code':
            return <CodeBlock key={key} language={block.language} code={block.code} />;
          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="rounded-lg bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] px-4 py-3 text-[var(--text-secondary)] text-sm space-y-1"
              >
                {block.lines.map((line, li) => (
                  <p key={`${key}-q-${li}`}>
                    <InlineText text={line} keyPrefix={`${key}-q-${li}`} />
                  </p>
                ))}
              </blockquote>
            );
          case 'list':
            if (block.ordered) {
              return (
                <ol key={key} className="list-decimal pl-6 space-y-1.5 marker:text-[var(--text-muted)] marker:tabular-nums">
                  {block.items.map((item, li) => (
                    <li key={`${key}-o-${li}`} className="pl-1">
                      <InlineText text={item} keyPrefix={`${key}-o-${li}`} />
                    </li>
                  ))}
                </ol>
              );
            }
            return (
              <ul key={key} className="list-disc pl-6 space-y-1.5 marker:text-[var(--text-muted)]">
                {block.items.map((item, li) => (
                  <li key={`${key}-u-${li}`} className="pl-1">
                    <InlineText text={item} keyPrefix={`${key}-u-${li}`} />
                  </li>
                ))}
              </ul>
            );
          case 'table':
            return (
              <div
                key={key}
                className="my-3 overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
              >
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60">
                      {block.headers.map((header, hi) => (
                        <th
                          key={`${key}-h-${hi}`}
                          className="px-3.5 py-2.5 text-left font-semibold text-[var(--text-primary)] whitespace-nowrap"
                        >
                          <InlineText text={header} keyPrefix={`${key}-h-${hi}`} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, ri) => (
                      <tr
                        key={`${key}-r-${ri}`}
                        className="border-b last:border-b-0 border-[var(--border-hairline)]"
                      >
                        {row.map((cell, ci) => (
                          <td
                            key={`${key}-r-${ri}-c-${ci}`}
                            className="px-3.5 py-2.5 text-[var(--text-secondary)] tabular-nums"
                          >
                            <InlineText text={cell} keyPrefix={`${key}-r-${ri}-c-${ci}`} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'hr':
            return <hr key={key} className="border-t border-[var(--border-hairline)] my-4" />;
          case 'paragraph':
          default:
            return (
              <p key={key} className="text-[var(--text-primary)]">
                <InlineText text={block.text} keyPrefix={key} />
              </p>
            );
        }
      })}
    </div>
  );
}
