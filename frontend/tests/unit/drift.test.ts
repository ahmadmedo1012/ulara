/**
 * Surface drift detector unit tests.
 *
 * Drives detectDrift() against synthetic inventory shapes — the
 * pure function exists so we can test every drift kind without
 * spinning up Playwright.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectDrift, groupByKind, type DriftFinding } from '../../tests/audit/drift';
import { DEFAULT_BUDGET } from '../../tests/audit/inventory-types';
import type {
  SurfaceCapture,
  SurfaceInventory,
} from '../../tests/audit/inventory-types';

function emptyCapture(overrides: Partial<SurfaceCapture> = {}): SurfaceCapture {
  return {
    route: '/',
    viewport: 1280,
    theme: 'light',
    dir: 'ltr',
    illustrations: [],
    overlays: [],
    roleAccent: null,
    collegeAccent: null,
    collegeAccentFallback: false,
    motionTreatments: [],
    computedColors: [],
    cls: 0,
    fcpMs: 1000,
    bytesTransferred: 100_000,
    ...overrides,
  };
}

function inventory(captures: SurfaceCapture[]): SurfaceInventory {
  return {
    generatedAt: '2026-06-03T00:00:00.000Z',
    captures,
  };
}

describe('detectDrift', () => {
  it('returns no findings for a clean inventory', () => {
    const findings = detectDrift(inventory([emptyCapture()]));
    expect(findings).toEqual([]);
  });

  it('flags an unregistered illustration as off-family', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          illustrations: [
            { name: '<unknown>', decorative: true, altResolved: null, sizeBytesGz: 100 },
          ],
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('off-family-illustration');
  });

  it('flags an oversized illustration', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          illustrations: [
            {
              name: 'homepage-hero',
              decorative: true,
              altResolved: null,
              sizeBytesGz: 12_000,
            },
          ],
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('illustration-too-large');
  });

  it('accepts overlays whose elevToken includes a known --elev marker', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          overlays: [
            {
              type: 'modal',
              elevToken: 'box-shadow: var(--elev-4)',
              glass: true,
              zIndex: 400,
            },
          ],
        }),
      ]),
    );
    expect(findings).toEqual([]);
  });

  it('flags an overlay with an ad-hoc shadow', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          overlays: [
            {
              type: 'modal',
              elevToken: '0 99px 99px hotpink',
              glass: false,
              zIndex: 400,
            },
          ],
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('ad-hoc-shadow');
  });

  it('flags ad-hoc motion durations', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          motionTreatments: [{ selector: '.x', durationMs: 137, easing: 'ease' }],
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('ad-hoc-motion-duration');
  });

  it('accepts canonical motion durations from the foundation', () => {
    // r306 (inherited-failure fix, evidenced at baseline d9f74004): this
    // fixture still pinned the RETIRED r204 rungs (240/360) as canonical
    // after the r305 ladder re-key removed them from KNOWN_DURATIONS_MS
    // (the audit engine was updated in 56c75f5e but this unit fixture
    // was missed) — the test failed on a clean origin/main checkout.
    // Re-pinned to live r305 rungs: 200 fast / 400 base.
    // r369 round 2: the r369 ladder (fast 220 / base 380) replaced those
    // rungs in KNOWN_DURATIONS_MS at 436e16a; this fixture lagged one cycle.
    const findings = detectDrift(
      inventory([
        emptyCapture({
          motionTreatments: [
            { selector: '.x', durationMs: 220, easing: 'ease' },
            { selector: '.y', durationMs: 380, easing: 'ease' },
            // r416: LIFE v1 rungs + hero scoped seat (see the fold-in
            // note on KNOWN_DURATIONS_MS) — canonical token motion.
            { selector: '.snappy', durationMs: 375, easing: 'linear()' },
            { selector: '.gentle', durationMs: 570, easing: 'linear()' },
            { selector: '.lively', durationMs: 600, easing: 'linear()' },
            { selector: '.route', durationMs: 360, easing: 'linear()' },
            { selector: '.draw', durationMs: 900, easing: 'linear()' },
            { selector: '.float-a', durationMs: 9_500, easing: 'ease' },
            { selector: '.float-b', durationMs: 11_000, easing: 'ease' },
            { selector: '.float-c', durationMs: 12_500, easing: 'ease' },
            { selector: '.breathe', durationMs: 9_000, easing: 'ease' },
            { selector: '.drift', durationMs: 14_000, easing: 'ease' },
          ],
        }),
      ]),
    );
    expect(findings).toEqual([]);
  });

  it('recognizes the live Terminal press token but still flags off-token durations', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const css = readFileSync(path.resolve(here, '../../src/styles/tokens/tokens.css'), 'utf8');
    const source = css.match(/^\s*--motion-duration-terminal-press:\s*(\d+)ms;/m);
    expect(source).not.toBeNull();
    const durationMs = Number(source![1]);
    const findings = detectDrift(inventory([emptyCapture({
      motionTreatments: [
        { selector: 'a.nav-item', durationMs, easing: 'ease' },
        { selector: '.off-token', durationMs: 239, easing: 'ease' },
      ],
    })]));
    expect(findings).toEqual([expect.objectContaining({
      kind: 'ad-hoc-motion-duration', detail: '.off-token: 239ms',
    })]);
  });

  it('flags body text below 4.5 contrast ratio', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          computedColors: [
            {
              selector: '.body-text',
              background: 'white',
              color: 'gray',
              contrastRatio: 3.2,
            },
          ],
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('contrast-regression');
  });

  it('uses 7.0 minimum for numeric KPI selectors', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          computedColors: [
            {
              selector: '.metric-value',
              background: 'white',
              color: 'gray',
              contrastRatio: 5.5,
            },
          ],
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('contrast-regression');
    expect(findings[0]!.detail).toContain('< 7');
  });

  it('flags CLS over the budget', () => {
    const findings = detectDrift(inventory([emptyCapture({ cls: 0.12 })]));
    expect(findings.some((f) => f.kind === 'cls-regression')).toBe(true);
  });

  it('flags FCP regression beyond 5% of baseline', () => {
    const findings = detectDrift(
      inventory([emptyCapture({ route: '/x', fcpMs: 1100 })]),
      { fcpBaseline: { '/x': 1000 } },
    );
    expect(findings.some((f) => f.kind === 'fcp-regression')).toBe(true);
  });

  it('does not flag FCP within 5% of baseline', () => {
    const findings = detectDrift(
      inventory([emptyCapture({ route: '/x', fcpMs: 1040 })]),
      { fcpBaseline: { '/x': 1000 } },
    );
    expect(findings.filter((f) => f.kind === 'fcp-regression')).toEqual([]);
  });

  it('r362: the absolute floor protects a fast shell-paint baseline, not a ratio', () => {
    // 68ms baseline × 4 (CI's ratio) = 272ms — tighter than the runner's own
    // first-paint warm-up. The floor lifts the limit to 600ms, so a 584ms
    // reading (the CI outlier) passes…
    const withinFloor = detectDrift(
      inventory([emptyCapture({ route: '/x', fcpMs: 584 })]),
      { fcpBaseline: { '/x': 68 }, budget: { ...DEFAULT_BUDGET, fcpRegressionRatio: 4 } },
    );
    expect(withinFloor.filter((f) => f.kind === 'fcp-regression')).toEqual([]);
    // …while a REAL blocking-JS regression still trips both the floor and the
    // ratio — the gate did not become decorative.
    const realRegression = detectDrift(
      inventory([emptyCapture({ route: '/x', fcpMs: 1_400 })]),
      { fcpBaseline: { '/x': 68 }, budget: { ...DEFAULT_BUDGET, fcpRegressionRatio: 4 } },
    );
    expect(realRegression.some((f) => f.kind === 'fcp-regression')).toBe(true);
  });

  it('flags bundle size over the per-route budget', () => {
    const findings = detectDrift(
      inventory([emptyCapture({ route: '/heavy', bytesTransferred: 999_999 })]),
      {
        budget: {
          routes: { '/heavy': 100_000 },
          defaultBytes: 800_000,
          fcpRegressionRatio: 1.05,
          fcpMinLimitMs: 600,
          textContrastMin: 4.5,
          numericContrastMin: 7.0,
          illustrationMaxBytesGz: 8_192,
          clsMax: 0.05,
        },
      },
    );
    expect(findings.some((f) => f.kind === 'bundle-regression')).toBe(true);
  });

  it('surfaces off-token-color findings encoded as `off-token:` selectors', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          computedColors: [
            {
              selector: 'off-token: .my-button background',
              background: '#ff00ff',
              color: '#000000',
              contrastRatio: 21,
            },
          ],
        }),
      ]),
    );
    expect(findings.some((f) => f.kind === 'off-token-color')).toBe(true);
  });

  /* ── r291 (§10 repair): coverage regression — the vacuous-pass hole.
   * The r286 baseline shipped 48/72 captures with EMPTY computedColors
   * (every sample selector targeted the retired legacy anatomy) and
   * drift passed over nothing. These tests pin BOTH sides: vanishing
   * measurements FAIL; honest not-applicable records PASS. ────────── */

  it('flags a capture whose color probe matched fewer samples than the floor', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          colorProbe: { matched: ['body'], notFound: ['page-title', 'card'] },
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('coverage-regression');
    expect(findings[0]!.detail).toContain('matched 1');
  });

  it('flags missing illustration measurements when an empty/error state is mounted', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          illustrationMounts: { illustrations: 0, stateSurfaces: 1 },
        }),
      ]),
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('coverage-regression');
    expect(findings[0]!.detail).toContain('no measurements');
  });

  it('flags a capture that regressed below its route baseline coverage', () => {
    const findings = detectDrift(
      inventory([
        emptyCapture({
          route: '/student/courses',
          colorProbe: { matched: ['body', 'page-title'], notFound: ['metric-value'] },
        }),
      ]),
      { colorCoverageBaseline: { '/student/courses': 5 } },
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]!.kind).toBe('coverage-regression');
  });

  it('passes a capture whose honest notFound entries keep matched >= floor', () => {
    // 3 matched + 5 genuinely-absent samples (pattern route without
    // cards/stats) — this is N/A, not a vanished measurement.
    const findings = detectDrift(
      inventory([
        emptyCapture({
          colorProbe: {
            matched: ['body', 'page-title', 'text-subtle'],
            notFound: ['metric-value', 'metric-label', 'card', 'sidebar-item', 'page-subtitle'],
          },
        }),
      ]),
    );
    expect(findings).toEqual([]);
  });

  it('exempts pre-r291 captures without a colorProbe (old inventories parse)', () => {
    const findings = detectDrift(inventory([emptyCapture()]));
    expect(findings).toEqual([]);
  });

  it('keeps the coverage floor from masking contrast findings on the same capture', () => {
    // A probe passing the floor does NOT silence contrast drift.
    const findings = detectDrift(
      inventory([
        emptyCapture({
          colorProbe: { matched: ['body', 'page-title'], notFound: [] },
          computedColors: [
            { selector: 'body', background: '#FBFAF7', color: '#ABABAB', contrastRatio: 1.9 },
          ],
        }),
      ]),
    );
    expect(findings.some((f) => f.kind === 'contrast-regression')).toBe(true);
    expect(findings.some((f) => f.kind === 'coverage-regression')).toBe(false);
  });
});

describe('groupByKind', () => {
  it('returns an entry for every drift kind', () => {
    const finding: DriftFinding = {
      kind: 'cls-regression',
      route: '/',
      theme: 'light',
      dir: 'ltr',
      viewport: 1280,
      detail: 'x',
    };
    const grouped = groupByKind([finding]);
    expect(Object.keys(grouped)).toEqual([
      'off-token-color',
      'off-family-illustration',
      'illustration-too-large',
      'ad-hoc-shadow',
      'ad-hoc-motion-duration',
      'contrast-regression',
      'cls-regression',
      'fcp-regression',
      'bundle-regression',
      'coverage-regression',
    ]);
    expect(grouped['cls-regression']).toHaveLength(1);
  });
});
