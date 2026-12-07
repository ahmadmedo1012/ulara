/**
 * reveal — the shared IntersectionObserver engine of the r398 bands.
 *
 * Measured against the reference (docs/r398/ANDREW-MATCH.md §6):
 * threshold 0.15, one class (`.is-in`), translateY(24px) → 0 + opacity
 * with `--a-ease` over 700ms, 60ms stagger per element — all of the
 * arithmetic lives in `styles/andrew/andrew.css`; this module only owns
 * the observing. With `prefers-reduced-motion` everything is shown
 * immediately, with no motion at all.
 *
 * Each band calls `initAndrewReveal(scope)` once in an effect and gets
 * a disposer back; the wave-1 shell keeps its own observer for its own
 * markup, and the two are idempotent over the same class.
 */

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const THRESHOLD = 0.15;
/** stagger per element inside one parent, in ms (plan §6) */
const STAGGER_MS = 60;
/** the underlying transition length, so the inline delay can be dropped after reveal (ms) */
const REVEAL_MS = 700;

export function initAndrewReveal(scope: ParentNode | null): () => void {
  if (!scope) return () => {};

  const els = Array.from(scope.querySelectorAll<HTMLElement>('.andrew-reveal'));
  if (els.length === 0) return () => {};

  /* reduced motion: everything visible at once — no observer, no stagger */
  if (window.matchMedia?.(REDUCED_MOTION).matches) {
    els.forEach((el) => el.classList.add('is-in'));
    return () => {};
  }

  /* stagger: 60ms per element within one parent, unless the markup
     already owns a delay (data-delay="n"). Interactive elements keep
     their hover transitions untouched — they reveal without a delay. */
  const seen = new Map<ParentNode, number>();
  const timers: number[] = [];
  for (const el of els) {
    const interactive = el.closest('a, button');
    if (interactive || el.dataset.delay) continue;
    const parent = el.parentElement;
    if (!parent) continue;
    const i = seen.get(parent) ?? 0;
    seen.set(parent, i + 1);
    if (i === 0) continue;
    const delay = i * STAGGER_MS;
    el.style.transitionDelay = `${delay}ms`;
    /* once the reveal has landed, drop the inline delay so later
       transitions (hover, focus) run at full speed */
    timers.push(
      window.setTimeout(() => {
        el.style.transitionDelay = '';
      }, REVEAL_MS + delay),
    );
  }

  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-in'));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }

  const io = new IntersectionObserver(
    (entries, obs) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).classList.add('is-in');
        obs.unobserve(entry.target);
      }
    },
    { threshold: THRESHOLD },
  );
  els.forEach((el) => io.observe(el));

  return () => {
    io.disconnect();
    timers.forEach((t) => window.clearTimeout(t));
  };
}
