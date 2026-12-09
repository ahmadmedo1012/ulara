import { flushSync } from 'react-dom';
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { reducedMotion } from '../../lib/life/life';
import { supportsSharedTransitions } from '../../lib/life/shared';

/**
 * CourseVt — r403 (B2 · lane B) · the course → course-detail shared
 * element.
 *
 * The clicked course card's title continuity carries into
 * /student/courses/:offeringId through ONE named View Transition:
 * the origin side tags its title with `vt-course-<offeringId>`
 * (courseVtName — unique per offering, so every course row can stay
 * tagged without colliding), the detail page's header title carries
 * the SAME name (CourseDetailPage), and the navigation runs inside
 * `document.startViewTransition` so the UA pairs the two captures.
 *
 * The world contract's route choreography (world/theme.css, keyed on
 * `[data-w-route='vt']`) supplies the page slide/cross-fade around
 * it — this helper only arms the transition (the `vt-course` class,
 * scoped in styles/student/course-vt.css) and lets the contract CSS
 * speak. Graceful by construction:
 *   · no startViewTransition → plain navigate (today's page-enter);
 *   · prefers-reduced-motion → plain navigate (instant);
 *   · an interrupted transition (a second one starts) → the UA skips
 *     the first, the class clears on `finished` either way.
 */

/** The shared-element name for one course offering (unique per row). */
export function courseVtName(offeringId: string): string {
  return `vt-course-${offeringId}`;
}

/**
 * useCourseVtTitle — the DESTINATION side of the pair. PageHeader's
 * `title` is a string contract (patterns ownership), so the hook tags
 * the rendered `.pf-page-title` element imperatively: drop the returned
 * ref on a `display:contents` wrapper around the <PageHeader>. Runs in
 * a layout effect so the name is present at the transition's new-snapshot
 * capture (the origin's flushSync commit), and inert without a VT.
 */
export function useCourseVtTitle(offeringId: string | undefined): RefObject<HTMLDivElement> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    const title = root?.querySelector<HTMLElement>('.pf-page-title');
    if (!title || !offeringId) return;
    title.style.setProperty('view-transition-name', courseVtName(offeringId));
    return () => {
      title.style.removeProperty('view-transition-name');
    };
  }, [offeringId]);
  return ref;
}

/** Run `navigate(to)` inside a view transition when the runtime (and
 * the user's motion setting) allows it; otherwise navigate plainly. */
export function useCourseVtNavigate(): (to: string) => void {
  const navigate = useNavigate();
  return (to: string) => {
    if (typeof document === 'undefined' || !supportsSharedTransitions() || reducedMotion()) {
      navigate(to);
      return;
    }
    const html = document.documentElement;
    html.classList.add('vt-course');
    const vt = document.startViewTransition(() => {
      /* flushSync: the UA snapshots when the callback's DOM update is
       * committed — React Router's navigate is a normal state update,
       * so it must be forced to completion inside the callback (the
       * same contract react-router's own `viewTransition` option
       * implements). Click-handler context, no lifecycle warning. */
      flushSync(() => navigate(to));
    });
    vt.finished
      .catch(() => undefined)
      .finally(() => html.classList.remove('vt-course'));
  };
}

function isPlainActivation(e: MouseEvent<HTMLAnchorElement>): boolean {
  return !e.defaultPrevented
    && e.button === 0
    && !e.metaKey
    && !e.ctrlKey
    && !e.shiftKey
    && !e.altKey;
}

/**
 * CourseVtLink — a Link whose plain left-click/Enter activation rides
 * the course shared-element transition. Modified clicks (new tab,
 * download…) fall through untouched.
 */
export function CourseVtLink({
  to,
  className,
  title,
  children,
}: {
  to: string;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  const navigateWithVt = useCourseVtNavigate();
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainActivation(e)) return;
    e.preventDefault();
    navigateWithVt(to);
  };
  return (
    <Link to={to} className={className} title={title} onClick={onClick}>
      {children}
    </Link>
  );
}
