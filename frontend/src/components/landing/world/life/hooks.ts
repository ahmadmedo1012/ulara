/**
 * hooks.ts — lane-2 page-local life hooks (the world landing).
 *
 * Thin, additive bindings over the LIFE CONTRACT engine (lib/life):
 * an IO+visibility gate that toggles `data-life-on`, an Intl.Segmenter
 * WORD splitter for Arabic kinetic headlines (letters are never split
 * — joining must stay intact), and a fine-pointer parallax driver that
 * writes two custom properties consumed by CSS calc().
 *
 * Rules honoured here: transform/opacity only; nothing runs offscreen,
 * in a hidden tab, or under reduced motion; coarse pointers get none
 * of the pointer effects.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { finePointer, reducedMotion } from '../../../../lib/life/life';

/**
 * Toggle `data-life-on` on the ref'd element while ≥ `threshold` of it
 * is visible AND the tab is visible. Reduced motion: stays 'false' —
 * every consumer's static twin (its resting, still-meaningful frame)
 * is the base state, so nothing is hidden without JS either.
 */
export function useLifeGate<T extends HTMLElement>(threshold = 0.6): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (reducedMotion() || typeof IntersectionObserver === 'undefined') {
      el.dataset.lifeOn = 'false';
      return () => undefined;
    }
    let seen = false;
    const apply = () => {
      el.dataset.lifeOn = seen && !document.hidden ? 'true' : 'false';
    };
    const io = new IntersectionObserver(
      (entries) => {
        seen = !!entries[entries.length - 1]?.isIntersecting;
        apply();
      },
      { threshold },
    );
    io.observe(el);
    const vis = () => apply();
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, [threshold]);
  return ref;
}

/**
 * Split Arabic text into WORDS (Intl.Segmenter, whitespace fallback).
 * Never letters — Arabic shaping joins inside words and must never
 * break. Filters out standalone whitespace segments.
 */
export function splitWords(text: string): string[] {
  let words: string[];
  try {
    const Seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
    if (Seg) {
      const seg = new Seg('ar', { granularity: 'word' });
      words = Array.from(seg.segment(text), (s) => s.segment)
        .filter((w) => w.trim().length > 0);
    } else {
      words = text.split(/\s+/).filter(Boolean);
    }
  } catch {
    /* fall through to the plain split */
    words = text.split(/\s+/).filter(Boolean);
  }
  // r420 P1 — punctuation binding: Intl.Segmenter (word granularity)
  // emits a trailing «.»/«،»/«؟» as its OWN segment, so the hero's
  // final period became a detached span («واحد» + gap + «.») — the
  // orphan-punctuation bug shipped on desktop and phone. Merge any
  // punctuation/symbol-only segment back onto the previous word so
  // the sentence ends where it reads as ending.
  const merged: string[] = [];
  for (const w of words) {
    if (merged.length > 0 && /^[\p{P}\p{S}]+$/u.test(w)) {
      merged[merged.length - 1] += w;
    } else {
      merged.push(w);
    }
  }
  return merged;
}

/**
 * Pointer-position writer for pattern fields (FINE pointers only,
 * rAF-throttled): writes `--mx`/`--my` as percentages of the element.
 * Consumers style a cursor-reactive effect through ONE CSS
 * custom-property mask — no per-dot JS anywhere. Coarse pointers and
 * reduced motion never write, so the static composition stays.
 */
export function usePointerVars<T extends HTMLElement>(): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !finePointer()) return undefined;
    let raf = 0;
    const move = (ev: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${(((ev.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
        el.style.setProperty('--my', `${(((ev.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
      });
    };
    el.addEventListener('pointermove', move);
    return () => {
      el.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

/**
 * Pointer parallax on a container (FINE pointers only, rAF-throttled):
 * writes `--par-x`/`--par-y` in [-1, 1]; CSS layers multiply them by
 * at most `--life-parallax-near`. Leaving springs back to rest (0, 0)
 * so the composition settles, not snaps.
 */
export function useParallax<T extends HTMLElement>(): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !finePointer()) return undefined;
    let raf = 0;
    const write = (x: number, y: number) => {
      raf = 0;
      el.style.setProperty('--par-x', x.toFixed(3));
      el.style.setProperty('--par-y', y.toFixed(3));
    };
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width - 0.5) * 2;
      const y = ((ev.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(() => write(x, y));
    };
    const leave = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => write(0, 0));
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}
