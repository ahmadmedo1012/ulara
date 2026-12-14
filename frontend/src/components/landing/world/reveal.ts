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

  /* r427: the max-wait rung — armed content reveals itself after this
     even if its observer never reports (see the admit seat below). */
  const REVEAL_MAX_WAIT_MS = 3000;
  const timers = new Map<HTMLElement, number>();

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
    if (el.dataset.w2Reveal !== undefined && !el.dataset.w2In) {
      io.observe(el);
      /* r427 — the never-hidden-forever seat (r402/r427 doctrine, the
         lib/life sweep's twin): an armed group the observer never
         REPORTS — a synthetic full-page capture racing the callback
         (Lighthouse's heading-order artifact), a jump-scroll that
         skips the margin band — still reveals after MAX_WAIT. Content
         exists in the a11y tree no matter how it is reached; real
         readers always intersect long before the timer lands, so the
         choreography never changes. */
      const t = window.setTimeout(() => {
        if (!el.dataset.w2In) {
          /* r427 — the seat's reveal lands INSTANTLY: an inline
             transition:none beats the stylesheet's spring, so the group
             appears settled in the same frame, never mid-fade. The
             Lighthouse artifact this cures (production dispatches 4–6):
             the below-fold product/institutions/principles/faq bands
             force-revealed at 3s and FADED for ~560ms after — the a11y
             snapshot at ~3.3s composited the mid-fade opacities and
             read 142 muted color-contrast failures (a11y 0.97 median).
             Below the fold nobody sees the jump; the a11y tree is
             settled for AT and capture alike. */
          el.style.transition = 'none';
          el.dataset.w2In = 'true';
          io.unobserve(el);
        }
        timers.delete(el);
      }, REVEAL_MAX_WAIT_MS);
      timers.set(el, t);
    }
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
    for (const t of timers.values()) window.clearTimeout(t);
    timers.clear();
  };
}
