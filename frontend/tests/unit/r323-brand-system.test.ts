/**
 * r323-brand-system.test.ts — the R323 §A1 brand gates (the owner's
 * «ONE brand system» contract, enforced):
 *
 *   (a) NO copper/gold (#B57438 / #E9B44C) anywhere under frontend/src,
 *       frontend/public or frontend/index.html — except the frozen
 *       R323-PENDING allowlist below (live achievement tokens, a live
 *       PDF swatch, historical comments). frontend/public and
 *       index.html carry NO entry at all: the brand assets are clean.
 *
 *   (b) the StarMark/BrandMark import graph is FROZEN: exactly the nine
 *       documented importers (the future <Logo> call-sites), plus the
 *       one documented non-importing member (EdgeTab.tsx — its inline
 *       white star is a brand render site the integration pass swaps).
 *       Any new importer fails; any retirement fails until the frozen
 *       list shrinks with it (the ratchet must be conscious).
 *
 *   (c) the regenerated assets are the NEW system: favicon.svg +
 *       brand/*.svg contain no <linearGradient> and no copper hexes,
 *       carry the 32-grid U-vessel geometry (ONE ink stroke, round
 *       caps/joins, M/L/Q commands only) + the one cornerstone
 *       (r369: indigo ink #121212 — royal #2540D9 retired)
 *       cornerstone (the 2026 re-value; was sienna #C43E16) — and the static twins stay pinned to
 *       frontend/src/brand/mark.ts + lockups.ts (the same numbers
 *       scripts/r323/brand-assets.mjs re-states).
 *
 *   (d) the RN port is the SAME geometry: apps/mobile/src/brand/{mark,
 *       lockups,wordmark.generated}.ts are byte-identical twins of the
 *       web seats (the parity tokens:check verifies — pinned here so
 *       the unit belt fails louder + closer to the cause).
 *
 *   Plus the public contract the parallel work packages code against
 *   (frontend/src/brand — Logo variants/tones/animation), rendered for
 *   real in jsdom.
 *
 * Pure fs + jsdom — no network, no DB, no fixtures.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as React from 'react';
import { render } from '@testing-library/react';

import { Logo } from '../../src/brand';
import { LOCKUP } from '../../src/brand/lockups';
import {
  MARK_COLORS,
  MARK_INK,
  MARK_STAR,
  MARK_STAR_PATH,
  MARK_VESSEL_PATH,
  MARK_VESSEL_STROKE,
  MARK_VIEWBOX,
} from '../../src/brand/mark';
import { WORDMARK_AR } from '../../src/brand/wordmark.generated';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REPO = path.resolve(FRONTEND, '..');

const read = (p: string) => readFileSync(path.resolve(FRONTEND, p), 'utf8');
const exists = (p: string) => existsSync(path.resolve(FRONTEND, p));
const repoRead = (p: string) => readFileSync(path.resolve(REPO, p), 'utf8');

/* ════════════════════════════════════════════════════════════════════
 * the copper/gold scanner (gate a)
 * ════════════════════════════════════════════════════════════════════ */
const COPPER_RE = /#B57438|#E9B44C/i;
const TEXT_SUFFIXES = new Set([
  '.ts', '.tsx', '.js', '.mjs', '.cjs', '.css', '.scss', '.html', '.htm',
  '.svg', '.json', '.webmanifest', '.md', '.txt', '.xml',
]);

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (TEXT_SUFFIXES.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

interface CopperHit {
  file: string; /* frontend/-relative, forward slashes */
  line: number;
  text: string;
}

function copperCensus(): CopperHit[] {
  const roots = [
    path.join(FRONTEND, 'src'),
    path.join(FRONTEND, 'public'),
    path.join(FRONTEND, 'index.html'),
  ];
  const hits: CopperHit[] = [];
  for (const r0 of roots) {
    const files = statSync(r0).isFile() ? [r0] : walkFiles(r0);
    for (const file of files) {
      const rel = path.relative(FRONTEND, file).split(path.sep).join('/');
      const lines = readFileSync(file, 'utf8').split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i] ?? '';
        if (COPPER_RE.test(line)) {
          hits.push({ file: rel, line: i + 1, text: line.trim().slice(0, 120) });
        }
      }
    }
  }
  return hits;
}

/** R323-PENDING — frozen at A1, each entry owned and retired at the
 * foreman's integration pass (see AUDIT.md §2). Paths are
 * frontend/-relative. `expectZero` entries are TOLERATED paths pinned
 * to zero hits today (documentary — any hex there must consciously
 * re-open the entry). */
