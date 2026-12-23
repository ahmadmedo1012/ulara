/**
 * life.ts — ULARA LIFE ENGINE v1 (framework-free; identical in every lane; evolves through lane 1 only).
 * One tiny, dependency-free toolkit so every surface moves with the same physics and the same manners:
 * springs (CSS linear() tokens via WAAPI), staggered entrances, count-up numbers, pausable ambient loops,
 * pointer-aware effects that only exist on fine pointers, and a single reduced-motion switch.
 * Only transform/opacity are ever animated here (compositor-only). Nothing runs offscreen or in a hidden tab.
 */
export type SpringName = 'gentle' | 'snappy' | 'lively';

/* r427 — the never-hidden-forever seat's max wait (the landing lane-2
   engine's rung, REVEAL_MAX_WAIT_MS there; one law on both engines). */
const REVEAL_MAX_WAIT_MS = 3000;

export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const finePointer = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const cssVar = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const ms = (v: string, fallback: number): number => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Animate with a spring token. Resolves when settled. Reduced motion: jumps to the end state. */
export function springTo(
  el: Element,
  keyframes: Keyframe[] | PropertyIndexedKeyframes,
  spring: SpringName = 'gentle',
  opts: { delay?: number; fill?: FillMode } = {},
): Promise<void> {
  if (reducedMotion() || typeof (el as HTMLElement).animate !== 'function') {
    const last = Array.isArray(keyframes) ? keyframes[keyframes.length - 1] : undefined;
    if (last) Object.assign((el as HTMLElement).style, last);
    return Promise.resolve();
  }
  const easing = cssVar(`--life-spring-${spring}`) || 'ease-out';
  const duration = ms(cssVar(`--life-spring-${spring}-dur`), 420);
  const a = (el as HTMLElement).animate(keyframes, {
    duration,
    easing,
    delay: opts.delay ?? 0,
    fill: opts.fill ?? 'both',
  });
  return a.finished.then(() => undefined).catch(() => undefined);
}

