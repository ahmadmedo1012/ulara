import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Reveal } from '../motion/Reveal';
import { CountIn } from '../motion/CountIn';
import { RegCross } from './RegCross';

/* r415 — the art-v2 string seat is now lazy: DuotoneScene owns its own
 * stylesheet (styles/landing/art-v2.css — the duo-scene/fs-* grammar
 * loads nowhere today, so a string `art` rendered unstyled), and the
 * component graph it drags would otherwise ride EVERY SheetEmpty
 * consumer. Every current caller passes a ReactNode, so the boundary
 * costs nothing until a string scene is actually requested — then the
 * scene AND its CSS arrive as one late chunk. */
const DuotoneScene = lazy(() =>
  import('../landing/plates/DuotoneScene').then((m) => ({ default: m.DuotoneScene })),
);

/* ═══════════════════════════════════════════════════════════════════
   R359 (A3) — THE SHEET GRAMMAR patterns.
   ─────────────────────────────────────────────────────────────────────
   The authenticated product's page grammar, translated from the
   reference's drawing-sheet language (full contract in
   styles/shared/r359-grammar.css):

     SheetSection   the framed block — hairline frame + registration
                    crosses + `[nn]` mono index + Latin mono caption +
                    the Arabic title + an aside slot on the rule.
     KpiBand        the hairline-divided metrics strip (huge mono
                    numerals, count-in, deltas in the ONE signal).
     DataSheet      the dense hairline table (mono numerics, sticky
                    mono head, labelled cards ≤640px).
     CoordReadout   the live mono X/Y scroll instrument.
     SheetEmpty     the hairline placeholder frame (empty/error).

   Honesty laws (the r351 lesson): indices are ALWAYS explicit strings
   the page passes — never auto-numbered, never derived from array
   position, so filtering/reordering can never lie. Numbers arrive as
   numbers (the band formats + counts them) or pre-formatted strings
   (rendered verbatim, no count). Latin micro-labels are REAL
   classifications (sheet codes, column keys), never decoration.
   ═══════════════════════════════════════════════════════════════════ */

/* ── SheetSection ─────────────────────────────────────────────────── */

