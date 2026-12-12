/**
 * stage2-batch2-css.test.ts — Stage 2 batch 2 pins (measured 2026-12-12
 * from the PUBLIC sweep artifact of run 48943671837 + a local probe).
 *
 *   · PUBLIC `NUMBER_GLUED_TO_LETTERS` 98 = legal section bars: the
 *     circled index («01», aria-hidden) glued to the Arabic title in
 *     the text the TOC collects («01ما الذي نجمعه»). usePageSections
 *     must name a bar by its title alone (the ScrollSpine rule).
 *   · PUBLIC `SMALL_TAP_TARGETS` 6 = .cs-head-link on /campus measured
 *     39–41px wide at <430px (min-block-size 44px existed; the inline
 *     axis had no floor). The class must carry the same 44px floor
 *     on its inline axis.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '');

const kit = read('src/pages/public-kit/kit.tsx');
const campus = stripComments(read('src/styles/campus-surfaces.css'));

describe('stage2 batch-2 · legal TOC labels', () => {
  it('tocLabel reads the bar title, not the glued raw text', () => {
    const fn = kit.match(/function tocLabel[\s\S]*?\n\}/)?.[0] ?? '';
    expect(fn).toMatch(/\.lg-bar-title/);
    expect(fn).not.toMatch(/el\.textContent/);
  });

  it('the collector uses tocLabel for unnamed sections', () => {
    expect(kit).toMatch(/getAttribute\('aria-label'\) \?\? tocLabel\(el\)/);
  });
});

describe('stage2 batch-2 · campus head-link touch floor', () => {
  it('.cs-head-link carries a 44px inline-axis floor', () => {
    expect(campus).toMatch(/\.cs-head-link\s*\{[^}]*min-inline-size:\s*44px/);
    expect(campus).toMatch(/\.cs-head-link\s*\{[^}]*padding-inline:/);
  });
});