const COPPER_ALLOWLIST: Readonly<Record<string, string>> = {
  /* live: the achievement-gold token kept its seat (light + print lock)
     — the A5 design-system pass owns the move, not the brand task.
     R326 M0.4: the light --gold VALUE moved to the generated shared
     half (below); tokens.css keeps the prefers-contrast print lock and
     the historical comments. */
  'src/styles/tokens/tokens.css':
    'R323-PENDING — prefers-contrast print lock --gold (tokens.css:1133) + historical comments (:79,:635); owner: A5 token pass',
  /* R326 M0.4 — the generated shared half: the light --gold achievement
     token landed here when the values moved out of tokens.css. It is
     byte-drift-gated (npm run tokens:check against
     shared/design-tokens.json) and can only move WITH the JSON. */
  'src/styles/tokens/tokens.generated.css':
    'R323-PENDING — generated --gold light (#B57438) from shared/design-tokens.json (R326 M0.4); byte-gated by tokens:check — moves only WITH the JSON',
  /* live: the parity-export mirror is value-pinned by
     scripts/verify-parity-export.mjs — it can only move WITH tokens.css. */
  'src/styles/unified-parity.css':
    'R323-PENDING — value-pinned parity mirror of --gold (unified-parity.css:476); moves with the tokens pass',
  /* live: the PDF annotation swatch «نحاسي» is a product FEATURE colour
     (user-facing ink picker), not brand — out of A1 scope. */
  'src/components/pdf/AnnotationsPanel.tsx':
    'R323-PENDING — live PDF annotation ink swatch «نحاسي» (AnnotationsPanel.tsx:50); product feature colour, not a logo',
  /* historical comments only — copy edits at integration. */
  'src/styles/components.css': 'R323-PENDING — historical comments only (:206,:208,:322)',
  'src/styles/base.css': 'R323-PENDING — historical comment only (:93)',
  'src/styles/polish.css': 'R323-PENDING — historical comment only (:294)',
  'src/pages/owner/OwnerContentPage.tsx': 'R323-PENDING — historical comment only (:59)',
  /* R323 integration: the r318 footer wordmark sheet (wordmark-art.generated.ts)
     and FooterArt.tsx are DELETED — the footer draws <Logo variant="wordmark">
     (the Plex 600 letterforms). No allowlist entry is needed. */
};

describe('R323 gate (a) — no copper/gold outside the frozen allowlist', () => {
  it('frontend/src + frontend/public + index.html are copper-clean except the R323-PENDING files', () => {
    const hits = copperCensus();
    const offenders = hits.filter((h) => !(h.file in COPPER_ALLOWLIST));
    expect(
      offenders,
      `copper/gold hexes outside the R323-PENDING allowlist:\n${offenders
        .map((h) => `${h.file}:${h.line}: ${h.text}`)
        .join('\n')}`,
    ).toEqual([]);
  });

  it('every allowlist entry exists on disk and carries an R323-PENDING reason', () => {
    for (const [file, reason] of Object.entries(COPPER_ALLOWLIST)) {
      expect(exists(file), `allowlist entry missing on disk: ${file}`).toBe(true);
      expect(reason, file).toMatch(/^R323-PENDING —/);
    }
  });

  it('frontend/public and frontend/index.html carry NO allowlist entry (brand assets are clean)', () => {
    for (const file of Object.keys(COPPER_ALLOWLIST)) {
      expect(file.startsWith('src/'), `no public/index entries allowed: ${file}`).toBe(true);
    }
  });
});

/* ════════════════════════════════════════════════════════════════════
 * the frozen import graph (gate b)
 * ════════════════════════════════════════════════════════════════════ */
const IMPORT_RE = /from\s+'[^']*(StarMark|BrandMark)'/;
const FROZEN_BRAND_IMPORTERS = [
  // R323 integration COMPLETE: every call-site draws the new <Logo> —
  // StarMark.tsx / BrandMark.tsx are DELETED, so the only acceptable
  // import graph is the EMPTY set. Any re-import fails this gate.
] as const;
/** R323 integration: EdgeTab now draws <Logo variant="mark" tone="paper">
 * (no inline star, no primitive import) — the expected surplus is empty. */
const DOCUMENTED_NON_IMPORTERS: readonly string[] = [];
const EXPECTED_IMPORTERS = FROZEN_BRAND_IMPORTERS.filter(
  (f) => !DOCUMENTED_NON_IMPORTERS.includes(f),
);