export function SheetSection({
  index,
  caption,
  title,
  desc,
  aside,
  children,
  size,
  pad = 'default',
  reveal = true,
  className,
  id,
}: {
  /** The bracketed mono index — an EXPLICIT string ('01'), never derived. */
  index?: string;
  /** Latin mono micro-caption over the title (a real classification). */
  caption?: string;
  /** The Arabic section title (h2/h3 by size). */
  title?: ReactNode;
  /** Optional Arabic explainer under the title (the head's second line). */
  desc?: ReactNode;
  /** Actions slot on the head rule. */
  aside?: ReactNode;
  children: ReactNode;
  /** lg = the in-page band scale (app-h2); default = the frame scale (app-h3). */
  size?: 'lg';
  /** Body padding register. */
  pad?: 'default' | 'none' | 'tight';
  /** Arm the settle + draw-in reveal (default on). */
  reveal?: boolean;
  className?: string;
  id?: string;
}) {
  const cls = [
    'sg-section',
    size === 'lg' ? 'sg-section--lg' : '',
    pad === 'none' ? 'sg-section--pad-none' : '',
    pad === 'tight' ? 'sg-section--pad-tight' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const inner = (
    <>
      {/* P3/r363 (B1): the corner crosses draw from the ONE RegCross
          primitive (13px hollow-center crosshair, hairline ink); the
          .sg-reg classes stay for the r359 seats (the whole box
          OUTSIDE the corner, 3px gap). */}
      <RegCross className="sg-reg sg-reg--tl" />
      <RegCross className="sg-reg sg-reg--tr" />
      <RegCross className="sg-reg sg-reg--bl" />
      <RegCross className="sg-reg sg-reg--br" />
      {(title !== undefined || caption !== undefined || aside !== undefined || desc !== undefined) && (
        <header className="sg-head">
          <div className="sg-head-main">
            {index !== undefined && <span className="sg-index" aria-hidden="true">[{index}]</span>}
            <div>
              {caption !== undefined && <span className="sg-caption">{caption}</span>}
              {title !== undefined && <h2 className="sg-title">{title}</h2>}
              {desc !== undefined && <p className="sg-desc">{desc}</p>}
            </div>
          </div>
          {aside !== undefined && <div className="sg-aside">{aside}</div>}
        </header>
      )}
      <div className="sg-body">{children}</div>
    </>
  );
  if (!reveal) {
    return (
      <section id={id} className={cls}>
        {inner}
      </section>
    );
  }
  /* the sanctioned one-shot belt drives data-revealed; the grammar's
   * draw rule + settle key off it (r359-grammar.css §1/§8). */
  return (
    <Reveal as="section" id={id} className={cls} distance="small">
      {inner}
    </Reveal>
  );
}

/* ── KpiBand ──────────────────────────────────────────────────────── */

export type KpiTone = 'neutral' | 'positive' | 'warning' | 'danger' | 'signal';

/* r424-F3 — the sparkline seat is additive: an item MAY carry `spark`
   (a short numeric series); KpiCell renders a thin ink bar-ramp under
   the delta line. The series is whatever the PAGE already derived
   (per-faculty counts, per-kind shares…) — KpiBand invents nothing,
   and an absent/empty series renders nothing. */
export interface KpiItem {
  /** The bracketed mono index — explicit, page-authored. */
  index?: string;
  /** Latin mono caption (real classification: COURSES / GPA / …). */
  caption?: string;
  /** The Arabic label under the numeral. */
  label: string;
  /** A number counts in formatted; a string or node renders verbatim
   *  (r365: ReactNode joins so pages can ride CountIn inside the cell). */
  value: number | string | ReactNode;
  /** Optional unit appended to the numeral (٪ / مقرر). */
  unit?: string;
  /** The delta line (mono, tone-colored). */
  delta?: string;
  deltaTone?: KpiTone;
  /* r365 — the flat delta FLAG: a small solid triangle rendered before
   * the delta caption, playing the reference's signal-flag role in the
   * KPI band (direction, not decoration: up/down/flat). Additive —
   * every existing page keeps rendering unchanged when absent. */
  deltaDir?: 'up' | 'down' | 'flat';
  tone?: KpiTone;
  /** Marks a not-yet datum — the honest-empty register. */
  empty?: boolean;
  /** Turns the cell into a full-cell link. */
  to?: string;
  xl?: boolean;
  /** r424-F3 — the sparkline series (page-derived numbers only). */
  spark?: readonly number[];
}

const DELTA_TONE: Record<KpiTone, string | undefined> = {
  neutral: undefined,
  positive: 'positive',
  warning: 'warning',
  danger: 'danger',
  signal: 'signal',
};

function KpiCell({ item }: { item: KpiItem }) {
  /* r379 D10: percent units join tight (80٪ / 80%); real-word units keep
     the space (6 مقرر). A space before ٪ is the orphan-sign defect the
     r376 sweep flags — it must never come back. */
  const unitSep = item.unit === '%' || item.unit === '٪' ? '' : ' ';
  const valueNode =
    typeof item.value === 'number' ? (
      <>
        <CountIn value={item.value} />
        {item.unit ? `${unitSep}${item.unit}` : ''}
      </>
    ) : (
      <>
        {item.value}
        {item.unit ? `${unitSep}${item.unit}` : ''}
      </>
    );
  const body = (
    <>
      {(item.index !== undefined || item.caption !== undefined) && (
        <span className="sg-kpi-top">
          {item.index !== undefined && <span className="sg-index">[{item.index}]</span>}
          {item.caption !== undefined && <span className="sg-label">{item.caption}</span>}
        </span>
      )}
      <span className="sg-kpi-value">{item.empty ? '—' : valueNode}</span>
      <span className="sg-kpi-label">{item.label}</span>
      {item.delta !== undefined && (
        <span
          className="sg-kpi-delta"
          data-tone={DELTA_TONE[item.deltaTone ?? 'neutral']}
          data-dir={item.deltaDir}
        >
          {item.delta}
        </span>
      )}
      {/* r424-F3 — the sparkline ramp: the last bar takes the ink, the
          rest rest at the track tone; role=img carries the series to AT
          (the numbers stay the page's own derivation, spelled out). */}
      {!item.empty && item.spark && item.spark.length >= 2 && (
        <span
          className="sg-kpi-spark"
          role="img"
          aria-label={`${item.label}: ${item.spark.join('، ')}`}
        >
          {item.spark.map((v, i) => (
            <i
              key={i}
              style={{ blockSize: `${Math.max(14, Math.min(100, v))}%` }}
            />
          ))}
        </span>
      )}
    </>
  );
  return item.to !== undefined ? (
    <Link to={item.to} className="sg-kpi" data-empty={item.empty ? 'true' : undefined} data-size={item.xl ? 'xl' : undefined}>
      {body}
    </Link>
  ) : (
    <div className="sg-kpi" data-empty={item.empty ? 'true' : undefined} data-size={item.xl ? 'xl' : undefined}>
      {body}
    </div>
  );
}

export function KpiBand({ items, className, label = 'مؤشرات' }: { items: KpiItem[]; className?: string; label?: string }) {
  if (items.length === 0) return null;
  return (
    <div className={`sg-kpis${className ? ` ${className}` : ''}`} role="group" aria-label={label}>
      {items.map((item, i) => (
        <KpiCell item={item} key={`${item.label}-${i}`} />
      ))}
    </div>
  );
}

/* ── DataSheet ────────────────────────────────────────────────────── */

export interface DataSheetColumn<Row> {
  key: string;
  label: string;
  /** mono numeric register (tabular, LTR isolate). */
  numeric?: boolean;
  /** mono micro-text register. */
  mono?: boolean;
  /** hide this column's label on the mobile cards (e.g. arrow cell). */
  noLabel?: boolean;
  render: (row: Row, index: number) => ReactNode;
}

export function DataSheet<Row>({
  columns,
  rows,
  caption,
  rowTone,
  rowTo,
  onRowClick,
  empty,
  loading,
  className,
}: {
  columns: DataSheetColumn<Row>[];
  rows: Row[];
  /** The table's accessible caption (Arabic). */
  caption: string;
  /** Row tone → the inline-start pin colour. */
  rowTone?: (row: Row, index: number) => KpiTone | undefined;
  /** Row link target — makes rows clickable with the arrow register.
   * r415: the FIRST column's rendered content becomes a real <Link>
   * (the AT/keyboard/open-in-new-tab target), and the row delegates
   * plain primary clicks to the same destination — the painted row
   * affordance (cursor, hover, arrow) never lies again. */
  rowTo?: (row: Row, index: number) => string | undefined;
  /** R359 final · W3 — click handler (the workspace's dialog-opening
   * rows): the clickable + cursor register without a navigation. */
  onRowClick?: (row: Row, index: number) => void;
  empty?: ReactNode;
  loading?: boolean;
  className?: string;
}) {
  const clickable = rowTo !== undefined || onRowClick !== undefined;
  if (loading) {
    /* r415: the skeleton table renders the SAME column count as the
     * populated one — the leading pin cell and (when clickable) the
     * trailing arrow cell exist in both branches, and the busy table
     * rides the same labelled scrollable region, so the skeleton →
     * data handoff never shifts every column (it shifted by one/two
     * cells on every institutional table load before). */
    return (
      <div className="sg-sheet-wrap" role="region" aria-label={caption} tabIndex={0} aria-busy="true">
        <table className="sg-table">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" aria-hidden="true" style={{ inlineSize: '1rem' }} />
              {columns.map((c) => (
                <th key={c.key} scope="col">
                  {c.label}
                </th>
              ))}
              {clickable && <th scope="col" aria-hidden="true" style={{ inlineSize: '1rem' }} />}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }).map((_, r) => (
              <tr key={r}>
                <td className="sg-no-label" aria-hidden="true">
                  <span className="sg-row-pin" />
                </td>
                {columns.map((c) => (
                  <td key={c.key}>
                    <span className="pat-skeleton" style={{ display: 'inline-block', inlineSize: '60%', blockSize: '0.9em' }} />
                  </td>
                ))}
                {clickable && <td className="sg-no-label" aria-hidden="true" />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (rows.length === 0) {
    return <>{empty ?? <SheetEmpty title="لا بيانات بعد" desc="ستظهر السجلات هنا فور توفرها." />}</>;
  }
  return (
    <div className={`sg-sheet-wrap${className ? ` ${className}` : ''}`} role="region" aria-label={caption} tabIndex={0}>
      <table className="sg-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" aria-hidden="true" style={{ inlineSize: '1rem' }} />
            {columns.map((c) => (
              /* R359 final: a noLabel column (actions/pin cells) renders an
               * aria-hidden empty th — axe's empty-table-header rule
               * otherwise flags the screen-reader-empty header cell. */
              <th
                key={c.key}
                scope="col"
                aria-hidden={c.noLabel || c.label === '' ? 'true' : undefined}
              >
                {c.label}
              </th>
            ))}
            {clickable && <th scope="col" aria-hidden="true" style={{ inlineSize: '1rem' }} />}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const tone = rowTone?.(row, i);
            const to = rowTo?.(row, i);
            const cells = (
              <>
                <td className="sg-no-label" aria-hidden="true">
                  <span className="sg-row-pin" />
                </td>
                {columns.map((c, ci) => (
                  <td
                    key={c.key}
                    data-label={c.noLabel ? '' : c.label}
                    className={`${c.numeric ? 'sg-num' : ''} ${c.mono ? 'sg-mono' : ''} ${c.noLabel ? 'sg-no-label' : ''}`.trim() || undefined}
                  >
                    {/* r415: rowTo's target — the first column's
                     * content rides a REAL link (focusable, announced,
                     * middle-click/modifier friendly); the row below
                     * delegates plain clicks to the same destination.
                     * The first column's render must therefore stay
                     * non-interactive content. */}
                    {to !== undefined && ci === 0 ? (
                      <Link to={to} className="sg-row-link">
                        {c.render(row, i)}
                      </Link>
                    ) : (
                      c.render(row, i)
                    )}
                  </td>
                ))}
                {clickable && (
                  <td className="sg-no-label sg-num" aria-hidden="true">
                    <span className="sg-row-go">
                      <ArrowLeft size={16} aria-hidden="true" />
                    </span>
                  </td>
                )}
              </>
            );
            if (to !== undefined) {
              /* r415: the row used to paint the full clickable register
               * (cursor, hover, arrow cell) with NO behaviour — the
               * `to` branch rendered a plain <tr>. The anchor above is
               * the target; the row now delegates plain primary clicks
               * TO THE ANCHOR ITSELF (one navigation source — the
               * Link's own handler, so the row never needs router
               * context of its own). Modifier/middle clicks and anything
               * landing inside the anchor fall through to the anchor's
               * own contract. */
              return (
                <tr
                  key={i}
                  data-tone={tone}
                  data-clickable="true"
                  onClick={(e) => {
                    if (e.defaultPrevented) return;
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    if (e.button !== 0) return;
                    const target = e.target as HTMLElement | null;
                    if (target?.closest('a') != null) return;
                    (e.currentTarget.querySelector('a.sg-row-link') as HTMLElement | null)?.click();
                  }}
                >
                  {cells}
                </tr>
              );
            }
            if (onRowClick !== undefined) {
              /* the workspace's dialog-opening rows: button semantics on
               * the row (Enter/Space), cursor + hover registers via
               * [data-clickable] — no fake anchor; the accessible name
               * is the row's own content. */
              return (
                <tr
                  key={i}
                  data-tone={tone}
                  data-clickable="true"
                  role="button"
                  tabIndex={0}
                  onClick={() => onRowClick(row, i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onRowClick(row, i);
                    }
                  }}
                >
                  {cells}
                </tr>
              );
            }
            return (
              <tr key={i} data-tone={tone}>
                {cells}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ── CalloutTag ───────────────────────────────────────────────────── */

export function CalloutTag({
  pin,
  children,
  tone,
}: {
  /** The pin's mono content — a digit or a short code. */
  pin: string;
  children: ReactNode;
  tone?: 'signal' | 'neutral' | 'positive';
}) {
  return (
    <span className="sg-tag" data-tone={tone}>
      <span className="sg-tag-pin" aria-hidden="true">
        {pin}
      </span>
      <span>{children}</span>
    </span>
  );
}

/* ── CoordReadout ─────────────────────────────────────────────────── */

export function CoordReadout() {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const raf = useRef(0);
  useEffect(() => {
    /* `.content` is the app's ONE scroll container (the body never
     * scrolls — layout.css); the instrument reads ITS offset. Falls
     * back to window for non-shell mounts (e.g. /__design). */
    const scroller =
      (document.querySelector<HTMLElement>('.has-shell .content') as HTMLElement | null) ??
      (document.querySelector<HTMLElement>('.content') as HTMLElement | null);
    /* r387 P2 (exam-runner scroll p95): the readout is display:none at
     * <=920px (shared/r359-grammar.css) but the rAF read still fired a
     * setPos per scroll frame there — ~260 hidden commits per 3000px
     * scroll (A/B --commits, phone profile, 4x CPU). Track only while
     * the instrument can actually render. */
    const mq = window.matchMedia('(max-width: 920px)');
    let queued = false;
    const read = () => {
      queued = false;
      if (mq.matches) return; // hidden — nothing to show, skip the commit
      const x = Math.round(scroller?.scrollLeft ?? window.scrollX ?? 0);
      const y = Math.round(scroller?.scrollTop ?? window.scrollY ?? 0);
      setPos((p) => (p.x === x && p.y === y ? p : { x, y }));
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      raf.current = requestAnimationFrame(read);
    };
    (scroller ?? window).addEventListener('scroll', onScroll, { passive: true });
    read();
    return () => {
      (scroller ?? window).removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf.current);
    };
  }, []);
  const fmt = (n: number) => String(Math.min(Math.abs(n), 9999)).padStart(4, '0');
  return (
    <div className="sg-coords" aria-hidden="true">
      X:{fmt(pos.x)}PX / Y:{fmt(pos.y)}PX
    </div>
  );
}

/* ── SheetEmpty ───────────────────────────────────────────────────── */

export function SheetEmpty({
  title,
  desc,
  action,
  code,
  art,
  artAlt,
}: {
  title: string;
  desc?: string;
  action?: ReactNode;
  /** Optional mono sheet-code (NO-DATA / ERROR / …). */
  code?: string;
  /* r367 (the r365 NEXT item): the optional art-v2 scene seat — the
   * empty sheet may carry ONE duotone scene (the strip variant) above
   * the frame register; omitted keeps the pre-r367 framed register
   * verbatim. The scene is atmosphere: alt stays empty (the copy
   * names the state), the flat-shape kit rides the scene's own
   * grammar. r397 B-6: the seat also takes a procedural ink plate
   * (ReactNode) — the podium raster is retired from the empty seats. */
  art?: string | ReactNode;
  artAlt?: string;
}) {
  return (
    <div className="sg-empty">
      {art !== undefined && (
        <div className="sg-empty-art" aria-hidden="true">
          {typeof art === 'string' ? (
            <Suspense fallback={null}>
              <DuotoneScene src={art} alt={artAlt ?? ''} variant="strip" />
            </Suspense>
          ) : (
            art
          )}
        </div>
      )}
      <div className="sg-empty-frame">
        <RegCross className="sg-reg sg-reg--tl" />
        <RegCross className="sg-reg sg-reg--tr" />
        <RegCross className="sg-reg sg-reg--bl" />
        <RegCross className="sg-reg sg-reg--br" />
        {code !== undefined && <span className="sg-label">{code}</span>}
      </div>
      <p className="sg-empty-title">{title}</p>
      {desc !== undefined && <p className="sg-empty-desc">{desc}</p>}
      {action !== undefined && <div>{action}</div>}
    </div>
  );
}

/* ── MonoLabel ────────────────────────────────────────────────────── */

export function MonoLabel({ children }: { children: ReactNode }) {
  return <span className="sg-label">{children}</span>;
}

/* ── helpers ──────────────────────────────────────────────────────── */
