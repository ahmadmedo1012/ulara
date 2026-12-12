import type { ReactNode } from 'react';

/**
 * SectionBar — R319 §B2 · the dashboard's section title bar.
 *
 * The owner's second iPhone screenshot read «لوحة التحكم / اليوم /
 * مقرّراتك» as three giant equal-weight words in one screen. R319 seats
 * the page into the reference drafting-sheet grammar: every section below
 * the masthead opens with a section title bar —
 *
 *      اليوم ───────────────────────── 03
 *
 * — the Arabic title at the section register, a hairline rule filling
 * the remainder (the r305s-kicker's heading-and-divider-as-one-object
 * idea, carried forward), and quiet mono metadata at the end (counts
 * as data — the reference's `ALL [16]` register — never decoration).
 *
 * r351 A2 (Q2): the `[0N]` gutter index is RETIRED — the numerals
 * rendered out of DOM order on several dashboards (teacher 02→01→03,
 * the AI pages 02, 05, 03) and sequential-in-DOM could not be kept
 * honest across filtered states. The h2 + hairline + meta carry the
 * grammar alone.
 *
 * The h2 stays the section's semantic heading (the PageHeader contract:
 * one h1 per route, sections answer with h2s).
 */
export function SectionBar({
  title,
  meta,
  action,
  id,
}: {
  /** The Arabic section title (the section's h2). r420b: ReactNode so
   *  the student home's bars can ride KineticHeading; strings render
   *  verbatim for every other caller. */
  title: ReactNode;
  /** Quiet trailing metadata — a mono count, a code. Data only. */
  meta?: ReactNode;
  /** Optional trailing action (a ghost link — never the page's accent CTA). */
  action?: ReactNode;
  /** Optional id for the h2 (aria-labelledby wiring). */
  id?: string;
}) {
  return (
    <div className="r319s-bar">
      <h2 className="r319s-bar-title" id={id}>
        {title}
      </h2>
      <span className="r319s-bar-rule" aria-hidden="true" />
      {meta !== undefined && <span className="r319s-bar-meta">{meta}</span>}
      {action !== undefined && <span className="r319s-bar-action">{action}</span>}
    </div>
  );
}

/**
 * Count for a SectionBar's meta end. WORLD LAYER (docs/world/lane3):
 * the padded `02` mono-index register retires — the meta reads the
 * caller's countAr phrase («إشعاران», «3 التزامات اليوم») in the
 * academic voice, visibly for everyone. The rendered text IS the
 * accessible name (no sr-only duplicate). `n` stays in the interface
 * (same exports/props contract); callers keep passing it.
 */
export function BarCount({ srLabel }: { n: number; srLabel: string }) {
  return (
    <span className="r319s-bar-meta">
      <bdi className="r319s-count">{srLabel}</bdi>
    </span>
  );
}
