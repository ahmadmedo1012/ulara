/**
 * R325 — shell CSS contract (P2.3 · DESIGN.md §R325).
 *
 * Sibling of r325-app-css-contract.test.ts (P2.1's token pins) and
 * r305-shell-css-contract.test.ts (the R305 the reference shell pins): reads
 * `src/styles/shell/chrome.css` (the P2.3 shell layer) plus the
 * tokens.css layout block as TEXT and pins
 *
 *  1. the §R325.a trio MIGRATION — tokens.css's --sidebar-w /
 *     --sidebar-w-collapsed / --topbar-h alias the --app-* seats (the
 *     256/64/60 literals retired); shell/chrome.css re-declares no
 *     dimension of its own;
 *  2. the ACTIVE NAV grammar — r438: the ink fill-wipe layer RETIRES
 *     (element + paint gone; the travelling amber .sb-pill is the row's
 *     only painted ground, app-shell.css §4) and the tick stays re-keyed
 *     to --app-signal at the --app-t-hover register;
 *  3. the §R325.m role identity seat — all seven --app-role-pat-*
 *     patterns consumed, one [data-role] rule each;
 *  4. the §R325.b 44px target floor on the top bar cluster + the
 *     theme toggle's chrome recipe;
 *  5. the §R325.a phone band — the bottom nav on --app-bg with the
 *     --app-signal marker and the pop off --motion-duration-page;
 *  6. the §R325.k page register — the shell's route entrance rides
 *     --app-t-page (320ms ≤ 350), the drawer z-run at
 *     --z-menu-drawer;
 *  7. token gates mirrored from the sibling contracts (zero raw
 *     colors / durations / raw font sizes, logical properties only);
 *  8. layer hygiene: unlayered, no !important (the house contract).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STYLES = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'src',
  'styles',
);
const read = (name: string) => readFileSync(path.join(STYLES, name), 'utf-8');
const strip = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat((m.match(/\n/g) ?? []).length));

const shell = strip(read('shell/chrome.css'));
const shellRaw = read('shell/chrome.css');
const shellLines = shell.split('\n');
const rawShellLines = shellRaw.split('\n');
const appShell = strip(read('shell/app-shell.css'));
const tokens = strip(read('tokens/tokens.css'));

// ── 1. the §R325.a trio migration ───────────────────────────────────
describe('r325 shell CSS contract — the §R325.a trio migration (tokens.css)', () => {
  it('aliases the shell chrome onto the --app-* seats (the 256/64/60 literals retired)', () => {
    expect(tokens).toMatch(/--sidebar-w:\s*var\(--app-sidebar-w,\s*264px\)/);
    expect(tokens).toMatch(/--sidebar-w-collapsed:\s*var\(--app-sidebar-rail,\s*72px\)/);
    expect(tokens).toMatch(/--topbar-h:\s*var\(--app-topbar-h,\s*56px\)/);
    // The retired literals never return as values.
    expect(tokens).not.toMatch(/--sidebar-w:\s*256px/);
    expect(tokens).not.toMatch(/--sidebar-w-collapsed:\s*64px/);
    expect(tokens).not.toMatch(/--topbar-h:\s*60px/);
  });

  it('re-declares no shell dimension in the P2.3 layer — one migration, one home', () => {
    expect(shell).not.toMatch(/--sidebar-w\s*:/);
    expect(shell).not.toMatch(/--topbar-h\s*:/);
    expect(shell).not.toMatch(/grid-template-columns\s*:/);
  });
});

// ── 2. the active nav grammar ───────────────────────────────────────
describe('r325 shell CSS contract — the active nav (tick + the one travelling pill)', () => {
  it('r438: the fill-wipe layer RETIRES — no .nav-fill rule paints, no child renders', () => {
    // The slab was already dead in r404 (app-shell.css `display: none` —
    // the travelling amber pill is the row's only painted ground, §4);
    // its residual computed paint (transform none + var(--app-ink) bg on
    // a display:none seat) misread as a landed ground inside the contrast
    // audits (B1 measured ink-on-ink 1.97:1 light / 1.61:1 dark from a
    // slab nothing renders). r438 retires the remnant entirely.
    expect(shell).not.toMatch(/\.nav-fill/);
    const sidebar = readFileSync(
      path.join(STYLES, '..', 'components', 'layout', 'Sidebar.tsx'),
      'utf-8',
    );
    expect(sidebar).not.toMatch(/className="nav-fill"/);
    // The containment stays for the row's own stacking scope.
    expect(shell).toMatch(/\.nav-item\s*\{[^}]*isolation:\s*isolate/);
    // The one painted ground of the active row (app-shell.css §4).
    expect(appShell).toMatch(/\.has-shell \.sb-pill\s*\{[^}]*background:/);
    expect(appShell).toMatch(
      /\.has-shell \.nav-item\.on \.nav-label[^{]*\{[^}]*color:\s*var\(--terminal-action-ink\)/,
    );
  });

  it('the tick is the --app-signal at the --app-t-hover register', () => {
    expect(shell).toMatch(
      /\.nav-item\.on::before\s*\{[^}]*background:\s*var\(--app-signal\)/,
    );
    expect(shell).toMatch(
      /\.nav-item\.on::before\s*\{[^}]*animation-duration:\s*var\(--app-t-hover\)/,
    );
  });
});

// ── 3–6. the §R325 seats ────────────────────────────────────────────
describe('r325 shell CSS contract — §R325.m/.b/.a/.k seats', () => {
  it('the role identity seat consumes all seven --app-role-pat-* patterns', () => {
    for (const key of ['student', 'faculty', 'department-head', 'dean', 'admin', 'quality', 'owner']) {
      expect(shell).toMatch(
        new RegExp(`\\.sidebar-role-id\\[data-role="${key}"\\] \\.sidebar-role-pat\\s*\\{[^}]*background-image:\\s*var\\(--app-role-pat-${key}\\)`),
      );
    }
    // The code rides the mono micro-label register, dir handled in markup.
    expect(shell).toMatch(
      /\.sidebar-role-code\s*\{[^}]*font-size:\s*var\(--fs-mono-md\)/,
    );
  });

  it('nav group headers ride the mono micro-label rung', () => {
    expect(shell).toMatch(
      /\.nav-section-label\s*\{[^}]*font-size:\s*var\(--fs-mono-md\)/,
    );
  });

  it('the top bar cluster clears the 44px target floor (§R325.b)', () => {
    expect(shell).toMatch(/\.topbar-notif\s*\{[^}]*min-block-size:\s*44px/);
    expect(shell).toMatch(/\.topbar-user-trigger\s*\{[^}]*min-block-size:\s*44px/);
    expect(shell).toMatch(/\.topbar-search input\s*\{[^}]*block-size:\s*44px/);
    // r351 A2 (Q1a): the standalone .topbar-theme toggle is RETIRED —
    // the one-tap flip lives in the user menu; the shell no longer
    // carries its CSS seat (two toggles on one screen was the r350
    // defect). The remaining cluster: search · bell · user.
  });

  it('the phone bottom nav: --app-bg ground, --app-signal marker, --app-t-page pop', () => {
    expect(shell).toMatch(/\.bottom-nav\s*\{[^}]*background:\s*var\(--app-bg\)/);
    expect(shell).toMatch(
      /\.bottom-nav-item\[aria-current="page"\]::before,[\s\S]{0,80}?\.bottom-nav-item\.active::before\s*\{[^}]*background:\s*var\(--app-signal\)/,
    );
    expect(shell).toMatch(
      /\.bottom-nav-item\.active \.bottom-nav-icon\s*\{[^}]*animation-duration:\s*var\(--app-t-page\)/,
    );
  });

  it('the shell route entrance rides --app-t-page (320ms ≤ 350)', () => {
    expect(shell).toMatch(
      /\.has-shell \.content-inner > \*\s*\{[^}]*animation-duration:\s*var\(--app-t-page\)/,
    );
  });

  it('the drawer z-run is --z-menu-drawer with the backdrop one rung under', () => {
    expect(shell).toMatch(/\.sidebar\s*\{[^}]*z-index:\s*var\(--z-menu-drawer\)/);
    expect(shell).toMatch(
      /\.sidebar-backdrop\s*\{[^}]*z-index:\s*calc\(var\(--z-menu-drawer\) - 1\)/,
    );
  });
});

// ── 7. token gates (mirrored from the sibling contracts) ────────────
describe('r325 shell CSS contract — token gates', () => {
  it('has zero raw color literals', () => {
    const HEX_COLOR = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b/;
    const FUNC_COLOR = /\b(?:rgba?|hsla?)\(/;
    const findings: string[] = [];
    shellLines.forEach((text, idx) => {
      if (!HEX_COLOR.test(text) && !FUNC_COLOR.test(text)) return;
      if ((rawShellLines[idx] ?? '').includes('color-gate: allow')) return;
      findings.push(`shell/chrome.css:${idx + 1} — ${text.trim()}`);
    });
    expect(findings, findings.join('\n')).toEqual([]);
  });

  it('font-size declarations ride tokens only', () => {
    const findings = shellLines.filter(
      (l) => /(^|[,{\s])font-size\s*:/.test(l) && !/var\(|inherit/.test(l),
    );
    expect(findings, findings.join('\n')).toEqual([]);
  });

  it('transition/animation durations ride tokens only (zero kills exempt)', () => {
    const DURATION_VAR = /var\(--(?:t-(?:micro|fast|base|slow|slower|cinema)|motion-duration-[a-z-]+|app-t-[a-z-]+)\)/;
    const TIME = /(?<![\w.])(\d+(?:\.\d+)?)(ms|s)(?![\w])/;
    const findings: string[] = [];
    shellLines.forEach((l, idx) => {
      const m = /(^|[,{\s])(transition|animation)(-[a-z-]+)?\s*:/.exec(l);
      if (!m) return;
      for (const t of l.matchAll(new RegExp(TIME.source, 'g'))) {
        const ms = parseFloat(t[1]!) * (t[2] === 's' ? 1000 : 1);
        if (ms <= 1) continue;
        if (DURATION_VAR.test(l)) continue;
        findings.push(`shell/chrome.css:${idx + 1} — ${l.trim()} (raw ${t[0]})`);
      }
    });
    expect(findings, findings.join('\n')).toEqual([]);
  });

  it('never declares physical padding-left/right or margin-left/right', () => {
    const findings = shellLines.filter((l) => /(padding|margin)-(left|right)\s*:/.test(l));
    expect(findings, findings.join('\n')).toEqual([]);
  });
});

// ── 8. layer hygiene ────────────────────────────────────────────────
describe('r325 shell CSS contract — layer hygiene', () => {
  it('the sheet is unlayered and carries no !important (the house contract)', () => {
    expect(shell).not.toMatch(/@layer\b/);
    expect(shell).not.toMatch(/!important/);
  });
});
