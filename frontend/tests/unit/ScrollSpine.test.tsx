/**
 * ScrollSpine — unit pins (r378 WP1, D04).
 *
 * The shared spine inherits the retired ScrollProgress's seat contract
 * (the `.content` retarget, r157 6A4-2) and adds the landing jar's
 * honesty contract (r369):
 *
 *   1. under minSections (default 3) the public spine renders NOTHING
 *      (D04: “every public page with three or more sections”);
 *   2. with 3+ named sections and a long page: rail + numbered chip
 *      «القسم N من M» + pip track + active-section label;
 *   3. the chip's visible text is aria-hidden with ONE polite live
 *      region — the landing jar's a11y pattern (no double reading, and
 *      the sweep's overlap probe never mistakes the chip for content);
 *   4. mode="scroll" (the app shell): the rail shows even with zero
 *      indexed sections — the reader still gets the line;
 *   5. the chip stays hidden on short surfaces (minSpan) — a
 *      two-screen page needs no compass;
 *   6. the rail reads the ELEMENT scroller when a targetRef is given
 *      (the shell's `.content`), the window otherwise — the ref-timing
 *      trap is pinned: the target is read after mount, never frozen
 *      null.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { ScrollSpine } from '../../src/components/layout/ScrollSpine';

/* ── fixtures ───────────────────────────────────────────────────── */

function ThreeSections() {
  return (
    <main>
      <section id="s1" aria-label="الأول"><h2>الأول</h2></section>
      <section id="s2" aria-label="الثاني"><h2>الثاني</h2></section>
      <section id="s3" aria-label="الثالث"><h2>الثالث</h2></section>
    </main>
  );
}

function TwoSections() {
  return (
    <main>
      <section id="s1" aria-label="الأول"><h2>الأول</h2></section>
      <section id="s2" aria-label="الثاني"><h2>الثاني</h2></section>
    </main>
  );
}

beforeEach(() => {
  // a long window by default (span 5000/800 = 6.25 ≥ 1.6)
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    value: 5000, configurable: true, writable: true,
  });
  Object.defineProperty(window, 'innerHeight', {
    value: 800, configurable: true, writable: true,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/* ── 1. the public gate: three or more sections ─────────────────── */

describe('ScrollSpine (public mode)', () => {
  it('renders nothing with fewer than three named sections', async () => {
    const { container } = render(
      <MemoryRouter>
        <ScrollSpine />
        <TwoSections />
      </MemoryRouter>,
    );
    // let the collect effects settle
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(container.querySelector('.ula-spine')).toBeNull();
  });

  it('renders rail + numbered chip on a three-section page', async () => {
    const { container } = render(
      <MemoryRouter>
        <ScrollSpine />
        <ThreeSections />
      </MemoryRouter>,
    );
    await waitFor(() => expect(container.querySelector('.ula-spine-chip')).not.toBeNull());
    expect(container.querySelector('.ula-spine-rail')).not.toBeNull();
    const chip = container.querySelector('.ula-spine-chip')!;
    expect(chip.getAttribute('aria-hidden')).toBe('true');
    expect(chip.textContent).toContain('القسم');
    expect(chip.textContent).toContain('من');
    expect(chip.textContent).toContain('3');
    // the pip track carries one pip per section
    expect(chip.querySelectorAll('.ula-spine-chip-pip')).toHaveLength(3);
    // the active-section label names the first section (progress 0 → «القسم 1»)
    expect(chip.querySelector('.ula-spine-chip-label')?.textContent).toBe('الأول');
  });

  it('one polite live region carries the announcement (the jar contract)', async () => {
    const { container } = render(
      <MemoryRouter>
        <ScrollSpine />
        <ThreeSections />
      </MemoryRouter>,
    );
    await waitFor(() => expect(container.querySelector('.ula-spine-chip')).not.toBeNull());
    const live = container.querySelector('[role="status"][aria-live="polite"]');
    expect(live).not.toBeNull();
    expect(live?.textContent).toContain('القسم 1 من 3');
    // the visible chip text is aria-hidden so the sentence is read once
    expect(container.querySelectorAll('[aria-live]')).toHaveLength(1);
  });

  it('keeps the chip off short pages (minSpan) — the rail stays (3+ sections = a spine page)', async () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      value: 1000, configurable: true, writable: true,
    }); // span 1000/800 = 1.25 < 1.6
    const { container } = render(
      <MemoryRouter>
        <ScrollSpine />
        <ThreeSections />
      </MemoryRouter>,
    );
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(container.querySelector('.ula-spine-chip')).toBeNull();
    // the rail is position feedback for the 25% that does scroll
    expect(container.querySelector('.ula-spine-rail')).not.toBeNull();
  });
});

/* ── 4. the shell mode: the line always shows ───────────────────── */

describe('ScrollSpine (shell mode)', () => {
  it('shows the rail with zero indexed sections (mode="scroll")', async () => {
    const { container } = render(
      <MemoryRouter>
        <ScrollSpine variant="shell" mode="scroll" />
        <main><p>no sections at all</p></main>
      </MemoryRouter>,
    );
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(container.querySelector('.ula-spine-rail')).not.toBeNull();
    expect(container.querySelector('.ula-spine-chip')).toBeNull();
    expect(container.querySelector('.ula-spine--shell')).not.toBeNull();
  });
});

/* ── 6. the scroller retarget (the ScrollProgress inheritance) ──── */

describe('ScrollSpine (scroller retarget)', () => {
  function ShellWithContent() {
    const contentRef = useRef<HTMLDivElement>(null);
    return (
      <MemoryRouter>
        <ScrollSpine variant="shell" mode="scroll" targetRef={contentRef} />
        <main>
          <div className="content" ref={contentRef}>
            <ThreeSections />
          </div>
        </main>
      </MemoryRouter>
    );
  }

  it('reads the element scroller AFTER mount — the ref-timing trap stays closed', async () => {
    const { container } = render(<ShellWithContent />);
    await waitFor(() => expect(container.querySelector('.ula-spine-rail')).not.toBeNull());
    // the chip needs a long element: make .content tall now that the ref is live
    const content = container.querySelector('.content') as HTMLElement;
    Object.defineProperty(content, 'scrollHeight', { value: 6000, configurable: true, writable: true });
    Object.defineProperty(content, 'clientHeight', { value: 800, configurable: true, writable: true });
    // a resize re-measures (the geometry listener)
    await act(async () => {
      window.dispatchEvent(new Event('resize'));
      await new Promise((r) => setTimeout(r, 30));
    });
    await waitFor(() => expect(container.querySelector('.ula-spine-chip')).not.toBeNull());
    // and the fill follows the element's own scroll, not the window's
    const fill = container.querySelector('.ula-spine-rail-fill') as HTMLElement;
    Object.defineProperty(content, 'scrollTop', { value: 2600, configurable: true, writable: true });
    await act(async () => {
      content.dispatchEvent(new Event('scroll'));
      await new Promise((r) => setTimeout(r, 30));
    });
    await waitFor(() => expect(fill.style.transform).toBe('scaleX(0.5)'));
  });
});
