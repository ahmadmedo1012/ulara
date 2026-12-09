/**
 * r402 — the owner console's STATUS-PULSE contract.
 *
 * Why this file exists: the LIFE round's `check-life` gate reported the four
 * pulse loops in `styles/owner.css` as ambient-doctrine violations. The
 * finding was a gate bug, not a design bug: the classifier tested the whole
 * declaration line, so the DURATION TOKEN `var(--motion-duration-ambient)`
 * matched the word "ambient" and four honest status pulses were counted as
 * ambient decoration. The gate now reads the animation NAME and SELECTOR
 * (its own documented rule); this test pins the behaviour so the fix cannot
 * silently regress in either direction:
 *
 *   · a live status still PULSES (the four seats + their two keyframes);
 *   · a terminal status (pending / degraded) still FREEZES both layers;
 *   · reduced motion still stops every seat, with NO `!important` and no
 *     JS bypass;
 *   · the state comes from markup (a class built from query state), never
 *     from a timer or a classList mutation;
 *   · the gate itself now classifies these as status, not ambient — proven
 *     by RUNNING it, not by reading its source.
 *
 * The source-reading pattern matches the repo's other contract belts
 * (tests/unit/legal-pages.test.tsx reads its stylesheet the same way).
 */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string): string =>
  readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const css = read('../../src/styles/owner.css');
const dashboard = read('../../src/pages/owner/OwnerDashboardPage.tsx');
const realtime = read('../../src/pages/owner/OwnerRealtimePage.tsx');

/** The four animating seats of the live-status family. */
const SEATS = [
  { selector: '.owner-live-pulse', keyframe: 'ulara-heartbeat' },
  { selector: '.owner-live-pulse::after', keyframe: 'ulara-pulse-ring' },
  { selector: '.owner-health-dot.green', keyframe: 'ulara-heartbeat' },
  { selector: '.owner-health-dot.green::after', keyframe: 'ulara-pulse-ring' },
] as const;

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The block body of the first rule whose selector is exactly `selector`. */
function ruleBody(selector: string): string | null {
  const re = new RegExp(`${escape(selector)}\\s*\\{([^}]*)\\}`, 'm');
  const m = css.match(re);
  return m?.[1] ?? null;
}

/** The reduced-motion media block that owns the pulse seats. */
function reducedMotionBlock(): string {
  const start = css.indexOf('@media (prefers-reduced-motion: reduce)');
  expect(start, 'owner.css carries a reduced-motion block').toBeGreaterThan(-1);
  let depth = 0;
  let i = start;
  for (; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  return css.slice(start, i + 1);
}

describe('r402 · the live status pulses, and only while it is live', () => {
  it.each(SEATS)('$selector animates through $keyframe', ({ selector, keyframe }) => {
    const body = ruleBody(selector);
    expect(body, `${selector} must exist`).not.toBeNull();
    expect(body).toMatch(new RegExp(`animation:\\s*${keyframe}\\b`));
    expect(body).toContain('infinite');
  });

  it('both keyframes are real (the animation is not a dangling name)', () => {
    expect(css).toMatch(/@keyframes\s+ulara-heartbeat\s*\{/);
    expect(css).toMatch(/@keyframes\s+ulara-pulse-ring\s*\{/);
  });

  it('a terminal status freezes BOTH layers of the dot', () => {
    for (const state of ['is-pending', 'is-degraded']) {
      const dot = ruleBody(`.owner-live-status.${state} .owner-live-pulse`);
      expect(dot, `${state} dot rule must exist`).not.toBeNull();
      expect(dot, `${state} must freeze the dot`).toMatch(/animation:\s*none/);
    }
    /* the ring freeze is written per state in two blocks; the contract is
       that every pending/degraded ring rule carries animation: none */
    const ringRules = [...css.matchAll(/\.owner-live-status\.is-(?:pending|degraded) \.owner-live-pulse::after\s*\{([^}]*)\}/g)];
    expect(ringRules.length, 'the frozen rings are declared').toBeGreaterThan(0);
    for (const m of ringRules) expect(m[1]).toMatch(/animation:\s*none/);
  });

  it('reduced motion stops every seat — by rule, not by a raw bypass', () => {
    const rm = reducedMotionBlock();
    for (const { selector } of SEATS) {
      expect(rm, `reduced motion must silence ${selector}`).toContain(selector);
    }
    expect(rm).toMatch(/animation:\s*none/);
    expect(rm, 'no !important in the reduced-motion off-switch').not.toContain('!important');
  });

  it('no seat reaches for !important to win its own specificity', () => {
    for (const { selector } of SEATS) {
      expect(ruleBody(selector) ?? '', `${selector} must not need !important`).not.toContain('!important');
    }
  });

  it('the pulse holds still while the shell scroller moves (state, not a timer)', () => {
    expect(css).toMatch(/\.is-scrolling \.owner-live-pulse[\s\S]{0,200}animation-play-state:\s*paused/);
  });
});

describe('r402 · the pulse state is markup-derived', () => {
  it.each([
    ['OwnerDashboardPage', dashboard],
    ['OwnerRealtimePage', realtime],
  ])('%s builds the status class from query state', (_name, source) => {
    /* the band class is a template literal composed of state ternaries */
    const band = source.match(/className=\{`owner-live-status[^`]*`\}/);
    expect(band, 'the status band class must be state-derived').not.toBeNull();
    expect(band?.[0]).toContain("' has-alerts'");
    expect(band?.[0]).toContain("' is-pending'");
    /* the dot itself is a plain element — nothing on it is set by script */
    expect(source).toMatch(/<div className="owner-live-pulse" \/>/);
    expect(source, 'no timer may drive the pulse').not.toMatch(/setInterval[\s\S]{0,200}owner-live-pulse/);
    expect(source, 'no classList mutation may drive the pulse').not.toMatch(/classList[\s\S]{0,200}owner-live-pulse/);
  });

  it('the degraded band is reachable in the dashboard and the realtime page', () => {
    expect(dashboard).toContain('owner-live-status is-degraded');
    expect(realtime).toContain("' is-degraded'");
  });
});

describe('r402 · the doctrine gate classifies these as STATUS, not ambient decoration', () => {
  const AMBIENT = /(ambient|breathe|drift|float|sway)/i;

  it('every pulse keyframe name speaks status language', () => {
    for (const { keyframe } of SEATS) {
      expect(AMBIENT.test(keyframe), `${keyframe} must not read as an ambient loop`).toBe(false);
    }
  });

  it('check-life runs green and does NOT count the owner pulses as ambient groups', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const root = resolve(here, '../../..');
    const run = spawnSync(process.execPath, ['scripts/check-life.mjs'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(run.status, `check-life must pass:\n${run.stderr}`).toBe(0);
    expect(run.stdout).not.toMatch(/owner\.css/);
    /* and the gate still SEES real ambient loops (not a silent no-op) */
    expect(run.stdout).toMatch(/styles\/illustrations\.css|styles\/landing\/life\.css/);
  });
});
