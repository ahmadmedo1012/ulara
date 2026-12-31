/**
 * AiReply — inert rendering of an assistant reply. Every string lands
 * as a React text node (no HTML injection path); links are emitted only
 * for http(s) targets.
 */
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { Icon } from '../Icon';
import { formatReplyBlocks } from '../../pages/student/aiReplyFormat';

/* Code spans first (their content is verbatim), then links, bold and
 * word-edge emphasis, so identifiers and arithmetic are never eaten. */
const INLINE =
  /`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s()]+(?:\([^\s()]*\))?)\)|\*\*(.+?)\*\*|(?<![\p{L}\p{N}_])__(.+?)__(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\p{L}\p{N}*])|(?<![\p{L}\p{N}_])_(?!\s)([^_\n]+?)(?<!\s)_(?![\p{L}\p{N}_])/gu;

function inline(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [, code, label, href, bold, bold2, em, em2] = m;
    const key = m.index;
    if (code !== undefined) out.push(<code key={key} className="ai-code-inline" dir="ltr">{code}</code>);
    else if (href !== undefined) {
      out.push(<a key={key} className="ai-link" href={href} target="_blank" rel="noopener noreferrer">{label}</a>);
    } else if (bold !== undefined || bold2 !== undefined) out.push(<strong key={key}>{inline(bold ?? bold2 ?? '')}</strong>);
    else out.push(<em key={key}>{inline(em ?? em2 ?? '')}</em>);
    last = m.index + m[0].length;
  }
  if (last === 0) return text;
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);
  const copy = () => {
    navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopied(true);
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };
  return (
    <div className="ai-code">
      <div className="ai-code-head">
        <span className="ai-code-lang" dir="ltr">{lang || 'code'}</span>
        <button type="button" className="ai-msg-action" onClick={copy}>
          <Icon icon={copied ? Check : Copy} size={16} />
          {copied ? 'تم نسخ الشيفرة' : 'نسخ الشيفرة'}
        </button>
      </div>
      <pre className="ai-code-body" dir="ltr" tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

const HEADING = /^#{1,6}\s+/;

/* Memoised: every streamed token re-renders the transcript, and only the
 * growing bubble has new text to parse. */
export const AiReply = memo(function AiReply({ text }: { text: string }) {
  return (
    <>
      {formatReplyBlocks(text, (line) => line).map((block, i) => {
        if (block.kind === 'code') return <CodeBlock key={i} lang={block.lang} code={block.code} />;
        if (block.kind === 'table') {
          return (
            <div key={i} className="ai-table-wrap" tabIndex={0} role="region" aria-label="جدول في الردّ">
              <table className="ai-table">
                <thead>
                  <tr>{block.head.map((c, j) => <th key={j} scope="col">{inline(c)}</th>)}</tr>
                </thead>
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={r}>{row.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.kind === 'list') {
          return (
            <ul key={i} className="r305ai-list">
              {block.items.map((item, j) => <li key={j} dir="auto">{inline(item)}</li>)}
            </ul>
          );
        }
        if (block.kind === 'ordered') {
          /* `value` keeps the model's own numbering across split runs. */
          return (
            <ol key={i} className="r305ai-list ai-ordered">
              {block.items.map((item, j) => <li key={j} value={item.n} dir="auto">{inline(item.text)}</li>)}
            </ol>
          );
        }
        if (block.kind === 'quote') {
          return (
            <blockquote key={i} className="ai-quote">
              {block.lines.map((line, j) => <p key={j} className="r305ai-line" dir="auto">{inline(line)}</p>)}
            </blockquote>
          );
        }
        if (block.kind === 'rule') return <hr key={i} className="ai-rule" />;
        return block.lines.map((line, j) => {
          if (!line.trim()) return <p key={`${i}-${j}`} className="r305ai-line r305ai-line--breath" />;
          const heading = HEADING.test(line);
          return (
            <p key={`${i}-${j}`} className={heading ? 'r305ai-line ai-heading' : 'r305ai-line'} dir="auto">
              {inline(line.replace(HEADING, ''))}
            </p>
          );
        });
      })}
    </>
  );
});
