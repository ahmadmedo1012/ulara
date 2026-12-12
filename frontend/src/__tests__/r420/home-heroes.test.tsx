/**
 * r420b slice 1 — logged-in home heroes contracts:
 *
 *  1. TeacherAttendanceRing (teacher header seat): the arc offset is
 *     the real attendance datum (100 − pct on the pathLength=100
 *     circle) and the aria line speaks the datum + the honest-empty
 *     register — a null attendance NEVER draws a fabricated arc.
 *  2. GpaCount (student momentum band): the settled GPA rides the
 *     visible-hidden twin at FULL precision (2 decimals — the datum
 *     CountIn's ceiling would round); the counting span stays
 *     aria-hidden so assistive tech never reads a mid-count frame.
 *  3. PageHeader accepts a KineticHeading node as its title (the
 *     ReactNode widening): one h1, word tiles inside, text intact.
 */
import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TeacherAttendanceRing } from '../../pages/teacher/TeacherDashboardPage';
import { GpaCount } from '../../pages/student/DashboardPage';
import { PageHeader } from '../../components/patterns/PageHeader';
import { KineticHeading } from '../../components/kinetic/KineticHeading';

afterEach(cleanup);

describe('TeacherAttendanceRing — the hero attendance arc', () => {
  it('draws the real datum: dashoffset = 100 − pct, aria speaks it', () => {
    const { container } = render(<TeacherAttendanceRing attendancePct={83.2} />);
    const img = screen.getByRole('img', { name: 'الحضور: 83.2 في المئة' });
    expect(img).toBeTruthy();
    const fill = container.querySelector('.td-hero-ring-fill') as SVGCircleElement | null;
    expect(fill).toBeTruthy();
    expect(fill!.style.strokeDashoffset).toBe('16.8');
  });

  it('honest-empty: null attendance draws nothing and says so', () => {
    const { container } = render(<TeacherAttendanceRing attendancePct={null} />);
    expect(screen.getByRole('img', { name: 'الحضور: لا سجلات بعد' })).toBeTruthy();
    const fill = container.querySelector('.td-hero-ring-fill') as SVGCircleElement | null;
    expect(fill!.style.strokeDashoffset).toBe('100');
    expect(container.querySelector('.td-hero-ring-num')?.textContent).toBe('—');
  });

  it('clamps a poisoned datum instead of over-drawing the arc', () => {
    const { container } = render(<TeacherAttendanceRing attendancePct={140} />);
    const fill = container.querySelector('.td-hero-ring-fill') as SVGCircleElement | null;
    expect(fill!.style.strokeDashoffset).toBe('0');
  });
});

describe('GpaCount — the momentum GPA counts once, reads settled', () => {
  it('settled 2-decimal datum on the hidden twin; counting span hidden from AT', () => {
    const { container } = render(<GpaCount value={3.42} />);
    const hidden = container.querySelector('.visually-hidden');
    expect(hidden?.textContent).toBe('3.42');
    const counting = container.querySelector('[aria-hidden="true"]');
    expect(counting).toBeTruthy();
    expect(counting).not.toBe(hidden);
  });
});

describe('PageHeader × KineticHeading — the widened title seat', () => {
  it('renders one h1 whose text is the sentence, words as tiles', () => {
    const { container } = render(
      <PageHeader title={<KineticHeading text="لوحة التحكم" />} />,
    );
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('لوحة التحكم');
    expect(container.querySelectorAll('.kh-word')).toHaveLength(2);
  });
});
