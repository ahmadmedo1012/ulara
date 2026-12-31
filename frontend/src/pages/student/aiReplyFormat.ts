/**
 * aiReplyFormat.ts — the pure markdown-lite reply formatter (r176c).
 *
 * Free-router models emit markdown routinely (`**bold**`, `#` headings,
 * `-` list lines) even when asked not to; the chat bubbles render RAW
 * text (no markdown pipeline, by design — inert text only, never
 * dangerouslySetInnerHTML). This formatter de-markdowns a reply into
 * render blocks: plain text lines pass verbatim (minus emphasis and
 * heading markers), and runs of leading-`-`/`*` list lines become one
 * list block so RTL bullets read correctly.
 *
 * Pure and dependency-free — a direct DB-free test pin target
 * (tests/unit/aiReplyFormat.test.ts). Rendered ONLY in chat bubbles
 * (ai-chat.css is not extended; the list uses the existing utility
 * classes + spacing tokens).
 */

/** One renderable block of an assistant reply. */
type ReplyBlock =
  | { kind: 'text'; lines: string[] }
  | { kind: 'list'; items: string[] }
  | { kind: 'ordered'; items: { n: number; text: string }[] }
  | { kind: 'quote'; lines: string[] }
  | { kind: 'rule' }
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'table'; head: string[]; rows: string[][] };

/** Strip inline emphasis + heading markers from one line. `**bold**`,
 * `__underline__`, `*em*`/`_em_` pairs collapse to their inner text;
 * 1–6 leading `#`/`##`… heading markers (with their following space),
 * and inline `code` backtick pairs are removed. Everything else passes
 * VERBATIM (no interpretation of links, code fences, or HTML — they
 * render as the inert text they are). */
export function stripInlineMarkdown(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(?<![\p{L}\p{N}_])__(.+?)__(?![\p{L}\p{N}_])/gu, '$1')
    /* Emphasis only at word edges: `student_id` and `2*3*4` are content. */
    .replace(/(?<![\p{L}\p{N}*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\p{L}\p{N}*])/gu, '$1')
    .replace(/(?<![\p{L}\p{N}_])_(?!\s)([^_\n]+?)(?<!\s)_(?![\p{L}\p{N}_])/gu, '$1')
    /* r351 AI-2 follow-up (review finding): the rewritten prompt now
     * allows bounded markdown incl. `code` — the web bubble renders
     * de-marked text (inert, never HTML), so the backtick fences must
     * collapse to their inner text too (the mobile Markdown component
     * renders real code; the two surfaces stay visually consistent:
     * the CODE stays, its markup does not). */
    .replace(/`([^`\n]+?)`/g, '$1');
}

/** A list line: optional leading spaces, then `-` or `*` or `•`, then
 * a space, then content. */
const LIST_LINE = /^\s*(?:[-*•])\s+(.*)$/;
/* One or two digits, so a year that opens a sentence stays prose. */
const ORDERED_LINE = /^\s*(\d{1,2})[.)]\s+(.*)$/;
const QUOTE_LINE = /^\s*>\s?(.*)$/;
const RULE_LINE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;

/* The info line may carry words after the language (```js title="a b"). A
 * backtick in it means inline code, not a fence. */
const FENCE = /^\s*```[ \t]*([^\s`]*)[^`]*$/;
const TABLE_DIVIDER = /^\s*\|?(\s*:?-{3,}:?\s*\|)+(\s*:?-{3,}:?\s*)?$/;

function tableCells(line: string): string[] {
  return line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

/**
 * Split a reply into render blocks: fenced code (verbatim, never
 * de-marked), pipe tables, list runs and text lines. An unclosed fence
 * (mid-stream) is still code. `inline` transforms prose strings; the
 * bubble passes identity and renders inline marks itself.
 */
export function formatReplyBlocks(
  reply: string,
  inline: (line: string) => string = stripInlineMarkdown,
): ReplyBlock[] {
  const blocks: ReplyBlock[] = [];
  let text: string[] = [];
  let items: string[] = [];
  let ordered: { n: number; text: string }[] = [];
  let quote: string[] = [];
  const flushText = () => {
    if (text.length > 0) {
      blocks.push({ kind: 'text', lines: text });
      text = [];
    }
  };
  const flushList = () => {
    if (items.length > 0) {
      blocks.push({ kind: 'list', items });
      items = [];
    }
    if (ordered.length > 0) {
      blocks.push({ kind: 'ordered', items: ordered });
      ordered = [];
    }
    if (quote.length > 0) {
      blocks.push({ kind: 'quote', lines: quote });
      quote = [];
    }
  };
  const lines = reply.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!;
    const fence = FENCE.exec(raw);
    if (fence) {
      flushText();
      flushList();
      const code: string[] = [];
      for (i += 1; i < lines.length && !/^\s*```\s*$/.test(lines[i]!); i += 1) code.push(lines[i]!);
      blocks.push({ kind: 'code', lang: fence[1] ?? '', code: code.join('\n') });
      continue;
    }
    if (raw.includes('|') && TABLE_DIVIDER.test(lines[i + 1] ?? '')) {
      flushText();
      flushList();
      const head = tableCells(raw).map(inline);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i]!.includes('|'); i += 1) rows.push(tableCells(lines[i]!).map(inline));
      i -= 1;
      blocks.push({ kind: 'table', head, rows });
      continue;
    }
    if (RULE_LINE.test(raw)) {
      flushText();
      flushList();
      blocks.push({ kind: 'rule' });
      continue;
    }
    const bullet = LIST_LINE.exec(raw);
    const numbered = ORDERED_LINE.exec(raw);
    const quoted = QUOTE_LINE.exec(raw);
    if (bullet) {
      flushText();
      if (ordered.length > 0 || quote.length > 0) flushList();
      items.push(inline(bullet[1] ?? '').trim());
    } else if (numbered) {
      flushText();
      if (items.length > 0 || quote.length > 0) flushList();
      ordered.push({ n: Number(numbered[1]), text: inline(numbered[2] ?? '').trim() });
    } else if (quoted) {
      flushText();
      if (items.length > 0 || ordered.length > 0) flushList();
      quote.push(inline(quoted[1] ?? ''));
    } else {
      flushList();
      text.push(inline(raw));
    }
  }
  flushText();
  flushList();
  return blocks;
}
