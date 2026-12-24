/**
 * ScrollSpine — r378 WP1 (D04): the shared reading-progress spine.
 *
 * The owner's model is the landing's mastery-path section: scroll
 * progress the reader can SEE and TRUST. This component generalises the
 * landing's own engine (`layout/scrollEngine.ts`, extracted verbatim)
 * to every long surface:
 *
 *   · the RAIL — a 2px signal line at the viewport's top edge, written
 *     straight to the DOM from ONE passive rAF listener (a scroll frame
 *     costs no React render);
 *   · the INDEX — a numbered chip («القسم N من M») with a pip track and
 *     the ACTIVE section's name, quantised so React re-renders only
 *     when the step changes; one IntersectionObserver line at 45% of
 *     the viewport decides the active band (never a scroll handler);
 *   · honesty — the chip describes THIS PAGE (how many sections you
 *     have read), never a claim about the product; every number is
 *     derived from the page's own DOM.
 *
 * Placement contract:
 *   · public pages (PublicShell): the WINDOW scrolls; the spine appears
 *     only on pages with `minSections`+ named sections (D04: “every
 *     public page with three or more sections”);
 *   · the app shell (AppShell): `.content` scrolls; the rail replaces
 *     the retired ScrollProgress bar on every role page, the index chip
 *     appears when the page is long enough to need it.
 *
 * Probe/a11y safety (measured against the r376 sweep):
 *   · the chip's visible text is aria-hidden (the landing jar's
 *     pattern) with ONE polite live region for screen readers — the
 *     same sentence is never announced twice and the sweep's
 *     text-over-text probe never mistakes the chip for content;
 *   · the chip is pointer-events: none — it is an indicator, not a
 *     control, so it can never “cover” a control and adds zero
 *     44px-target debt (D09);
 *   · every element is position: fixed — zero layout shift (CLS 0),
 *     and the rail fill is a bare transform with no transition (no
 *     per-frame animation restarts; nothing moves under
 *     prefers-reduced-motion).
 */