function brandImporters(): string[] {
  const out: string[] = [];
  for (const file of walkFiles(path.join(FRONTEND, 'src'))) {
    if (!/\.(ts|tsx)$/.test(file)) continue;
    if (IMPORT_RE.test(readFileSync(file, 'utf8'))) {
      out.push(path.relative(FRONTEND, file).split(path.sep).join('/'));
    }
  }
  return out.sort();
}

describe('R323 gate (b) — the StarMark/BrandMark import graph is frozen', () => {
  it('the real import graph equals the frozen list (empty — integration complete)', () => {
    const actual = brandImporters();
    expect(actual).toEqual([...EXPECTED_IMPORTERS].sort());
    for (const f of FROZEN_BRAND_IMPORTERS) {
      expect(exists(f), `frozen R323-PENDING file missing: ${f}`).toBe(true);
    }
  });

});

/* ════════════════════════════════════════════════════════════════════
 * the regenerated assets (gate c) + geometry sync
 * ════════════════════════════════════════════════════════════════════ */
/* The official logo kit: the U-vessel is ONE round stroke (width 10 on the
 * 64-grid) and the gold star sits at (50.5, 14.5), tilted -10 degrees. */
const STAR_FRAGMENT = `transform="translate(${MARK_STAR.x} ${MARK_STAR.y}) rotate(${MARK_STAR.rotate})"`;

