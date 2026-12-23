import { useEffect, type RefObject } from 'react';

/** Native Tab can scroll against the old column width during resize.
 * Repair vertical clipping after the shell's geometry changes, without
 * refocusing, moving a horizontal rail, or fighting deliberate scroll. */
export function useShellFocusVisibility(scrollRef: RefObject<HTMLElement>, routeKey: string) {
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let focus: HTMLElement | null = null;
    let column: HTMLElement | null = null;
    let geometry = '';
    let nextFocusIsTab = false;
    let revealFrame = 0;

    const reveal = () => {
      revealFrame = 0;
      if (!focus || document.activeElement !== focus || !scroller.contains(focus) ||
          focus.closest('[inert]') || !focus.matches(':focus-visible')) return;
      const rect = focus.getBoundingClientRect();
      const height = scroller.clientHeight;
      if (!rect.height || rect.height > height) return;
      const top = scroller.getBoundingClientRect().top + scroller.clientTop;
      const bottom = top + height;
      if (rect.top >= top - 0.5 && rect.bottom <= bottom + 0.5) return;
      const { outlineWidth, outlineOffset } = getComputedStyle(focus);
      const gap = Math.min((height - rect.height) / 2,
        Math.max(0, (parseFloat(outlineWidth) || 0) + (parseFloat(outlineOffset) || 0)));
      const delta = rect.top < top ? rect.top - top - gap : rect.bottom - bottom + gap;
      scroller.scrollTo({ top: scroller.scrollTop + delta, behavior: 'instant' });
    };

    // Watch usable column width, not its border box. Responsive padding
    // can change the available width without moving the column edges.
    // Ordinary changes in page height do not trigger a reveal.
    const readGeometry = () => {
      const style = column && getComputedStyle(column);
      const width = column && style
        ? column.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        : 0;
      return `${scroller.clientWidth}:${scroller.clientHeight}:${width}`;
    };
    const onGeometry = () => {
      if (!focus) return;
      const next = readGeometry();
      if (next === geometry) return;
      geometry = next;
      if (!revealFrame) revealFrame = requestAnimationFrame(reveal);
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onGeometry);

    const stopFollowing = () => {
      focus = null;
      nextFocusIsTab = false;
      cancelAnimationFrame(revealFrame);
      revealFrame = 0;
      observer?.disconnect();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      stopFollowing();
      // Native focus can arrive in a later frame on a loaded renderer.
      nextFocusIsTab = event.isTrusted && event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey;
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      const fromTab = nextFocusIsTab;
      stopFollowing();
      if (!fromTab || !(target instanceof HTMLElement) || target === scroller || !scroller.contains(target)) return;
      focus = target;
      column = scroller.querySelector('.content-inner');
      geometry = readGeometry();
      observer?.observe(scroller);
      if (column) observer?.observe(column);
    };

    window.addEventListener('resize', onGeometry);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocus, true);
    document.addEventListener('pointerdown', stopFollowing, true);
    document.addEventListener('wheel', stopFollowing, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', onGeometry);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocus, true);
      document.removeEventListener('pointerdown', stopFollowing, true);
      document.removeEventListener('wheel', stopFollowing, true);
      stopFollowing();
    };
  }, [scrollRef, routeKey]);
}
