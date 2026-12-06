import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { T0TwinStrip } from '../../src/components/landing/experience/twin/T0Twin';
import { STORY_BEATS, STORY_DEMO_LABEL } from '../../src/components/landing/experience/story';

describe('T0 twin — the static comic layer', () => {
  it('prints one figure per story beat in RTL reading order', () => {
    const { container } = render(<T0TwinStrip />);
    const figures = container.querySelectorAll('figure.exp-twin-figure');
    expect(figures).toHaveLength(STORY_BEATS.length);
    const titles = Array.from(container.querySelectorAll('.exp-twin-title')).map((t) => t.textContent);
    expect(titles).toEqual(STORY_BEATS.map((b) => b.title));
  });

  it('every figure carries a calm alt (aria-label) and a figcaption', () => {
    const { container } = render(<T0TwinStrip />);
    for (const beat of STORY_BEATS) {
      const svg = container.querySelector(`[aria-label="${beat.alt}"]`);
      expect(svg, `alt for ${beat.title}`).not.toBeNull();
      expect(svg?.getAttribute('role')).toBe('img');
    }
    expect(container.querySelectorAll('figcaption').length).toBe(STORY_BEATS.length);
  });

  it('labels demo plates and ships zero async images (no layout-shift source)', () => {
    const { container } = render(<T0TwinStrip />);
    expect(container.querySelectorAll('img')).toHaveLength(0);
    const demos = STORY_BEATS.filter((b) => b.demo);
    expect(container.querySelectorAll('.exp-twin-demo')).toHaveLength(demos.length);
    expect(container.querySelector('.exp-twin-demo')?.textContent).toBe(STORY_DEMO_LABEL);
  });

  it('every plate fixes its geometry: viewBox + aspect ratio (zero CLS)', () => {
    const { container } = render(<T0TwinStrip />);
    const plates = container.querySelectorAll('svg.exp-twin-plate');
    expect(plates.length).toBeGreaterThan(0);
    for (const plate of plates) expect(plate.getAttribute('viewBox')).toBe('0 0 1000 620');
  });

  it('the Act III station picker is keyboard-operable with a polite live region', () => {
    const { container } = render(<T0TwinStrip />);
    const buttons = container.querySelectorAll<HTMLButtonElement>('.exp-twin-station');
    expect(buttons).toHaveLength(20);

    const status = container.querySelector('.exp-twin-picker-status');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent).toContain('لم تُرسم');

    const first = buttons[0]!;
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(first.getAttribute('aria-pressed')).toBe('true');
    expect(status?.textContent).toContain('خُتمت');
    expect(status?.textContent).toContain('القراءة');

    // arrows move focus right-to-left (RTL): ArrowLeft advances to next station
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect((document.activeElement as HTMLElement | null)?.dataset.station).toBe('1');

    // Backspace lifts the last seal
    fireEvent.keyDown(container.querySelector('.exp-twin-picker')!, { key: 'Backspace' });
    expect(first.getAttribute('aria-pressed')).toBe('false');

    // arrow keys work both ways; clamp at the edges
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect((document.activeElement as HTMLElement | null)?.dataset.station).toBe('0');
  });

  it('Act II rotates the three roles in order: student, professor, institution', () => {
    const act2 = STORY_BEATS.filter((b) => b.act === 2).map((b) => b.role);
    expect(act2).toEqual(['student', 'teacher', 'institution']);
  });
});