describe('R323 gate (c) — favicon + brand twins are the ULARA system', () => {
  const favicon = read('public/favicon.svg');
  const ularaMark = read('public/brand/ulara-mark.svg');

  it('favicon.svg + ulara-mark.svg carry no <linearGradient> and no copper hexes', () => {
    for (const [name, svg] of [
      ['public/favicon.svg', favicon],
      ['public/brand/ulara-mark.svg', ularaMark],
    ] as const) {
      expect(svg, name).not.toMatch(/<linearGradient/i);
      expect(svg, name).not.toMatch(COPPER_RE);
    }
  });

  it('favicon.svg: the kit icon: ink ground, paper U, one gold star', () => {
    expect(favicon).toContain(`viewBox="${MARK_VIEWBOX}"`);
    expect(favicon).toContain(MARK_VESSEL_PATH);
    expect(favicon).toContain('stroke-linecap="round"');
    expect(favicon).toContain('stroke-linejoin="round"');
    expect(favicon).toContain(`fill="${MARK_COLORS.ink}"`);
    expect(favicon).toContain(`stroke="${MARK_COLORS.paper}"`);
    expect(favicon).toContain(MARK_STAR_PATH);
    expect(favicon).toContain(STAR_FRAGMENT);
    expect(favicon).toContain(`fill="${MARK_COLORS.gold}"`);
    /* the vessel is ONE continuous stroke, never mitered */
    expect(favicon).not.toMatch(/stroke-linejoin="miter"/);
  });

  it('ulara-mark.svg: same geometry, round joins, the gold star, twin of the shared canonical mark', () => {
    expect(ularaMark).toContain(`viewBox="${MARK_VIEWBOX}"`);
    expect(ularaMark).toContain(MARK_VESSEL_PATH);
    expect(ularaMark).toContain('stroke-linecap="round"');
    expect(ularaMark).toContain('stroke-linejoin="round"');
    expect(ularaMark).toContain(`stroke-width="${MARK_VESSEL_STROKE}"`);
    expect(ularaMark).toContain(`stroke="${MARK_COLORS.ink}"`);
    expect(ularaMark).toContain(MARK_STAR_PATH);
    expect(ularaMark).toContain(STAR_FRAGMENT);
    expect(ularaMark).toContain(`fill="${MARK_COLORS.gold}"`);
    expect(ularaMark).toContain('<title>أُلارا</title>');
    /* the shared canonical mark (RN/kit) states the same vessel + star */
    const shared = repoRead('shared/brand/mark.svg');
    expect(shared).toContain(MARK_VESSEL_PATH);
    expect(shared).toContain(MARK_STAR_PATH);
    expect(shared).toContain(STAR_FRAGMENT);
  });

  it('every public/brand/*.svg is gradient-free and copper-free', () => {
    for (const file of walkFiles(path.join(FRONTEND, 'public', 'brand'))) {
      if (path.extname(file) !== '.svg') continue;
      const svg = readFileSync(file, 'utf8');
      const rel = path.relative(FRONTEND, file).split(path.sep).join('/');
      expect(svg, rel).not.toMatch(/<linearGradient/i);
      expect(svg, rel).not.toMatch(COPPER_RE);
      expect(svg, rel).not.toMatch(/#B57438|#E9B44C/i);
    }
  });

  it('the static lockup twin is pinned to the component composition (lockups.ts)', () => {
    const lockupSvg = read('public/brand/lockup.svg');
    expect(lockupSvg).toContain(`viewBox="0 0 ${LOCKUP.w} ${LOCKUP.h}"`);
    expect(lockupSvg).toContain(`translate(${LOCKUP.mark.x} ${LOCKUP.mark.y})`);
    /* RTL: the mark sits to the RIGHT of the wordmark ink */
    expect(LOCKUP.mark.x).toBeGreaterThan(LOCKUP.ar.x);
  });

  it('mark.ts states the pinned geometry (the kit numbers, stated once)', () => {
    const mark = read('src/brand/mark.ts');
    for (const fact of [
      `MARK_VESSEL_PATH = '${MARK_VESSEL_PATH}'`,
      `MARK_VESSEL_STROKE = ${MARK_VESSEL_STROKE}`,
      `MARK_STAR_PATH =\n  '${MARK_STAR_PATH}'`,
      `MARK_STAR = { x: ${MARK_STAR.x}, y: ${MARK_STAR.y}, rotate: ${MARK_STAR.rotate}, stroke: ${MARK_STAR.stroke} }`,
      `MARK_INK = { x: ${MARK_INK.x}, y: ${MARK_INK.y}, w: ${MARK_INK.w}, h: ${MARK_INK.h} }`,
      `MARK_VIEWBOX = '${MARK_VIEWBOX}'`,
    ]) {
      expect(mark, `mark.ts missing ${fact}`).toContain(fact);
    }
    /* the kit palette: ink, gold, paper + the dark twins */
    expect(MARK_COLORS).toEqual({
      ink: '#121212',
      inkDark: '#F3F1E9',
      gold: '#C82924',
      goldDark: '#EA564F',
      paper: '#F3F1E9',
      accentGold: '#AE9C74',
    });
    /* the vessel is M/V/Q only (no arcs, no cusp joins) */
    expect(MARK_VESSEL_PATH).toMatch(/^[MVQ0-9 .-]+$/);
  });

  it('the generated wordmark is the ULARA sheet: أُلارا outlined WITH the damma', () => {
    const gen = read('src/brand/wordmark.generated.ts');
    expect(gen).toContain('official logo kit');
    expect(gen).toContain('damma included');
    expect(WORDMARK_AR.ink.h).toBeGreaterThan(1000);
    expect(WORDMARK_AR.ink.w).toBeGreaterThan(0);
    /* a real outlined sheet, not a stub */
    expect(WORDMARK_AR.d.length).toBeGreaterThan(1000);
    expect(read('public/brand/wordmark.svg')).toContain('viewBox="37 -1298 1488 1571"');
  });
});

describe('R323 gate (d) — the RN port is the same geometry (byte-identical twins)', () => {
  it('apps/mobile/src/brand/mark.ts is the byte-identical twin of the web seat', () => {
    expect(repoRead('apps/mobile/src/brand/mark.ts')).toBe(read('src/brand/mark.ts'));
  });

  it('apps/mobile lockups + wordmark sheets are byte-identical twins', () => {
    expect(repoRead('apps/mobile/src/brand/lockups.ts')).toBe(read('src/brand/lockups.ts'));
    expect(repoRead('apps/mobile/src/brand/wordmark.generated.ts')).toBe(read('src/brand/wordmark.generated.ts'));
  });
});

/* ════════════════════════════════════════════════════════════════════
 * the public contract (the parallel packages code against this)
 * ════════════════════════════════════════════════════════════════════ */
describe('R323 contract — <Logo> (frontend/src/brand)', () => {
  it('default render: lockup, role=img, <title>أُلارا, data-logo, the vessel ROUND joins', () => {
    const { container } = render(React.createElement(Logo));
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('data-logo')).toBe('lockup');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe('أُلارا');
    expect(svg?.querySelector('title')?.textContent).toBe('أُلارا');
    /* the vessel is one continuous ROUND-joined stroke */
    const vessel = svg?.querySelector(`path[d="${MARK_VESSEL_PATH}"]`);
    expect(vessel?.getAttribute('stroke-linejoin')).toBe('round');
    expect(vessel?.getAttribute('stroke-linecap')).toBe('round');
    expect(vessel?.getAttribute('stroke-width')).toBe(String(MARK_VESSEL_STROKE));
    /* auto tone: the stem rides currentColor, the star rides var(--gold) */
    expect(vessel?.getAttribute('stroke')).toBe('currentColor');
    expect(svg?.querySelector('[fill="var(--mark-star, #C82924)"]')).not.toBeNull();
    expect(svg?.innerHTML).not.toContain('#B57438');
  });

  it('tones: ink/paper/mono swap the slots to the literal colour', () => {
    const ink = render(React.createElement(Logo, { tone: 'ink' })).container;
    expect(ink.querySelector(`[stroke="${MARK_COLORS.ink}"]`)).not.toBeNull();
    expect(ink.querySelector(`[fill="${MARK_COLORS.gold}"]`)).not.toBeNull();
    expect(ink.querySelector('[fill="var(--mark-star, #C82924)"]')).toBeNull();

    const paper = render(React.createElement(Logo, { tone: 'paper' })).container;
    expect(paper.querySelector(`[stroke="${MARK_COLORS.paper}"]`)).not.toBeNull();
    expect(paper.querySelector(`[fill="${MARK_COLORS.goldDark}"]`)).not.toBeNull();

    const mono = render(React.createElement(Logo, { tone: 'mono' })).container;
    expect(mono.querySelector('[fill="currentColor"]')).not.toBeNull();
    expect(mono.querySelector(`[fill="${MARK_COLORS.gold}"]`)).toBeNull();

    /* the retired royal spelling now aliases ink (the star keeps its gold) */
    const royal = render(React.createElement(Logo, { tone: 'royal' })).container;
    expect(royal.querySelector('[fill="#2540D9"]')).toBeNull();
    expect(royal.querySelector(`[stroke="${MARK_COLORS.ink}"]`)).not.toBeNull();
  });

  it('variants: mark is square; wordmark scales from the ink metrics; stacked is vertical', () => {
    const mark = render(React.createElement(Logo, { variant: 'mark', size: 20 })).container;
    const markSvg = mark.querySelector('svg');
    expect(markSvg?.getAttribute('viewBox')).toBe(MARK_VIEWBOX);
    expect(markSvg?.getAttribute('width')).toBe('20');

    const word = render(React.createElement(Logo, { variant: 'wordmark', size: 30 })).container;
    const wordSvg = word.querySelector('svg');
    const expectedW = +((30 * WORDMARK_AR.ink.w) / WORDMARK_AR.ink.h).toFixed(2);
    expect(Number(wordSvg?.getAttribute('width'))).toBeCloseTo(expectedW, 2);
    expect(Number(wordSvg?.getAttribute('height'))).toBe(30);

    const stacked = render(React.createElement(Logo, { variant: 'stacked', size: 32 })).container;
    const stackedSvg = stacked.querySelector('svg');
    expect(Number(stackedSvg?.getAttribute('height'))).toBeGreaterThan(32);
  });

  it('animated: the U draws, the star pops LAST (650ms), reduced motion opts out', () => {
    const still = render(React.createElement(Logo, { variant: 'mark' })).container;
    expect(still.querySelector('style')).toBeNull();

    const moving = render(React.createElement(Logo, { variant: 'mark', animated: true })).container;
    const style = moving.querySelector('style')?.textContent ?? '';
    expect(style).toContain('@keyframes');
    expect(style).toContain('prefers-reduced-motion');
    expect(style).toContain('stroke-dashoffset');
    const vessel = moving.querySelector(`path[d="${MARK_VESSEL_PATH}"]`);
    expect(vessel?.getAttribute('style') ?? '').toContain('animation');
    /* the star's wrapper carries the delayed pop; the vessel draws at 0ms */
    const starWrap = moving.querySelector('g[style*="animation"]');
    expect(starWrap).not.toBeNull();
    expect(starWrap?.getAttribute('style') ?? '').toContain('650ms');
    /* not live: no breathing loop */
    expect(style).not.toContain('infinite');
  });

  it('live: the star keeps breathing after the draw (loading screens)', () => {
    const live = render(React.createElement(Logo, { variant: 'mark', live: true })).container;
    const starWrap = live.querySelector('g[style*="animation"]');
    expect(starWrap?.getAttribute('style') ?? '').toContain('infinite');
    expect(live.querySelector('style')?.textContent ?? '').toContain('prefers-reduced-motion');
  });
});
