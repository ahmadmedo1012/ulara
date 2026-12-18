/**
 * r444 — the frontend primitives' DATA contracts, pinned DB-free.
 *
 * These are the data-bearing atoms the authenticated product speaks
 * (R189 «سجلّ أُلارا» + r351 A2 bidi). They had ZERO dedicated tests;
 * this file pins their geometry and bidi/a11y contracts so they cannot
 * silently drift:
 *
 *  1. Num — the r351 A2 bidi isolate: every number-with-adjacent-symbol
 *     run renders inside <bdi dir="ltr">, so the digit run + its unit
 *     keep the author's visual order while the Arabic paragraph flows
 *     RTL around it. A bare span would scramble «(80%+)» in RTL.
 *  2. Sparkline — the coordinate geometry: x/y from the real points,
 *     with the honest-flat edge (single point / all-equal series must
 *     NOT produce NaN/Infinity coords — span || 1, step 0).
 *  3. ProgressRing — the clamp + dasharray: NaN/∞/out-of-range clamp to
 *     an honest 0–100 (aria-valuenow + strokeDasharray), never a
 *     fabricated arc; the dash fraction is the REAL value.
 *  4. PageGlyph — the decorative seat: aria-hidden, never announced.
 *
 * No component source is touched — pure contract pinning.
 */
import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { Num } from '../../src/components/primitives/Num';
import { Sparkline, ProgressRing, StatStrip, LedgerPanel, LedgerRow } from '../../src/components/primitives/Ledger';
import { PageGlyph } from '../../src/components/primitives/PageGlyph';
import { Button, Input, FormField } from '../../src/components/primitives/Form';
import { PermissionDeniedState } from '../../src/components/primitives/States';

afterEach(cleanup);

describe('Num — the bidi-isolate contract (r351 A2)', () => {
  it('renders the mixed run inside a dir="ltr" <bdi>, text intact', () => {
    const { container } = render(<Num>80%+</Num>);
    const bdi = container.querySelector('bdi');
    expect(bdi).toBeTruthy();
    expect(bdi!.getAttribute('dir')).toBe('ltr');
    expect(bdi!.textContent).toBe('80%+');
  });

  it('an optional className lands on the isolate', () => {
    const { container } = render(
      <Num className="stat-value">100%</Num>,
    );
    const bdi = container.querySelector('bdi');
    expect(bdi!.getAttribute('class')).toBe('stat-value');
  });
});

describe('Sparkline — the coordinate geometry', () => {
  it('maps a 2-point series to the computed polyline coords', () => {
    // defaults width=80, height=20: step=(80-2)/(2-1)=78
    // x=1+i*step; y=18-((p-min)/span)*16  → min at y=18 (bottom), max at y=2 (top)
    const { container } = render(
      <Sparkline points={[0, 10]} ariaLabel="المعدل التراكمي عبر الفصول" />,
    );
    const line = container.querySelector('polyline');
    expect(line).toBeTruthy();
    expect(line!.getAttribute('points')).toBe('1.0,18.0 79.0,2.0');
    // default tone 'accent' → the accent token stroke
    expect(line!.getAttribute('stroke')).toBe('var(--accent)');
  });

  it('a single point renders an honest FLAT line (no NaN/Infinity)', () => {
    const { container } = render(
      <Sparkline points={[5]} ariaLabel="نقطة واحدة" />,
    );
    const line = container.querySelector('polyline');
    // step=0, span=1 → one point at the bottom baseline
    expect(line!.getAttribute('points')).toBe('1.0,18.0');
  });

  it('an all-equal series stays flat (span || 1 guards divide-by-zero)', () => {
    const { container } = render(
      <Sparkline points={[7, 7, 7]} ariaLabel="ثابت" />,
    );
    const line = container.querySelector('polyline');
    expect(line!.getAttribute('points')).toBe('1.0,18.0 40.0,18.0 79.0,18.0');
  });

  it('is a chart (role=img) carrying its text alternative', () => {
    const { container } = render(
      <Sparkline points={[0, 10]} ariaLabel="المعدل التراكمي عبر الفصول" />,
    );
    const svg = container.querySelector('svg');
    expect(svg!.getAttribute('role')).toBe('img');
    expect(svg!.getAttribute('aria-label')).toBe('المعدل التراكمي عبر الفصول');
  });
});

