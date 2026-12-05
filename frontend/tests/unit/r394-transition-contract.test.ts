/**
 * r394-transition-contract.test.ts — the W2 law, scanned at the source.
 *
 * 1. no `transition: all` / `transition-property: all` anywhere in the
 *    product sheets (named properties only — the r392 law, now gated);
 * 2. `transition: none` sits only in sanctioned branches: a
 *    prefers-reduced-motion block, a decoration pseudo/child seat, a
 *    continuous-pointer seat ([data-dragging] / .is-scrolling — the
 *    element tracks the pointer 1:1; a transition there is lag, not
 *    feedback), or the [data-press='off'] opt-out. A control's OWN
 *    state always transitions (the transition-audit measures this live);
 * 3. durations/easings token-routed: zero raw rungs inside
 *    transition/animation values, with three enumerated exemptions —
 *    the autofill UA-suppression (9999s), the global RM belt (0.01ms),
 *    and the property-scoped scrub tracks (0ms — r394 W2's own seat,
 *    paint instant, interaction motion kept);
 * 4. the register is declared ONCE: the control-state pair lives in
 *    tokens.css and --t-clean (the full track list) is the only copy —
 *    base.css's universal register and every shared recipe consume
 *    var(--t-clean) instead of re-declaring tracks (the jscpd law);
 * 5. the focus ring never mutates geometry: no border-radius /
 *    padding / margin / sizing / letter-spacing inside a :focus-visible
 *    rule (the world.css mutation bug's law — geometry jumps; the ring
 *    is outline-* and that is the only thing focus may touch).
 *
 * Evidence: docs/redesign/r394/evidence/transition-BEFORE.json (the
 * measured offender census these rules retire) and the live
 * transition-audit probe (0 offenders on the audit cells).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { join } from 'node:path';

const STYLES = join(process.cwd(), 'src', 'styles');

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.css')) out.push(p);
  }
  return out;
}

const files = walk(STYLES);

type Rule = { file: string; selector: string; decls: string[]; inRM: boolean };

/* Dependency-free frame scanner (knip: no undeclared imports — postcss
 * is vite's transitive dep, not ours). Walks the sheet keeping a stack
 * of contexts: an @media frame with prefers-reduced-motion: reduce
 * marks everything inside it inRM (nesting-honest), and every decl is
 * recorded against its nearest non-at-rule header (the selector). */
function scanRules(src: string, file: string): Rule[] {
  const rules: Rule[] = [];
  const stack: { header: string; rm: boolean }[] = [];
  let buf = '';
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i);
      if (e < 0) break;
      i = e;
      continue;
    }
    /* a quoted string (content: '}' et al) never opens a frame */
    if (ch === '"' || ch === '\'') {
      const q = ch;
      i++;
      while (i < src.length && src[i] !== q) {
        if (src[i] === '\\') i++;
        i++;
      }
      continue;
    }
    if (ch === '{') {
      /* normalize: a comment's tail can leave a stray leading "/" in the
         accumulated header — strip leading slashes before matching */
      const header = buf.replace(/\s+/g, ' ').trim().replace(/^\/+/, '');
      const rm = stack[stack.length - 1]?.rm === true
        || (header.includes('@media') && /prefers-reduced-motion\s*:\s*reduce/.test(header));
      stack.push({ header, rm });
      buf = '';
      continue;
    }
    if (ch === ';' || ch === '}') {
      const decl = buf.replace(/\s+/g, ' ').trim();
      if (decl) {
        const sel = [...stack].reverse().find((f) => !f.header.includes('@'))?.header.replace(/^[/\s]+/, '') ?? '(root)';
        const rm = stack[stack.length - 1]?.rm ?? false;
        const last = rules[rules.length - 1];
        if (last && last.file === file && last.selector === sel && last.inRM === rm) last.decls.push(decl);
        else rules.push({ file, selector: sel, decls: [decl], inRM: rm });
      }
      buf = '';
      if (ch === '}') stack.pop();
      continue;
    }
    buf += ch;
  }
  return rules;
}

const all = files.flatMap((f) => scanRules(readFileSync(f, 'utf8'), f.replace(STYLES + '/', '')));

