/**
 * lh-floor-css.test.ts — the r415 SUBAGENT-A visual-fix contract (jsdom).
 *
 * The M3 fixes are CSS-declaration repairs (no TSX markup changed), so
 * the honest jsdom assertion is the stylesheet source itself: the two
 * repaired rules must ride the token rung `--lh-normal` (1.4 — the
 * nearest line-height token at/above the Arabic floor 1.35×fs, AGENTS
 * §6), and the raw literals they replaced must stay gone. Parsing the
 * sheet source (not compiling it) is deliberate: jsdom does not apply
 * stylesheets, so a getComputedStyle probe here would assert nothing.
 *
 * Measured provenance: docs/audits/20261211/SUBAGENT-A-VISUAL.md F1+F2.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const STYLES = resolve(dirname(__filename), '../../../src/styles');

function ruleBody(css: string, selector: string): string {
  // Exact-class match: the candidate's selector must carry the target
  // as a whole token NOT followed by a pseudo/companion class — so
  // `.topbar-title:focus-visible` never stands in for `.topbar-title`.
  // ALL matching blocks are joined (a selector may legitimately have
  // a base block + responsive twins) — the contract holds across them.
  const esc = selector.replace(/[.]/g, '\\$&');
  const re = new RegExp(`(^|[,\\s)])${esc}\\s*$`);
  const candidates = css
    .split('}')
    .filter((chunk) => chunk.includes('{'))
    .filter((chunk) => {
      const selPart = chunk.slice(0, chunk.indexOf('{')).trim();
      return selPart.split(/\n|,/).map((s) => s.trim()).some((s) => re.test(s));
    });
  expect(candidates.length, `selector ${selector} found in sheet`).toBeGreaterThan(0);
  return candidates.map((chunk) => chunk.slice(chunk.indexOf('{') + 1)).join('\n');
}

describe('r415 F1 — /404 title rides the Arabic line-height floor', () => {
  const css = readFileSync(resolve(STYLES, 'errors.css'), 'utf8');
  const body = ruleBody(css, '.p369-t5.p369-t5-err .p369-h1');

  it('the error-sheet title rule uses var(--lh-normal)', () => {
    expect(body).toContain('line-height: var(--lh-normal)');
  });

  it('the under-floor --lh-tight seat is gone from the rule', () => {
    expect(body).not.toContain('--lh-tight');
  });
});

describe('r415 F2 — the shell topbar title rides the floor, no raw literals', () => {
  const css = readFileSync(resolve(STYLES, 'layout.css'), 'utf8');
  const body = ruleBody(css, '.topbar-title');

  it('the topbar-title rule uses var(--lh-normal)', () => {
    expect(body).toContain('line-height: var(--lh-normal)');
  });

  it('no raw line-height literal remains in the rule', () => {
    expect(body).not.toMatch(/line-height:\s*\d/);
  });
});

describe('r415 — the token rung itself clears the Arabic floor', () => {
  const tokens = readFileSync(resolve(STYLES, 'tokens/tokens.css'), 'utf8');

  it('--lh-normal is defined at ≥ 1.35', () => {
    const m = tokens.match(/--lh-normal:\s*([\d.]+)/);
    expect(m).not.toBeNull();
    expect(parseFloat(m![1] as string)).toBeGreaterThanOrEqual(1.35);
  });
});