describe('ProgressRing — clamp + dasharray', () => {
  it('draws the real fraction: dash = v/100 of the circumference', () => {
    // defaults size=112, thickness=8: r=52, c=2πr=326.7256… → "326.73"
    // value=50 → dash=(50/100)*c=163.3628 → "163.36"
    const { container } = render(<ProgressRing value={50} ariaLabel="اكتمال الملف" />);
    const fill = container.querySelector('.ring-fill');
    expect(fill).toBeTruthy();
    expect(fill!.getAttribute('stroke-dasharray')).toBe('163.36 326.73');
  });

  it('a full value fills the whole ring', () => {
    const { container } = render(<ProgressRing value={100} ariaLabel="اكتمال" />);
    const fill = container.querySelector('.ring-fill');
    expect(fill!.getAttribute('stroke-dasharray')).toBe('326.73 326.73');
  });

  it('NaN / Infinity clamp to an honest 0 — never a fabricated arc', () => {
    const { container } = render(<ProgressRing value={Number.NaN} ariaLabel="غير معروف" />);
    const svg = container.querySelector('svg');
    expect(svg!.getAttribute('aria-valuenow')).toBe('0');
    const fill = container.querySelector('.ring-fill');
    expect(fill!.getAttribute('stroke-dasharray')).toBe('0.00 326.73');
  });

  it('out-of-range values clamp to 0–100', () => {
    const high = render(<ProgressRing value={150} ariaLabel="زائد" />);
    expect(high.container.querySelector('svg')!.getAttribute('aria-valuenow')).toBe('100');
    cleanup();
    const low = render(<ProgressRing value={-20} ariaLabel="ناقص" />);
    expect(low.container.querySelector('svg')!.getAttribute('aria-valuenow')).toBe('0');
  });

  it('is a progressbar with the 0–100 range and the 12-o\'clock rotate', () => {
    const { container } = render(<ProgressRing value={50} ariaLabel="اكتمال الملف" />);
    const svg = container.querySelector('svg');
    expect(svg!.getAttribute('role')).toBe('progressbar');
    expect(svg!.getAttribute('aria-valuemin')).toBe('0');
    expect(svg!.getAttribute('aria-valuemax')).toBe('100');
    expect(svg!.getAttribute('aria-valuenow')).toBe('50');
    // size/2 = 56 → rotate(-90 56 56) moves the dasharray start to 12 o'clock
    expect(container.querySelector('g')!.getAttribute('transform')).toBe('rotate(-90 56 56)');
  });
});

