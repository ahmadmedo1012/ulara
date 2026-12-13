/**
 * StickyCta — r420 P5 slice 3 (impeccable): the one primary action of
 * a public page, pinned to the thumb zone on phones.
 *
 * Rendered only ≤920px (the CSS retires it on wider viewports, where
 * the page head already carries the same action at full size). The
 * bar respects the safe-area inset, the button is a 52px touch
 * target, and mounting it stamps body.has-sticky-cta so the footer
 * never hides permanently behind it (page roots stay untouched —
 * the r349 root pins keep their exact class strings). No new copy:
 * the caller passes the page's existing primary action verbatim.
 */
import { Children, cloneElement, isValidElement, useEffect, useState, type ReactNode, type RefObject } from 'react';
import '../../styles/public/sticky-cta.css';

/**
 * r420 A6 — `twinRef` points at the in-flow primary the bar repeats:
 * while that twin is on screen the bar retires (translated away),
 * so a short sheet never shows the same action twice at once
 * (390 error sheets + /404 + /app all duplicated their primary).
 * The bar returns the moment the twin scrolls off — the landing
 * tolerance lead noted (twin scrolls away, bar stays) is preserved
 * by construction. No ref → the bar behaves exactly as before. */
export function StickyCta({
  children,
  twinRef,
}: {
  children: ReactNode;
  twinRef?: RefObject<HTMLElement | null>;
}) {
  const [twinVisible, setTwinVisible] = useState(false);
  useEffect(() => {
    const el = twinRef?.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => setTwinVisible(entries[0]?.isIntersecting ?? false),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [twinRef]);
  /* The sticky bar REPEATS the page's primary action for touch —
     it is a duplicate, so it stays out of the accessibility tree
     (aria-hidden) and out of the tab order (tabIndex -1 cloned
     onto the single child): keyboard and SR users take the
     in-flow action, which carries identical copy and destination.
     This also keeps the one-primary-action contracts (r320) true
     in the a11y tree. */
  const child = Children.only(children);
  const seated = isValidElement(child)
    ? cloneElement(child as React.ReactElement<{ tabIndex?: number }>, { tabIndex: -1 })
    : child;
  /* The footer must clear the fixed bar at page end: the mount
     stamps body.has-sticky-cta (the CSS owns the inset) and the
     unmount removes it — pages never pair these classes manually. */
  useEffect(() => {
    document.body.classList.add('has-sticky-cta');
    return () => document.body.classList.remove('has-sticky-cta');
  }, []);
  return (
    <div className={`sticky-cta${twinVisible ? ' sticky-cta--twin-visible' : ''}`} aria-hidden="true">
      {seated}
    </div>
  );
}