/** Entrance for a group: items rise + fade with a capped stagger. Call once per group when it enters view. */
export function staggerIn(items: Element[], spring: SpringName = 'gentle'): Promise<void[]> {
  const step = ms(cssVar('--life-stagger'), 48);
  const cap = ms(cssVar('--life-stagger-max'), 480);
  const rise = ms(cssVar('--life-rise'), 14);
  const per = items.length > 1 ? Math.min(step, cap / (items.length - 1)) : 0;
  return Promise.all(
    items.map((el, i) =>
      springTo(
        el,
        [
          { opacity: 0, transform: `translate3d(0, ${rise}px, 0)` },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        spring,
        { delay: i * per },
      ),
    ),
  );
}

/* ── r440 · one shared scroll-sweep clock for every revealOnce group ──
   Each armed group used to attach its OWN document scroll listener that
   scheduled its own rAF sweep; the landing mounts ~9 groups, so a single
   wheel pass produced 810 rAF registrations + 9× getBoundingClientRect
   sweeps per frame (the measured #1 consumer of rAF callbacks in the
   landing scroll under 4× CPU throttle). The groups now share ONE
   listener and ONE rAF; the sweep batches every rect read across groups
   before any `see()` callback writes to the DOM. Per-group semantics are
   identical: a group reveals any pending element whose top has passed
   the viewport's top edge. */
type RevealSweep = { pending: Set<Element>; see: (els: Element[]) => void };
const revealSweeps = new Set<RevealSweep>();
let revealSweepRaf = 0;
let revealSweepListening = false;
const runRevealSweeps = () => {
  revealSweepRaf = 0;
  const passes: [RevealSweep, Element[]][] = [];
  for (const g of Array.from(revealSweeps)) {
    if (!g.pending.size) continue;
    const passed: Element[] = [];
    for (const t of g.pending) {
      if (t.getBoundingClientRect().top <= 0) passed.push(t);
    }
    if (passed.length) passes.push([g, passed]);
  }
  for (const [g, passed] of passes) g.see(passed);
};
const scheduleRevealSweep = () => {
  if (!revealSweepRaf) revealSweepRaf = requestAnimationFrame(runRevealSweeps);
};
const watchRevealSweep = (g: RevealSweep) => {
  revealSweeps.add(g);
  if (!revealSweepListening) {
    document.addEventListener('scroll', scheduleRevealSweep, { passive: true, capture: true });
    revealSweepListening = true;
  }
};
const unwatchRevealSweep = (g: RevealSweep) => {
  revealSweeps.delete(g);
  if (!revealSweeps.size && revealSweepListening) {
    document.removeEventListener('scroll', scheduleRevealSweep, { capture: true });
    revealSweepListening = false;
    if (revealSweepRaf) {
      cancelAnimationFrame(revealSweepRaf);
      revealSweepRaf = 0;
    }
  }
};

/**
 * Reveal once when an element enters the viewport. Never waits for scrolling to stop, never hides an
 * element again after it was seen. Elements already in view on load reveal immediately.
 * Returns a disposer.
 */
export function revealOnce(
  els: Element[],
  run: (visible: Element[]) => void,
  opts: { rootMargin?: string; threshold?: number } = {},
): () => void {
  if (typeof IntersectionObserver === 'undefined' || reducedMotion()) {
    run(els);
    return () => undefined;
  }
  const pending = new Set<Element>(els);
  /* r427 — the never-hidden-forever seat's timers, keyed by element and
     cleared in `see` and in the disposer (timers ride the disposer, the
     landing engine's law). */
  const timers = new Map<Element, ReturnType<typeof setTimeout>>();
  const see = (targets: Element[]) => {
    targets.forEach((t) => {
      pending.delete(t);
      io.unobserve(t);
      const timer = timers.get(t);
      if (timer !== undefined) {
        clearTimeout(timer);
        timers.delete(t);
      }
    });
    run(targets);
  };
  const io = new IntersectionObserver(
    (entries) => {
      const vis = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      if (vis.length) see(vis);
    },
    { rootMargin: opts.rootMargin ?? '0px 0px -8% 0px', threshold: opts.threshold ?? 0.1 },
  );
  els.forEach((e) => {
    io.observe(e);
    /* r427 — the never-hidden-forever seat (the landing lane-2 engine's
       twin, the doctrine b2a4b94d installed for the world reveal): an
       armed group the observer never REPORTS and no scroll ever sweeps
       — parked below the fold while the reader stays in the masthead,
       a synthetic full-page capture racing the callback, a raced
       observer — still reveals after MAX_WAIT. Content exists in the
       a11y tree no matter how it is reached (visibility:hidden removes
       the subtree from the tree; a screen reader that never scrolls
       would otherwise read nothing below the fold). A real reader
       always intersects long before the timer lands, so the
       choreography never changes; the timer only replaces
       never-revealed with revealed. */
    timers.set(e, setTimeout(() => {
      timers.delete(e);
      if (pending.has(e)) see([e]);
    }, REVEAL_MAX_WAIT_MS));
  });
  /* Jump-scroll sweep (r427): an instant jump — End key, anchor, hash
     deep-link, a belt's scrollIntoViewIfNeeded — can carry the viewport
     PAST an armed group without it ever intersecting: the observer's
     state never changes, its callback never fires, and the group stays
     `.life-arm` (visibility:hidden) parked above the reader forever.
     The sweep rides scroll (rAF-throttled) and reveals any armed group
     the viewport has passed over — its top rides above the viewport's
     top edge. Seen means seen, from either direction; never re-hidden. */
  /* The authenticated shell scrolls INSIDE .content (overflow-y: auto),
     not the window — and scroll events don't bubble. The shared capture-
     phase document listener receives every scroll in the tree (window
     scrolls included), so the sweep rides both scroll origins. */
  const sweep: RevealSweep = { pending, see };
  watchRevealSweep(sweep);
  return () => {
    io.disconnect();
    unwatchRevealSweep(sweep);
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
  };
}

/** Schedule the shared count-up curve and pacing for DOM or React consumers. */
export function countValues(
  to: number,
  update: (value: number, complete: boolean) => void,
  { from = 0, duration = 900 }: { from?: number; duration?: number } = {},
): () => void {
  if (reducedMotion() || !(duration > 0)) {
    update(to, true);
    return () => undefined;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const t0 = performance.now();
  /* r440 — count at 20 fps rather than writing text at display refresh.
     Keep the same ease-out curve and always emit the exact final value. */
  const step = () => {
    timer = undefined;
    const elapsed = performance.now() - t0;
    const p = Math.min(1, elapsed / duration);
    if (p >= 1) {
      update(to, true);
      return;
    }
    const e = 1 - Math.pow(1 - p, 4);
    update(from + (to - from) * e, false);
    timer = setTimeout(step, Math.min(50, duration - elapsed));
  };
  timer = setTimeout(step, 0);
  return () => {
    if (timer !== undefined) clearTimeout(timer);
  };
}

/** Count a number up/down; `format` is the consumer's numeral formatter. */
export function countTo(
  el: HTMLElement,
  to: number,
  format: (n: number) => string,
  options?: { from?: number; duration?: number },
): () => void {
  return countValues(to, (value) => { el.textContent = format(value); }, options);
}

/**
 * An ambient loop that is polite: it runs only while the element is on screen AND the tab is visible AND
 * motion is allowed. `frame(t)` receives seconds. Returns a disposer.
 */
export function ambientLoop(el: Element, frame: (t: number) => void): () => void {
  if (reducedMotion() || typeof IntersectionObserver === 'undefined') {
    frame(0);
    return () => undefined;
  }
  let on = false;
  let raf = 0;
  const t0 = performance.now();
  const loop = (now: number) => {
    if (!on || document.hidden) return;
    frame((now - t0) / 1000);
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (!raf && on && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const io = new IntersectionObserver(([e]) => {
    on = !!e?.isIntersecting;
    if (on) start();
    else stop();
  });
  const vis = () => (document.hidden ? stop() : start());
  io.observe(el);
  document.addEventListener('visibilitychange', vis);
  return () => {
    io.disconnect();
    document.removeEventListener('visibilitychange', vis);
    stop();
  };
}

/**
 * Pointer-aware life (fine pointers only; a no-op on touch and with reduced motion):
 * tilt = card follows the cursor a few degrees; magnet = a CTA leans toward the cursor.
 */
export function pointerLife(
  el: HTMLElement,
  kind: 'tilt' | 'magnet',
): () => void {
  if (reducedMotion() || !finePointer()) return () => undefined;
  const max = kind === 'tilt' ? ms(cssVar('--life-tilt-max'), 4) : ms(cssVar('--life-magnet'), 6);
  let raf = 0;
  const move = (ev: PointerEvent) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width - 0.5) * 2;
      const y = ((ev.clientY - r.top) / r.height - 0.5) * 2;
      el.style.transform =
        kind === 'tilt'
          ? `perspective(800px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`
          : `translate3d(${(x * max).toFixed(1)}px, ${(y * max).toFixed(1)}px, 0)`;
    });
  };
  const leave = () => {
    cancelAnimationFrame(raf);
    void springTo(el, [{ transform: el.style.transform || 'none' }, { transform: 'none' }], 'snappy').then(() => {
      el.style.transform = '';
    });
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    cancelAnimationFrame(raf);
  };
}

/** Scroll-linked progress 0..1 for an element crossing the viewport (rAF-throttled, passive). */
export function scrollProgress(el: Element, onProgress: (p: number) => void): () => void {
  if (reducedMotion()) {
    onProgress(1);
    return () => undefined;
  }
  let raf = 0;
  const calc = () => {
    raf = 0;
    const r = el.getBoundingClientRect();
    const h = window.innerHeight || 1;
    onProgress(Math.max(0, Math.min(1, (h - r.top) / (h + r.height))));
  };
  const on = () => {
    if (!raf) raf = requestAnimationFrame(calc);
  };
  window.addEventListener('scroll', on, { passive: true });
  window.addEventListener('resize', on, { passive: true });
  calc();
  return () => {
    window.removeEventListener('scroll', on);
    window.removeEventListener('resize', on);
    cancelAnimationFrame(raf);
  };
}
