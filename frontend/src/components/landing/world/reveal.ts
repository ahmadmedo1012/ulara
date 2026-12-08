/**
 * reveal.ts — the lane-2 reveal engine (world rebuild → life round).
 *
 * One IntersectionObserver per surface root. Reveals are
 * transform/opacity ONLY (compositor-friendly, never layout): a small
 * rise + fade on entering the viewport. Elements are NEVER hidden
 * after being passed (once in, they stay in). Elements already inside
 * the viewport on mount reveal immediately with their stagger.
 * reduced-motion: the CSS duration tokens collapse to 1 ms, so the
 * same engine degrades to instant — nothing waits or jumps.
 *
 * LIFE ROUND: a MutationObserver admits LATE-MOUNTED [data-w2-reveal]
 * nodes (async content: colleges data, deferred panels) — the same
 * "once seen, never hidden again" contract, extended to nodes that
 * did not exist at mount. Grammar and semantics otherwise unchanged.
 */
export function initWorldReveal(root: HTMLElement | null): () => void {
  if (!root) return () => undefined;

  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  /* no-JS-fallback safety: if IO is unavailable, everything shows. */
  if (reduce || typeof IntersectionObserver === 'undefined') {
    for (const el of root.querySelectorAll<HTMLElement>('[data-w2-reveal]')) el.dataset.w2In = 'true';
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

  const admit = (el: HTMLElement) => {
    if (el.dataset.w2Reveal !== undefined && !el.dataset.w2In) io.observe(el);
  };
  for (const el of root.querySelectorAll<HTMLElement>('[data-w2-reveal]')) admit(el);

  /* late-mounted nodes join the same queue (async content) */
  let mo: MutationObserver | undefined;
  if (typeof MutationObserver !== 'undefined') {
    mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          admit(n);
          n.querySelectorAll<HTMLElement>('[data-w2-reveal]').forEach(admit);
        });
      }
    });
    mo.observe(root, { childList: true, subtree: true });
  }

  return () => {
    io.disconnect();
    mo?.disconnect();
  };
}