import { useEffect, useMemo, useState, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';
import {
  useActiveSection,
  useElementScrollProgress,
  useRailFill,
  useScrollGeometry,
  useScrollProgress,
} from './scrollEngine';
import '../../styles/shell/scroll-spine.css';

/** Sections worth indexing: real `<section>`s with names, explicit
 * spine seats, and the legal sheet's id-anchored section bars (an
 * `h2#id` + its following cell IS a section in substance — the r376
 * sweep's own `no-headings` heuristic reads the same outline). */
const SECTION_SELECTOR =
  'section[id], section[aria-label], section[aria-labelledby], h2[id][data-spine], h2[id].lg-bar, [data-spine-section]';

/** Visible text: aria-hidden decoration (the circled index numbers) is
 * not part of a section's name. */
function visibleText(el: HTMLElement | null): string {
  if (!el) return '';
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/* (not exported: the spine's own shapes stay private — the deadcode
 * ratchet counts exported-but-never-imported types, and nothing
 * outside this file needs them) */
interface SpineSection {
  el: HTMLElement;
  id: string;
  label: string;
}

/** A section's honest name: its own aria wiring first, then its first
 * heading, then nothing (the chip falls back to «القسم N»). */
function sectionLabel(el: HTMLElement, index: number): string {
  const labelledby = el.getAttribute('aria-labelledby');
  if (labelledby) {
    const names = labelledby
      .split(/\s+/)
      .map((id) => visibleText(document.getElementById(id)))
      .filter(Boolean)
      .join(' ');
    if (names) return names;
  }
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel;
  /* an indexed bar IS the heading (the legal sheet); otherwise the
   * section's first h2/legend carries its name */
  const heading = el.tagName === 'H2' ? el : el.querySelector('h2, h3, legend');
  const text = heading ? visibleText(heading as HTMLElement) : '';
  if (text) return text;
  return `القسم ${index + 1}`;
}

/**
 * Collect the page's top-most sections under `scope`: a section nested
 * inside another indexed section is part of its parent's story, not a
 * step of its own (the landing's band contract).
 */
function collectSections(scope: ParentNode): SpineSection[] {
  const nodes = Array.from(scope.querySelectorAll<HTMLElement>(SECTION_SELECTOR));
  const tops = nodes.filter((n) => !nodes.some((other) => other !== n && other.contains(n)));
  return tops.map((el, i) => ({
    el,
    id: el.id || `spine-section-${i + 1}`,
    label: sectionLabel(el, i),
  }));
}

/* (not exported — same ratchet note) */
interface ScrollSpineProps {
  /** The scroller this spine reads. Omit = the window (public pages). */
  targetRef?: RefObject<HTMLElement | null>;
  /** Below this many named sections the index chip stays hidden. */
  minSections?: number;
  /** The chip appears only when the surface is at least this many
   * screens tall (default 1.6) — a two-screen page needs no compass. */
  minSpan?: number;
  /** `sections` (public): rail + chip appear together on 3+-section
   * pages. `scroll` (role shell): the rail always shows (the page
   * scrolls a container, the reader deserves the line), the chip only
   * when sections and span allow. */
  mode?: 'sections' | 'scroll';
  /** Root class hook (shell variants offset the chip above the dock). */
  variant?: 'public' | 'shell';
}

export function ScrollSpine({
  targetRef,
  minSections = 3,
  minSpan = 1.6,
  mode = 'sections',
  variant = 'public',
}: ScrollSpineProps) {
  /* The scroller is read AFTER mount: an element ref (the shell's
   * `.content`) is attached during the commit, after this component's
   * first render — reading `.current` inline would freeze null forever
   * (refs never re-render). One effect-run state flip re-arms every
   * target-dependent hook with the real element. */
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setTarget(targetRef?.current ?? null);
  }, [targetRef]);
  const location = useLocation();
  /* PublicShell remounts per route; the app shell persists — re-read
   * the section list whenever the route (or the target) changes. */
  const routeKey = location.pathname;
  const [sections, setSections] = useState<SpineSection[]>([]);
  const [rescan, setRescan] = useState(0);

  useEffect(() => {
    const scope: ParentNode | null = target
      ? (target as HTMLElement)
      : document.querySelector('main');
    if (!scope) return;
    /* lazy route chunks mount their sections a frame after the shell:
     * collect now and once more after the page settles (two cheap
     * queries, never a loop). */
    const read = () => setSections(collectSections(scope));
    read();
    const t = window.setTimeout(read, 400);
    return () => window.clearTimeout(t);
  }, [target, routeKey, rescan]);

  /* one settled re-scan: Suspense fallbacks resolve within a tick, but
   * a slow chunk can outlive the 400ms grace — a MutationObserver on
   * the scope catches the late sections without polling. Detached after
   * the route settles so a live page (charts, feeds) never re-collects
   * forever. */
  useEffect(() => {
    const scope: ParentNode | null = target
      ? (target as HTMLElement)
      : document.querySelector('main');
    if (!scope || typeof MutationObserver === 'undefined') return undefined;
    const mo = new MutationObserver(() => setRescan((n) => n + 1));
    mo.observe(scope, { childList: true, subtree: true });
    const t = window.setTimeout(() => mo.disconnect(), 2_000);
    return () => { mo.disconnect(); window.clearTimeout(t); };
  }, [target, routeKey]);

  const attachFill = useRailFill(target);

  const indexed = sections.length >= minSections;
  // The signed-in viewport can stay the same size while its lazy route
  // or data response grows the page inside it.
  const geometry = useScrollGeometry(target, variant === 'shell'
    ? { selector: '.content-inner', routeKey }
    : undefined);
  const span = geometry ? geometry.scrollHeight / Math.max(1, geometry.clientHeight) : 0;
  const showChip = indexed && span >= minSpan;
  const showRail = mode === 'scroll' || indexed;

  /* quantised progress: the chip re-renders only when the step moves */
  const total = sections.length;
  /* r387 P2 (exam-runner scroll p95): when the spine is NOT indexed the
     chip is hidden (showChip = indexed && span >= minSpan), so progress
     has no visible consumer — yet steps=0 passed RAW progress through,
     re-rendering ScrollSpine on every rAF scroll frame (A/B --commits:
     262 ScrollSpine commits per 3000px scroll, phone profile, 4x CPU).
     steps=1 collapses the unused stream to the 0/1 boundary crossings
     without touching the indexed chip's per-section quantisation. */
  const progressWindow = useScrollProgress(indexed ? total : 1);
  const progressElement = useElementScrollProgress(target, indexed ? total : 1);
  const progress = target ? progressElement : progressWindow;
  /* the counted sections behind the reader (the jar's contract: starts
   * at 1, ends at the last section only when the page is fully read) */
  const at = Math.min(total, Math.max(1, Math.round(progress * total) || 1));

  /* the ACTIVE band: the last section whose top crossed the 45% line.
   * The select closure's identity rides the collected list, so the IO
   * effect re-arms exactly when a (re)collect changed the node set. */
  const activeFromIo = useActiveSection(
    useMemo(() => () => sections.map((s) => s.el), [sections]),
  );
  /* …and the settle reconciliation: an INSTANT jump (a deep link, a
   * scroll restoration, this page's own anchor links) can hop clean
   * over the 45% line without any crossing resting inside it, and the
   * IO would keep the stale band. Once the scroll settles (160ms of
   * quiet) one rect pass names the band whose top is the last above
   * the line — the same rule, reconciled at rest. */
  const [activeSettled, setActiveSettled] = useState(0);
  useEffect(() => {
    if (!indexed) return undefined;
    const reconcile = () => {
      /* no layout engine (jsdom, printed snapshots): rects are all zero —
       * reconciliation would name the last band; skip and let the IO
       * crossings own the label. */
      const first = sections[0]?.el.getBoundingClientRect();
      if (!first || (first.top === 0 && first.height === 0)) return;
      const line = (target ? target.getBoundingClientRect().top : 0)
        + (target ? target.clientHeight : window.innerHeight) * 0.45;
      let idx = 0;
      sections.forEach((s, i) => {
        if (s.el.getBoundingClientRect().top <= line) idx = i;
      });
      setActiveSettled(idx);
    };
    reconcile();
    let t = 0;
    const onScroll = () => {
      window.clearTimeout(t);
      t = window.setTimeout(reconcile, 160);
    };
    const scroller: HTMLElement | Window = target ?? window;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      window.clearTimeout(t);
    };
  }, [target, sections, indexed]);
  const active = Math.max(activeFromIo, activeSettled);
  const activeLabel = sections[Math.min(active, total - 1)]?.label ?? '';

  /* over the footer the chip would sit on the legal row (the landing
   * jar's contract): one observer, opacity only. r415: gated on the
   * public variant — the `.w369-footer` class only exists on the
   * landing's own footer, so the shell variant ran a dead IO setup
   * (query misses, effect returns) on every role page. */
  const [atFooter, setAtFooter] = useState(false);
  useEffect(() => {
    if (!showChip || variant !== 'public') return undefined;
    const footer = document.querySelector('.w369-footer');
    if (!footer || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => setAtFooter(entries.some((e) => e.isIntersecting)),
      { threshold: 0.05 },
    );
    io.observe(footer);
    return () => io.disconnect();
  }, [showChip, variant]);

  if (!showRail && !showChip) return null;

  return (
    <div className={`ula-spine ula-spine--${variant}`} data-spine-total={total || undefined}>
      {showRail && (
        <div className="ula-spine-rail" aria-hidden="true">
          <span className="ula-spine-rail-fill" ref={attachFill} />
        </div>
      )}
      {showChip && total > 0 && (
        <div
          className="ula-spine-chip"
          data-at-footer={atFooter ? 'true' : 'false'}
          data-full={at >= total ? 'true' : 'false'}
          aria-hidden="true"
        >
          <span className="ula-spine-chip-text">
            القسم <b>{at}</b> من {total}
          </span>
          <span className="ula-spine-chip-track">
            {Array.from({ length: total }).map((_, i) => (
              <span key={i} className="ula-spine-chip-pip" data-on={i < at ? 'true' : 'false'} />
            ))}
          </span>
          {activeLabel ? <span className="ula-spine-chip-label">{activeLabel}</span> : null}
        </div>
      )}
      {showChip && total > 0 && (
        <span className="visually-hidden" role="status" aria-live="polite">
          {at >= total
            ? `آخر قسم: ${activeLabel || total}`
            : `القسم ${at} من ${total}${activeLabel ? ` — ${activeLabel}` : ''}`}
        </span>
      )}
    </div>
  );
}
