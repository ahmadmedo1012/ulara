import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Icon } from '../Icon';
import { PageGlyph } from '../primitives/PageGlyph';

/**
 * PageHeader (patterns) — ترويسة الصفحة الكاملة (عقد Agent S — r210).
 *
 * The one page-opening header: optional breadcrumbs → eyebrow → the
 * route's single semantic <h1> → description → meta → actions → tabs.
 * Supersedes primitives/PageHeader for new pages (that one stays for
 * pages other families still own; Agent Z folds the migration).
 *
 * RTL notes: the breadcrumb separator is ChevronLeft because the app is
 * Arabic-first RTL — the forward direction IS left; Icon renders
 * aria-hidden. Breadcrumb links keep a 44px block target via padding.
 *
 * r351 A2 (Q2): the `index` prop + its mono `[01]` gutter label are
 * RETIRED — the numerals rendered out of DOM order on several pages
 * (teacher dashboard 02→01→03) and sequential-in-DOM cannot be kept
 * honest across filtered states. The h1 is the name, alone.
 */
type PageBreadcrumb = {
  label: string;
  to?: string;
};

export function PageHeader({
  title,
  headingLevel = 1,
  description,
  keepDescription,
  eyebrow,
  meta,
  actions,
  breadcrumbs,
  tabs,
  index,
  icon,
}: {
  /** Page title — rendered as the route's single semantic h1.
   *  r420b: ReactNode so a home hero can ride KineticHeading word-rise;
   *  plain strings render verbatim (every existing caller unchanged). */
  title: ReactNode;
  /** Title heading tag (default 1). Specimen surfaces that demonstrate
   *  the header INSIDE an already-titled page (/__design §10) pass 2
   *  so the demo never becomes the page's second h1 (D11 r379). The
   *  pf-page-title voice is class-based, so the look is unchanged. */
  headingLevel?: 1 | 2;
  description?: ReactNode;
  /** Phones hide descriptions; set this when it carries a data caveat,
   *  an ordering or other facts the screen must keep. */
  keepDescription?: boolean;
  /** Small pre-title line (13px, accent-ink). A real classification, never decoration. */
  eyebrow?: string;
  /** R359 (A3): the bracketed mono index — an EXPLICIT page-authored
   *  string ('01'), rendered in the eyebrow line. Never derived from
   *  DOM order (the r351 lesson); pages own their honest numbering. */
  index?: string;
  /** Data line under the description (dates, counts — real data only). */
  meta?: ReactNode;
  /** Header actions row — pass one flex node with the page's buttons. */
  actions?: ReactNode;
  /** Breadcrumb trail; the LAST item renders as aria-current="page" (link ignored). */
  breadcrumbs?: PageBreadcrumb[];
  /** Tab strip under the header block — rendered as-is (consumer owns styling via .tabs). */
  tabs?: ReactNode;
  /**
   * r389 Q5 — the graphic-header seat: a decorative duotone glyph
   * (`.page-glyph` + the .icon-container/.icon-chip/.icon-duo seats)
   * rendered as the header-main's first flex child, beside the text
   * stack. Optional; omitted, the DOM is unchanged.
   */
  icon?: LucideIcon;
}) {
  return (
    <header className="pf-page-header">
      {breadcrumbs !== undefined && breadcrumbs.length > 0 && (
        <nav className="pf-breadcrumbs" aria-label="مسار التنقل">
          <ol>
            {breadcrumbs.map((crumb, i) => {
              const last = i === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${i}`}>
                  {crumb.to !== undefined && !last ? (
                    <Link to={crumb.to}>{crumb.label}</Link>
                  ) : (
                    <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
                  )}
                  {!last && (
                    <span className="pf-crumb-sep" aria-hidden="true">
                      <Icon icon={ChevronLeft} size={16} />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className="pf-page-header-main">
        {/* r415: the r389 PageGlyph primitive — this markup was its
         * verbatim source but never consumed it (the twin inline in
         * primitives/PageHeader stayed too; that file is frozen 4E
         * and keeps its copy). */}
        {icon !== undefined && <PageGlyph icon={icon} />}
        <div className="pf-page-header-text">
          {eyebrow !== undefined && (
            <p className="pf-eyebrow">
              {index !== undefined && (
                <span className="pf-eyebrow-index" aria-hidden="true">[{index}]</span>
              )}
              {eyebrow}
            </p>
          )}
          {headingLevel === 2 ? (
            <h2 className="pf-page-title">{title}</h2>
          ) : (
            <h1 className="pf-page-title">{title}</h1>
          )}
          {description !== undefined && <p className={keepDescription ? 'pf-page-desc keep-phone' : 'pf-page-desc'}>{description}</p>}
          {meta !== undefined && <div className="pf-page-meta">{meta}</div>}
        </div>
        {actions !== undefined && <div className="pf-page-actions">{actions}</div>}
      </div>
      {tabs !== undefined && <div className="pf-page-tabs">{tabs}</div>}
    </header>
  );
}