describe('PageGlyph — the decorative seat (r389 Q5)', () => {
  it('renders aria-hidden with the page-glyph seat class', () => {
    const { container } = render(<PageGlyph icon={Building2} />);
    const glyph = container.querySelector('.page-glyph');
    expect(glyph).toBeTruthy();
    expect(glyph!.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('StatStrip — the typographic KPI strip', () => {
  it('renders each cell as a dl: mono label over the value, optional trend tone', () => {
    const { container } = render(
      <MemoryRouter>
        <StatStrip
          ariaLabel="مؤشرات الفصل"
          cells={[
            { label: 'المعدل التراكمي', value: '3.52', trend: '+0.18', trendTone: 'up' },
            { label: 'السجلات', value: '128' },
          ]}
        />
      </MemoryRouter>,
    );
    const strip = container.querySelector('.stat-strip');
    expect(strip).toBeTruthy();
    expect(strip!.getAttribute('aria-label')).toBe('مؤشرات الفصل');
    expect(container.querySelector('.stat-label')!.textContent).toBe('المعدل التراكمي');
    expect(container.querySelector('.stat-value')!.textContent).toBe('3.52');
    const trend = container.querySelector('.stat-trend.up');
    expect(trend).toBeTruthy();
    expect(trend!.textContent).toBe('+0.18');
  });

  it('a cell with a destination renders as a navigable link', () => {
    const { container } = render(
      <MemoryRouter>
        <StatStrip ariaLabel="مؤشرات" cells={[{ label: 'المعدل', value: '3.5', to: '/student/gpa' }]} />
      </MemoryRouter>,
    );
    const link = container.querySelector('.stat-cell-link');
    expect(link).toBeTruthy();
    expect(link!.tagName).toBe('A');
  });
});

describe('LedgerPanel — the labelled region with a real h2 title', () => {
  it('renders a section with aria-label and a REAL h2 ledger-title + mono tag', () => {
    const { container } = render(
      <LedgerPanel title="قائمة المحاضرات" tag="02" ariaLabel="لوحة المحاضرات">
        <div>محتوى</div>
      </LedgerPanel>,
    );
    const panel = container.querySelector('.ledger');
    expect(panel).toBeTruthy();
    expect(panel!.getAttribute('aria-label')).toBe('لوحة المحاضرات');
    const h2 = container.querySelector('.ledger-title');
    expect(h2).toBeTruthy();
    expect(h2!.tagName).toBe('H2');
    expect(h2!.textContent).toBe('قائمة المحاضرات');
    expect(container.querySelector('.ledger-tag')!.textContent).toBe('02');
  });

  it('a zone tint lands on the section class', () => {
    const { container } = render(
      <LedgerPanel zone="sky" ariaLabel="لوحة">
        <div>م</div>
      </LedgerPanel>,
    );
    expect(container.querySelector('.ledger.zone-sky')).toBeTruthy();
  });
});

describe('LedgerRow — the repeating data row', () => {
  it('renders the lead / what / tail anatomy with a bold lead label', () => {
    const { container } = render(
      <LedgerRow leadLabel="09:00" lead="القاعة أ" title="محاضرة الخوارزميات" subtitle="30 طالبًا" />,
    );
    expect(container.querySelector('.ledger-row')).toBeTruthy();
    expect(container.querySelector('.ledger-lead b')!.textContent).toBe('09:00');
    expect(container.querySelector('.ledger-what')!.textContent).toContain('محاضرة الخوارزميات');
    expect(container.querySelector('.ledger-what small')!.textContent).toBe('30 طالبًا');
  });

  it('a row with a destination renders the WHOLE row as a link', () => {
    const { container } = render(
      <MemoryRouter>
        <LedgerRow title="محاضرة" to="/campus/lectures/1" />
      </MemoryRouter>,
    );
    const link = container.querySelector('.ledger-row-link');
    expect(link).toBeTruthy();
    expect(link!.tagName).toBe('A');
  });
});

describe('Button — loading, reason, and the label roll', () => {
  it('loading swaps to the spinner, hides the real label, sets aria-busy + disabled', () => {
    const { container } = render(<Button loading>حفظ</Button>);
    const btn = container.querySelector('button')!;
    const spinner = container.querySelector('.spinner');
    expect(spinner).toBeTruthy();
    expect(spinner!.getAttribute('aria-hidden')).toBe('true');
    // the real label survives in a visually-hidden span (SR name intact)
    expect(container.querySelector('.visually-hidden')!.textContent).toBe('حفظ');
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute('aria-busy')).toBe('true');
    expect(btn.getAttribute('data-loading')).toBe('true');
  });

  it('a disabled button with a reason announces WHY (sr-only + aria-describedby + title)', () => {
    const { container } = render(
      <Button disabled reason="لا يوجد اتصال الآن">حفظ</Button>,
    );
    const btn = container.querySelector('button')!;
    const sr = container.querySelector('.sr-only');
    expect(sr).toBeTruthy();
    expect(sr!.textContent).toBe('لا يوجد اتصال الآن');
    expect(btn.getAttribute('aria-describedby')).toBe(sr!.id);
    expect(btn.getAttribute('title')).toBe('لا يوجد اتصال الآن');
  });

  it('a plain-text label rolls with an aria-hidden duplicate (name stays one copy)', () => {
    const { container } = render(<Button>حفظ</Button>);
    const btn = container.querySelector('button')!;
    expect(container.querySelector('.btn-motion-label')).toBeTruthy();
    const dup = container.querySelector('.btn-motion-label-dup');
    expect(dup).toBeTruthy();
    expect(dup!.getAttribute('aria-hidden')).toBe('true');
    expect(btn.getAttribute('data-motion-label')).toBe('true');
  });

  it('a decorative trailing icon is aria-hidden (never pollutes the name)', () => {
    const { container } = render(
      <Button iconRight={<Building2 />}>حفظ</Button>,
    );
    const btn = container.querySelector('button')!;
    const iconWrap = container.querySelector('.btn-motion-icon');
    expect(iconWrap).toBeTruthy();
    expect(iconWrap!.getAttribute('aria-hidden')).toBe('true');
    expect(btn.getAttribute('data-motion-icon')).toBe('true');
  });
});

describe('Input — the loading affix and the error state', () => {
  it('loading wraps the input in an affix with aria-busy + an aria-hidden spinner', () => {
    const { container } = render(<Input loading placeholder="بحث" />);
    const affix = container.querySelector('.input-affix');
    expect(affix).toBeTruthy();
    expect(affix!.getAttribute('data-loading')).toBe('true');
    const input = container.querySelector('input')!;
    expect(input.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.input-affix-spinner')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('error marks the input invalid + carries the error class', () => {
    const { container } = render(<Input error placeholder="بريد" />);
    const input = container.querySelector('input')!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.className).toContain('input-error');
  });
});

describe('FormField — the full ARIA association contract', () => {
  it('htmlFor-wires the label, marks the control invalid, and points aria-describedby at hint + error', () => {
    const { container } = render(
      <FormField label="الدرجة" hint="من 0 إلى 100" error="قيمة غير صالحة">
        <Input type="number" />
      </FormField>,
    );
    const label = container.querySelector('.form-field-label')!;
    const input = container.querySelector('input')!;
    expect(label.tagName).toBe('LABEL');
    expect(label.getAttribute('for')).toBe(input.id);
    expect(input.id).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const described = input.getAttribute('aria-describedby') ?? '';
    expect(described).toContain(`${input.id}-hint`);
    expect(described).toContain(`${input.id}-error`);
  });

  it('the error message is role="alert" and the hint is a separate node', () => {
    const { container } = render(
      <FormField label="الدرجة" hint="تلميح" error="خطأ">
        <Input type="number" />
      </FormField>,
    );
    const alert = container.querySelector('.form-field-error');
    expect(alert).toBeTruthy();
    expect(alert!.getAttribute('role')).toBe('alert');
    expect(alert!.textContent).toBe('خطأ');
    expect(container.querySelector('.form-field-hint')!.textContent).toBe('تلميح');
  });
});

describe('PermissionDeniedState — the 403 surface (not a crash)', () => {
  it('renders an alert region with the honest default title + detail', () => {
    const { container } = render(<PermissionDeniedState />);
    const region = container.querySelector('.state-error');
    expect(region).toBeTruthy();
    expect(region!.getAttribute('role')).toBe('alert');
    expect(container.querySelector('.state-title')!.textContent).toBe('لا تملك صلاحية الوصول');
    expect(container.querySelector('.state-desc')!.textContent).toBe(
      'هذا القسم متاح لأدوار أو صلاحيات محددة فقط.',
    );
    expect(container.querySelector('.state-illustration')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('a provided detail replaces the default copy', () => {
    const { container } = render(
      <PermissionDeniedState detail="هذا القسم يتطلب دور المدير" />,
    );
    expect(container.querySelector('.state-desc')!.textContent).toBe('هذا القسم يتطلب دور المدير');
  });

  it('onBack renders the go-back action (the fix is NOT retry)', () => {
    const { container } = render(<PermissionDeniedState onBack={() => undefined} />);
    const btn = container.querySelector('button');
    expect(btn).toBeTruthy();
    expect(btn!.textContent).toContain('العودة للوحة التحكم');
  });
});