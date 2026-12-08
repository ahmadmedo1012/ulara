/**
 * reveal.ts — the lane-2 reveal engine (world rebuild).
 *
 * One IntersectionObserver per surface root. Reveals are
 * transform/opacity ONLY (compositor-friendly, never layout): a small
 * rise + fade on entering the viewport. Elements are NEVER hidden
 * after being passed (once in, they stay in). Elements already inside
 * the viewport on mount reveal immediately with their stagger.
 * reduced-motion: the CSS duration tokens collapse to 1 ms, so the
 * same engine degrades to instant — nothing waits or jumps.
 */
export function initWorldReveal(root: HTMLElement | null): () => void {
  if (!root) return () => undefined;

  const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-w2-reveal]'));
  if (targets.length === 0) return () => undefined;

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  /* no-JS-fallback safety: if IO is unavailable, everything shows. */
  if (reduce || typeof IntersectionObserver === 'undefined') {
    for (const el of targets) el.dataset.w2In = 'true';
    return () => undefined;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          (entry.target as HTMLElement).dataset.w2In = 'true';
          io.unobserve(entry.target);
        }
      }
    },
    /* rootMargin: reveal slightly BEFORE the element fully arrives —
       the reveal never "waits" for the scroll to settle. */
    { rootMargin: '0px 0px -12% 0px', threshold: 0.08 },
  );

  for (const el of targets) io.observe(el);
  return () => io.disconnect();
}
