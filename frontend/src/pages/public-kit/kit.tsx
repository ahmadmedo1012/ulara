/**
 * public-kit — the r405 editorial extensions for the public lane
 * (Agent 2 · ember-public). Additive blocks on top of the r369 kit
 * (PublicShell + PageHead + ArticleSection): a sticky clickable table
 * of contents with scroll-spy, the hero fact row (the r369 `.p369-facts`
 * grammar, finally filled), the honest callout, and the onward link
 * rows. Every block rides existing world tokens; new styles live in
 * styles/r405/public-editorial.css imported from the pages that use
 * them (never from main.tsx).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Glyph, type GlyphName } from '../../components/icons';

/* ── StickyToc: the clickable contents rail (desktop ≥1280px) ────────
 * The ScrollSpine chip already covers progress on every viewport; this
 * rail gives the READER agency on wide screens: jump between the named
 * sections, see where you are. Fixed-positioned (zero layout shift,
 * no CLS — the ScrollSpine placement contract), pointer-events on. */
export interface TocItem {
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
    /* one IO at 38% of the viewport decides the current section — the
       ScrollSpine's own quantisation rule (never a scroll handler) */
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setCurrent(visible.target.id);
      },
      { rootMargin: '-38% 0px -52% 0px', threshold: [0, 0.25, 0.6] },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, [items]);

  if (items.length < 2) return null;

  const jump = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <nav className="r405-toc" aria-label={label} ref={navRef}>
      <p className="r405-toc-title">{label}</p>
      <ol>
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              data-current={current === it.id || undefined}
              onClick={(e) => {
                e.preventDefault();
                jump(it.id);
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
export interface Fact {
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
  return (
    <aside className="r405-callout" data-tone={tone} data-w2-reveal>
      <p className="r405-callout-head">
        <Glyph name={icon} size={16} aria-hidden />
        {title}
      </p>
      <div className="r405-callout-body">{children}</div>
    </aside>
  );
}

/* ── LinkRowCard: onward reading rows (icon + title + one-line body) ── */
export interface RowLink {
  to: string;
  icon: GlyphName;
  title: string;
  body: string;
}

export function LinkRowCard({ links, title }: { links: RowLink[]; title: string }) {
  return (
    <section className="r405-onward" aria-label={title} data-w2-reveal>
      <h2 className="r405-onward-head">{title}</h2>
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
