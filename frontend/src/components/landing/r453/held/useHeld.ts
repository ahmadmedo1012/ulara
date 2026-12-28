import { useLayoutEffect, useRef } from 'react';
import { getLenis } from '../../../../lib/motion/sheetLenis';
import './held.css';

const MOTION = '(prefers-reduced-motion: no-preference)';

/**
 * Holds a section on screen while ordinary scrolling steps through it. The
 * page's own scroll is never captured: the stage is sticky and an empty run
 * after it supplies the distance, both from CSS, so the page has its final
 * height on first render.
 */
/** `off` is a media query for screens where the section has its own pinned layout. */
export function useHeld(steps: number, onStep: (step: number) => void, off?: string) {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement | null>(null);
  const run = useRef<HTMLDivElement>(null);
  /** How far the stage rides above the screen while held. */
  const rest = useRef(0);
  const report = useRef(onStep);
  report.current = onStep;

  // Layout effect: whether the section holds is settled before first paint.
  useLayoutEffect(() => {
    const outer = wrap.current;
    const inner = stage.current;
    const track = run.current;
    if (!outer || !inner || !track) return undefined;
    const media = window.matchMedia(MOTION);
    let frame = 0;
    let last = -1;
    let size = '';
    const read = () => {
      frame = 0;
      if (!media.matches || !track.offsetHeight) { last = -1; return; }
      const progress = (rest.current - outer.getBoundingClientRect().top) / track.offsetHeight;
      // Nothing is reported before the hold begins, so it always begins at the
      // first step, even if the reader picked another one on the way in.
      const step = progress < 0 ? -1 : Math.min(steps - 1, Math.floor(progress * steps));
      // Only report changes, so a tap is not undone until the reader moves on.
      if (step !== last) { last = step; if (step >= 0) report.current(step); }
    };
    const invalidate = () => { if (!frame) frame = requestAnimationFrame(read); };
    // The controls marked data-held-anchor rest just under the header. A section
    // that cannot show everything from there down scrolls freely instead.
    const measure = () => {
      const height = document.documentElement.clientHeight;
      const header = Math.round(Math.max(0, document.querySelector('.tl-header')?.getBoundingClientRect().bottom ?? 0));
      outer.style.setProperty('--tl-held-header', `${header}px`);
      outer.toggleAttribute('data-off', Boolean(off) && window.matchMedia(off!).matches);
      if (outer.hasAttribute('data-off')) {
        outer.removeAttribute('data-free');
        size = '';
        return;
      }
      // Decided once per screen size, so longer copy cannot flip it mid-scroll.
      const next = `${window.innerWidth}x${height}x${header}`;
      const redo = next !== size && inner.offsetHeight > 0;
      if (redo) { size = next; outer.removeAttribute('data-free'); }
      const anchor = inner.querySelector('[data-held-anchor]');
      const offset = anchor ? anchor.getBoundingClientRect().top - inner.getBoundingClientRect().top : 0;
      const tall = inner.offsetHeight;
      // Controls that start higher than the header's edge are moved down below it.
      const below = anchor ? Math.max(0, header - offset) : 0;
      rest.current = Math.round(Math.min(below, Math.max(height - tall, header - offset)));
      if (redo) {
        const clipped = [...inner.querySelectorAll('[data-held-fit]')].some((box) => box.scrollHeight > box.clientHeight + 1);
        outer.toggleAttribute('data-free', clipped || (tall > height && tall - offset > height - header + 1));
      }
      inner.style.setProperty('--tl-held-top', `${rest.current}px`);
      invalidate();
    };
    measure();
    let live = true;
    // Late fonts change how tall the copy is.
    void document.fonts?.ready.then(() => { if (live) { size = ''; measure(); } });
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    resize?.observe(inner);
    window.addEventListener('scroll', invalidate, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      live = false;
      resize?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', invalidate);
      window.removeEventListener('resize', measure);
    };
  }, [steps, off]);

  /** Moves the page to a step when the reader picks one by hand. */
  function jumpTo(step: number) {
    const outer = wrap.current;
    const track = run.current;
    const inner = stage.current;
    if (!outer || !inner || !track?.offsetHeight || !window.matchMedia(MOTION).matches) return;
    const box = outer.getBoundingClientRect();
    const top = rest.current;
    // Before the hold begins, a tap changes the section without moving the page.
    if (box.top > top) return;
    const y = window.scrollY + box.top - top + track.offsetHeight * (step + 0.5) / steps;
    const engine = getLenis();
    if (engine) engine.scrollTo(y, { immediate: true });
    else window.scrollTo({ top: y, behavior: 'instant' });
  }

  return { wrap, stage, run, jumpTo };
}
