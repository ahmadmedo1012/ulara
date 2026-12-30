/** r397 MT-B7 — editorial ink plate seed/render and seat pins. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  EditorialAboutPlate,
  EDITORIAL_ABOUT_SEED,
} from '../../src/components/landing/ink/editorial-about';
import {
  EditorialHowPlate,
  EDITORIAL_HOW_SEED,
} from '../../src/components/landing/ink/editorial-how';
import {
  EditorialHelpPlate,
  EDITORIAL_HELP_SEED,
} from '../../src/components/landing/ink/editorial-help';
import {
  EditorialBrandPlate,
  EDITORIAL_BRAND_SEED,
} from '../../src/components/landing/ink/editorial-brand';

const PLATES: [string, (props: { title?: string }) => JSX.Element][] = [
  ['about', EditorialAboutPlate],
  ['how', EditorialHowPlate],
  ['help', EditorialHelpPlate],
  ['brand', EditorialBrandPlate],
];
const src = (rel: string) => readFileSync(resolve(process.cwd(), 'src', rel), 'utf8');

describe('MT-B7 editorial ink plates — seed 20261206', () => {
  it('pins all four plates to the r397 seed family', () => {
    expect([
      EDITORIAL_ABOUT_SEED,
      EDITORIAL_HOW_SEED,
      EDITORIAL_HELP_SEED,
      EDITORIAL_BRAND_SEED,
    ]).toEqual([20261206, 20261206, 20261206, 20261206]);
  });

  it('renders decorative, fixed 400:260 SVG plates with deterministic engraved strokes', () => {
    for (const [name, Plate] of PLATES) {
      const first = render(<Plate />);
      const host = first.container.querySelector('.ink-plate');
      expect(host?.getAttribute('aria-hidden'), name).toBe('true');
      const svg = first.container.querySelector('svg');
      expect(svg?.getAttribute('viewBox'), name).toBe('0 0 400 260');
      expect(svg?.getAttribute('aria-hidden'), name).toBe('true');
      expect(svg?.querySelectorAll('path').length, name).toBeGreaterThan(8);
      const markup = first.container.innerHTML;
      first.unmount();
      expect(render(<Plate />).container.innerHTML, name).toBe(markup);
    }
  });

  it('uses the accessible-name contract when a plate is meaningful', () => {
    const { container } = render(<EditorialAboutPlate title="بيان أُلارا" />);
    const host = container.querySelector('.ink-plate');
    expect(host?.getAttribute('role')).toBe('img');
    expect(host?.getAttribute('aria-label')).toBe('بيان أُلارا');
    expect(host?.hasAttribute('aria-hidden')).toBe(false);
  });

  it('pins the editorial seats and keeps the canonical brand construction drawing', () => {
    /* r420e · A — the about/help wireframe plate seats are retired
     * (placeholder frames pushing real content below the fold; the
     * heads are type-only now). The plate components and their
     * render/seed contracts above stay pinned. P20 retired the colleges
     * «how» drawing too; the page is pinned to its real content, and the
     * brand seat stays. */
    expect(src('pages/PublicPages.tsx')).not.toContain('<EditorialAboutPlate />');
    expect(src('pages/PublicPages.tsx')).not.toContain('<EditorialHelpPlate />');
    const colleges = src('pages/colleges/CollegePages.tsx');
    expect(colleges).not.toContain('<EditorialHowPlate />');
    expect(colleges).toContain('title="كلياتك تُبنى على أُلارا"');
    expect(colleges).toContain('<RowList aria-label=');
    expect(colleges).toContain('to={`/colleges/${c.id}`}');
    expect(colleges).toContain('كيف تُبنى كليات مؤسستك');
    for (const step of ['الهيكل الأكاديمي', 'المقرّرات والمحتوى', 'العزل والملكية']) {
      expect(colleges).toContain(`<h3 className="r405-how-title">${step}</h3>`);
    }
    expect(src('pages/BrandPage.tsx')).toContain('<EditorialBrandPlate />');
    expect(src('pages/BrandPage.tsx')).toContain('MARK_VESSEL_PATH');
    expect(src('pages/colleges/CollegePages.tsx')).not.toContain('plan="plan-campus"');
  });

  it('keeps the new plates tokens-only and free of embedded raster art', () => {
    for (const name of ['about', 'how', 'help', 'brand']) {
      const file = `components/landing/ink/editorial-${name}.tsx`;
      const text = src(file);
      expect(text, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(text, file).not.toMatch(/rgb\(/);
      expect(text.toLowerCase(), file).not.toMatch(/\.(webp|png|jpe?g)\b|<image\b/);
    }
  });
});