describe('r394 W2 — the control-state law', () => {
  test('never declares transition: all / transition-property: all', () => {
    const offenders = all.flatMap((r) =>
      r.decls
        .filter((d) => /^(transition|transition-property)\s*:\s*[^;]*\ball\b/.test(d))
        .map((d) => `${r.file} :: ${d.slice(0, 80)}`),
    );
    expect(offenders).toEqual([]);
  });

  test('transition: none only inside sanctioned branches', () => {
    const INTERACTIVE = /(^|[\s,>+~(]+)(a|button|input|select|textarea|summary|\[role=['"]?button|\[role=['"]?tab|\.btn|\.nav-item|\.bottom-nav-item|\.chip|\.tab\b|\.pill\b|\.link\b)/;
    const DECORATION = /(::before|::after|::first-line|::marker|-track|-thumb|-icon\b|-glyph\b|-fill\b|-dot\b|-bar\b|-arrow\b|svg\b|> \*|\.nav-fill)/;
    const PERF_SEAT = /data-dragging|data-drag-phase|\.is-scrolling|data-press='off'/;
    const offenders: string[] = [];
    for (const r of all) {
      if (r.inRM) continue;
      for (const d of r.decls) {
        if (!/^transition\s*:\s*none|^transition-property\s*:\s*none/.test(d)) continue;
        const sanctioned = !INTERACTIVE.test(r.selector) || DECORATION.test(r.selector) || PERF_SEAT.test(r.selector);
        if (!sanctioned) offenders.push(`${r.file} :: ${r.selector.slice(0, 90)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test('keeps durations/easings token-routed in transition values', () => {
    const CANONICAL = /(^|\/)(motion|tokens)\.css$/; // the canonical rung files — raw values live only there
    const EXEMPT = [
      /transition\s*:\s*background-color\s+9999s/, // the autofill UA-suppression seat
      /(animation|transition)-duration\s*:\s*0\.01ms/, // the global reduced-motion belt
      /background-color 0ms|border-color 0ms|color 0ms|transform 0ms|opacity 0ms/, // property-scoped scrub tracks
    ];
    const offenders: string[] = [];
    for (const r of all) {
      if (CANONICAL.test(r.file)) continue;
      if (r.inRM) continue; // the RM branch may keep its documented short affordances
      for (const d of r.decls) {
        if (EXEMPT.some((rx) => rx.test(d))) continue;
        const raws = d.match(/\b\d*\.?\d+m?s\b/g)?.filter((v) => !/^0(\.0+)?m?s$/.test(v)) ?? [];
        if (!raws.length) continue;
        if (/^transition(-property|-duration)?\s*:/.test(d)) { offenders.push(`${r.file} :: ${d.slice(0, 90)}`); continue; }
        if (/^animation-duration\s*:/.test(d)) { offenders.push(`${r.file} :: ${d.slice(0, 90)}`); continue; }
        if (/^animation-delay\s*:/.test(d)) continue; // delays are not durations/easings
        /* animation shorthand: a raw time BEFORE the easing token is a
         * raw duration; after it, it is the delay rung (sanctioned). */
        if (/^animation\s*:/.test(d)) {
          const parts = d.slice(10).split(/\s+/);
          const tIdx = parts.findIndex((p) => /^\d*\.?\d+m?s$/.test(p));
          const eIdx = parts.findIndex((p) => p.includes('var(--') || /cubic-bezier|steps\(|linear|^ease/.test(p));
          if (tIdx >= 0 && (eIdx === -1 || tIdx < eIdx)) offenders.push(`${r.file} :: ${d.slice(0, 90)}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  test('declares the register once and consumes it everywhere', () => {
    const tokens = readFileSync(join(STYLES, 'tokens', 'tokens.css'), 'utf8');
    expect(tokens.match(/--motion-duration-control:/g)?.length).toBe(1);
    expect(tokens.match(/--motion-ease-control:/g)?.length).toBe(1);
    expect(tokens.match(/--t-clean:/g)?.length).toBe(1);
    const base = readFileSync(join(STYLES, 'base.css'), 'utf8');
    expect(base).toContain('transition: var(--t-clean);');
    const shell = readFileSync(join(STYLES, 'shell', 'shell.css'), 'utf8');
    expect(shell).toContain('transition: var(--t-clean);');
    /* no recipe re-declares the register verbatim (the jscpd law: shared
       code is consumed, never copied) */
    const offenders = files.filter((f) => {
      if (f.endsWith('tokens.css')) return false;
      const t = readFileSync(f, 'utf8');
      const m = t.match(/transition:\s*\n(?:\s+[a-z-]+ var\(--[a-z-]+\)[^\n]*\n){7,}\s+[a-z-]+ var\(--[a-z-]+\);/);
      return m !== null;
    });
    expect(offenders).toEqual([]);
  });

  test('never mutates geometry inside :focus-visible rules', () => {
    const GEOMETRY = /(^|[{;\s])(border-radius|padding|margin|inline-size|block-size|width|height|font-size|letter-spacing|gap)\s*:/;
    const offenders: string[] = [];
    for (const r of all) {
      if (!/:focus-visible/.test(r.selector)) continue;
      for (const d of r.decls) {
        if (GEOMETRY.test(d)) offenders.push(`${r.file} :: ${(d.split(':')[0] ?? '').trim()} :: ${r.selector.slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
