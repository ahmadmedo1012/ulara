/**
 * r404 W1 — the circular theme reveal.
 *
 * The theme flip rides the View Transitions API: the NEW snapshot
 * wipes in as a circle growing from the pressed control (--vt-x/--vt-y
 * on <html>; the sheet styles ::view-transition-new(root)). When the
 * resolved theme does NOT actually cross (light→light via system, or
 * the same mode again), or the runtime lacks the API, or the visitor
 * asked for reduced motion, the flip applies directly — the reveal is
 * an enhancement, never a dependency.
 *
 * This module REPLACES AppShell's r-era MutationObserver guard (which
 * started the transition AFTER the DOM had already flipped — old and
 * new snapshots identical, a silent no-op). Here the store write runs
 * INSIDE the transition callback, so the UA captures the real before
 * and after.
 */
import { useThemeStore, resolveTheme, type ThemeMode } from '../../stores/theme.store';

type ViewTransitionDocument = Document & {
  startViewTransition?: (cb: () => void) => { finished?: Promise<void> };
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Set a theme mode; when the RESOLVED theme crosses light↔dark the
 * change plays the circular reveal from `origin` (the pressed control).
 */
export function setThemeWithReveal(mode: ThemeMode, origin?: HTMLElement | null): void {
  const store = useThemeStore.getState();
  const html = document.documentElement;
  const doc = document as ViewTransitionDocument;
  const apply = () => store.setMode(mode);

  const resolvedNow = resolveTheme(store.mode);
  const resolvedNext = resolveTheme(mode);

  if (
    resolvedNow === resolvedNext ||
    prefersReducedMotion() ||
    typeof doc.startViewTransition !== 'function'
  ) {
    apply();
    return;
  }

  if (origin) {
    const r = origin.getBoundingClientRect();
    html.style.setProperty('--vt-x', `${Math.round(r.left + r.width / 2)}px`);
    html.style.setProperty('--vt-y', `${Math.round(r.top + r.height / 2)}px`);
  }
  // The same belt the retired guard armed: no mid-swap colour
  // transitions racing the reveal itself.
  html.setAttribute('data-theme-swapping', '');
  const vt = doc.startViewTransition(apply);
  vt.finished?.finally(() => html.removeAttribute('data-theme-swapping'));
}
