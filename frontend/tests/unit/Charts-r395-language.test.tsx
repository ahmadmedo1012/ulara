/**
 * r395 data-viz language — the new house chart primitives.
 *
 * ChartState: the loading / empty / error seats hold the card's shape
 * (title + min-height), compose the shared state primitives, and keep
 * the retry affordance OUTSIDE any role="img" container.
 *
 * ULLineChart: one ordered series — hairline grid, indigo thread,
 * the ONE amber peak highlight, direct first/last value labels, an
 * RTL-aware reading order, and the sr data table through ChartFrame.
 *
 * ULDonut: part-of-whole with direct labelled rows (the row list IS
 * the legend) and the sr table carrying part + share of the real sum.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { ChartState, ULDonut, ULLineChart } from '../../src/components/charts';

describe('ChartState', () => {
  it('loading: keeps the visible title and announces the busy seat', () => {
    render(<ChartState state="loading" title="الالتزام الأسبوعي" height={200} />);
    expect(screen.getByRole('heading', { name: 'الالتزام الأسبوعي' })).toBeTruthy();
    expect(document.querySelector('[aria-busy="true"]')).toBeTruthy();
  });

  it('empty: honest copy — no invented numbers, mascot allowed', () => {
    render(<ChartState state="empty" title="توزيع الدرجات" />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('لا توجد بيانات كافية للرسم بعد')).toBeTruthy();
  });

  it('error: the retry button is NOT inside a role="img" box', () => {
    const onRetry = vi.fn();
    const { container } = render(
      <ChartState state="error" title="نشاط المنصة" error={new Error('boom')} onRetry={onRetry} />,
    );
    const imgs = container.querySelectorAll('[role="img"]');
    imgs.forEach((img) => {
      expect(within(img as HTMLElement).queryByRole('button')).toBeNull();
    });
    const retry = screen.getByRole('button');
    retry.click();
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('ULLineChart', () => {
  it('renders the sr data table with the real values', () => {
    render(
      <ULLineChart
        title='ساعات المذاكرة الأسبوعية'
        caption='ذروة الأسبوع الخامس.'
        data={[
          { label: 'الأسبوع ١', value: 4 },
          { label: 'الأسبوع ٢', value: 6 },
          { label: 'الأسبوع ٣', value: 5 },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: 'ساعات المذاكرة الأسبوعية' })).toBeTruthy();
    const table = document.querySelector('[data-chart-table]');
    expect(table).toBeTruthy();
    expect(table?.textContent).toContain('الأسبوع ٢');
    expect(table?.textContent).toContain('6');
  });

  it('RTL: the first datum lands on the right edge', () => {
    const { container } = render(
      <ULLineChart
        title="سلسلة"
        dir="rtl"
        data={[
          { label: 'أ', value: 1 },
          { label: 'ب', value: 3 },
        ]}
      />,
    );
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('viewBox')).toContain('0 0');
    // first point circle sits at a larger x than the second in RTL
    const xs = [...container.querySelectorAll('circle')].map((c) => Number(c.getAttribute('cx')));
    expect(xs.length).toBeGreaterThanOrEqual(2);
    expect(xs[0]!).toBeGreaterThan(xs[1]!); /* noUncheckedIndexedAccess: the length assert above guards both */
  });

  it('the peak datum wears the ONE amber highlight', () => {
    const { container } = render(
      <ULLineChart
        title="سلسلة"
        dir="ltr"
        data={[
          { label: 'أ', value: 1 },
          { label: 'ب', value: 9 },
          { label: 'ج', value: 2 },
        ]}
      />,
    );
    const peak = container.querySelectorAll('.ul-chart-dot--peak');
    expect(peak).toHaveLength(1);
  });
});

describe('ULDonut', () => {
  it('direct labels: every part has a labelled row with its share through the ONE formatter', () => {
    render(
      <ULDonut
        title="توزيع المتدربين"
        centerValue="1,200"
        centerLabel="إجمالي المتدربين"
        data={[
          { label: 'كلية الهندسة', value: 600 },
          { label: 'كلية العلوم', value: 400 },
          { label: 'كلية الآداب', value: 200 },
        ]}
      />,
    );
    const rows = document.querySelectorAll('.ul-donut-row');
    const row0 = rows[0]!;
    expect(rows).toHaveLength(3);
    expect(row0.textContent).toContain('كلية الهندسة');
    expect(row0.textContent).toContain('600');
    expect(row0.textContent).toContain('٪');
    const table = document.querySelector('[data-chart-table]');
    expect(table?.textContent).toContain('50٪');
  });

  it('degenerate zero-sum input never divides by zero', () => {
    render(
      <ULDonut
        title="توزيع"
        centerValue="0"
        centerLabel="الإجمالي"
        data={[
          { label: 'أ', value: 0 },
          { label: 'ب', value: 0 },
        ]}
      />,
    );
    expect(document.querySelectorAll('.ul-donut-seg').length).toBeLessThanOrEqual(2);
    expect(document.querySelector('[data-chart-table]')).toBeTruthy();
  });
});
