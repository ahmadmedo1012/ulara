/**
 * public-kit — the r405 editorial extensions for the public lane
 * (Agent 2 · ember-public). Additive blocks on top of the r369 kit
 * (PublicShell + PageHead + ArticleSection): a sticky clickable table
 * of contents with scroll-spy, the hero fact row (the r369 `.p369-facts`
 * grammar, finally filled), the honest callout, and the onward link
 * rows. Every block rides existing world tokens; new styles live in
 * styles/public/public-editorial.css imported from the pages that use
 * them (never from main.tsx).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Glyph, type GlyphName } from '../../components/icons';
import '../../styles/public/stage2-public.css';

/* ── StickyToc: the clickable contents rail (desktop ≥1280px) ────────
 * The ScrollSpine chip already covers progress on every viewport; this
 * rail gives the READER agency on wide screens: jump between the named
 * sections, see where you are. Fixed-positioned (zero layout shift,
 * no CLS — the ScrollSpine placement contract), pointer-events on. */
interface TocItem {
  id: string;
  label: string;
}

export function StickyToc({ items, label = 'محتويات الصفحة' }: { items: TocItem[]; label?: string }) {
  const [current, setCurrent] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (items.length < 2) return undefined;
    const targets = items
      .map((it) => document.getElementById(it.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (targets.length === 0) return undefined;
    // Keep in sync with the contents rail's desktop breakpoint.
    const shown = window.matchMedia('(min-width: 1280px)');
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * .38;
      // The previous heading stays current through its body. A jump can
      // place the target above the reading line without crossing it.
      let active: string | null = null;
      let nearest = -Infinity;
      for (const target of targets) {
        const top = target.getBoundingClientRect().top;
        if (top <= line && top > nearest) {
          active = target.id;
          nearest = top;
        }
      }
      setCurrent(active);
    };
    const schedule = () => { if (shown.matches && !frame) frame = requestAnimationFrame(update); };
    schedule();
    shown.addEventListener('change', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const size = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    const main = navRef.current?.closest('main');
    if (main) size?.observe(main);
    targets.forEach(target => size?.observe(target));
    return () => {
      size?.disconnect();
      shown.removeEventListener('change', schedule);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [items]);

  if (items.length < 2) return null;

  return (
    <nav className="r405-toc" aria-label={label} ref={navRef}>
      <p className="r405-toc-title">{label}</p>
      <ol>
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              data-current={current === it.id || undefined}
              aria-current={current === it.id ? 'location' : undefined}
              onClick={() => {
                // Let the fragment update the address and history; make
                // the destination focusable for keyboard activation.
                const section = document.getElementById(it.id);
                if (section && !section.hasAttribute('tabindex')) section.tabIndex = -1;
              }}
            >
              {it.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ── FactRow: the hero's pill facts — every number derived from the
 * page's own real data at render time (LIVE_COUNT, real routes…).
 * The r369 grammar (`.p369-facts` / `.p369-fact`) is already styled. */
interface Fact {
  n: string;
  label: string;
  icon?: GlyphName;
}

export function FactRow({ facts }: { facts: Fact[] }) {
  return (
    <ul className="p369-facts" data-w2-reveal>
      {facts.map((f) => (
        <li className="p369-fact" key={f.label}>
          {f.icon ? <Glyph name={f.icon} size={15} aria-hidden /> : null}
          <bdi className="r405-fact-n" dir="ltr">{f.n}</bdi>
          <span>{f.label}</span>
        </li>
      ))}
    </ul>
  );
}

/* ── Callout: the honest note, one amber-edge seat per section max ── */
export function Callout({
  icon = 'info',
  title,
  children,
  tone = 'note',
}: {
  icon?: GlyphName;
  title: string;
  children: ReactNode;
  tone?: 'note' | 'warn';
}) {
  /* r405: a styled <div> with an explicit note role — NOT an <aside>:
   * repeated callouts would form duplicate unnamed landmarks (axe
   * landmark-unique on the legal sheets, measured at 390). role="note"
   * names the intent without claiming landmark status. */
  return (
    <div className="r405-callout" role="note" data-tone={tone} data-w2-reveal>
      <p className="r405-callout-head">
        <Glyph name={icon} size={16} aria-hidden />
        {title}
      </p>
      <div className="r405-callout-body">{children}</div>
    </div>
  );
}

/* ── LinkRowCard: onward reading rows (icon + title + one-line body) ── */
interface RowLink {
  to: string;
  icon: GlyphName;
  title: string;
  body: string;
}

export function LinkRowCard({ links, title }: { links: RowLink[]; title: string }) {
  return (
    <section className="r405-onward" aria-label={title} data-w2-reveal>
      {/* the r380 footer-column ruling: a styled <p>, not a phantom h2 —
       * the section's aria-label carries the name, and the policy sheets'
       * heading-order contracts stay exactly as pinned. */}
      <p className="r405-onward-head">{title}</p>
      <ul>
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="r405-linkrow">
              <span className="r405-linkrow-icon" aria-hidden="true"><Glyph name={l.icon} size={18} /></span>
              <span className="r405-linkrow-text">
                <span className="r405-linkrow-title">{l.title}</span>
                <span className="r405-linkrow-body">{l.body}</span>
              </span>
              <span className="r405-linkrow-go" aria-hidden="true"><Glyph name="arrowLeft" size={16} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── usePageSections — the TOC source for document sheets: the mounted
 * DOM's own named sections (h2.lg-bar[id], section[id][aria-label]),
 * collected after mount with one settled re-scan (lazy chunks), never
 * a poller. What the ScrollSpine indexes is what the rail offers. */
/* ── the honest section name: a bar's circled index is aria-hidden
 * decoration (the ScrollSpine rule) — the TOC label is the title
 * alone, never «01» glued to «ما الذي نجمعه». */
function tocLabel(el: HTMLElement): string {
  const titled = el.querySelector('.lg-bar-title');
  if (titled) return (titled.textContent ?? '').replace(/\s+/g, ' ').trim();
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function usePageSections(): TocItem[] {
  const [items, setItems] = useState<TocItem[]>([]);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const scope = document.querySelector('main') ?? document;
    const collect = () => {
      const bars = [...scope.querySelectorAll<HTMLElement>('h2.lg-bar[id], h2[id][data-spine]')];
      const secs = [...scope.querySelectorAll<HTMLElement>('section[id][aria-label]')];
      const seen = new Set<string>();
      const out: TocItem[] = [];
      for (const el of [...bars, ...secs]) {
        const id = el.id;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const label = el.getAttribute('aria-label') ?? tocLabel(el);
        if (label) out.push({ id, label: label.slice(0, 42) });
      }
      setItems((prev) => (JSON.stringify(prev) === JSON.stringify(out) ? prev : out));
    };
    collect();
    const t = window.setTimeout(collect, 400);
    return () => window.clearTimeout(t);
  }, []);
  return items;
}
