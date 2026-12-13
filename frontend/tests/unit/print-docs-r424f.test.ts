/* r424-F6 — the paper-kit print stylesheet's pagination contract,
 * pinned on disk (the fs pattern of r162 Part B). The transcript
 * table must repeat its head, keep the summary row with its rows,
 * and never orphan the document head or a short footer run. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../src/styles/paper/print-docs.css',
  ),
  'utf8',
);

function printBlock(): string {
  const start = css.indexOf('@media print');
  expect(start).toBeGreaterThan(-1);
  return css.slice(start);
}

describe('print-docs pagination (r424-F6)', () => {
  it('repeats the table head and seats the summary as a footer group', () => {
    const block = printBlock();
    expect(block).toContain('.pdoc-table thead { display: table-header-group; }');
    expect(block).toContain('.pdoc-table tfoot { display: table-footer-group; }');
  });

  it('keeps rows whole and the summary row with its table', () => {
    const block = printBlock();
    expect(block).toContain('.pdoc-table tr { break-inside: avoid; }');
    expect(block).toContain('.pdoc-table tfoot tr { break-before: avoid; }');
  });

  it('never orphans the document head from its table', () => {
    const block = printBlock();
    expect(block).toContain('.pdoc-head { break-after: avoid; }');
  });

  it('holds at least two footer lines against a short widow/orphan', () => {
    const block = printBlock();
    expect(block).toContain('.pdoc-foot p { orphans: 2; widows: 2; }');
  });
});
