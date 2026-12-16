#!/usr/bin/env node
/**
 * r437-hover-guard — wrap PURE :hover rules in @media (hover:hover) and (pointer:fine).
 *
 * Precedent (r436 wave 3): tap-stick ghost retires by loading hover lifts only on
 * fine pointers; selectors that PAIR :hover with :focus/:focus-visible/:focus-within
 * (and :active, scrollbar, autofill pseudo-states) stay as authored — splitting them
 * risks the keyboard focus contract for a marginal gain.
 *
 * Dry run by default: --apply writes the files.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const APPLY = process.argv.includes('--apply');
const ROOT = resolve(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '../..');
const STYLES = join(ROOT, 'frontend/src/styles');

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.css')) out.push(p);
  }
  return out;
}
const files = walk(STYLES).sort();
const GUARD = '@media (hover: hover) and (pointer: fine) {';

/* files where r436 already landed the guard for the same grammar — skip to keep
   the round diff readable (landing r369/r5/exp sheets were wave 3's scope) */
const SKIP_FILES = new Set();

let totalWrapped = 0;
for (const f of files) {
  if (SKIP_FILES.has(relative(STYLES, f))) continue;
  const src = readFileSync(f, 'utf8');
  if (!/:hover/.test(src)) continue;

  /* strip comments for analysis, keep index mapping via a masked copy */
  const masked = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));

  /* every @media range (any kind) — rules inside stay untouched */
  const mediaRanges = [];
  for (const m of masked.matchAll(/@media[^{]*\{/g)) {
    let depth = 1, i = m.index + m[0].length;
    while (i < masked.length && depth > 0) { if (masked[i] === '{') depth++; else if (masked[i] === '}') depth--; i++; }
    mediaRanges.push([m.index, i]);
  }
  const inAnyMedia = (pos) => mediaRanges.some(([a, b]) => pos >= a && pos < b);

  /* every rule with a selector containing :hover */
  const out = [];
  let last = 0;
  let wrapped = 0;
  for (const m of masked.matchAll(/(?:^|\}|;)\s*([^{};]*?:hover[^{};]*?)\{([^{}]*)\}/g)) {
    const selStart = m.index + m[0].indexOf(m[1]);
    const sel = m[1].trim();
    const body = m[2];
    /* the purity contract */
    if (/:focus|:active|:autofill|::-webkit-scrollbar|:focus-within/.test(sel)) continue;
    if (inAnyMedia(selStart)) continue;
    const keepFrom = Math.max(last, m.index + m[0].indexOf(m[1]));
    /* slice from the selector's true start (after the ^/}/; anchor) */
    out.push(src.slice(last, keepFrom));
    out.push(`${GUARD}\n${sel} {${body}}\n}\n`);
    last = m.index + m[0].length;
    wrapped += 1;
  }
  if (!wrapped) continue;
  out.push(src.slice(last));
  totalWrapped += wrapped;
  console.log(`${relative(STYLES, f)}: wrapped ${wrapped}`);
  if (APPLY) writeFileSync(f, out.join(''));
}
console.log(`total: ${totalWrapped} ${APPLY ? 'APPLIED' : '(dry run)'}`);
