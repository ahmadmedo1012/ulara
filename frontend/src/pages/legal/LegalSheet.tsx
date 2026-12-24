import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../../hooks/usePageTitle';
import { usePublicFragmentHistory } from '../../hooks/usePublicFragmentHistory';
import { PublicShell } from '../../components/landing/r369/pages/PublicShell';
import { PageHead } from '../../components/landing/r369/pages/sections';
import { Glyph, type GlyphName } from '../../components/icons';
import { LinkRowCard, StickyToc, usePageSections } from '../public-kit/kit';
/* r420 P5 · section titles rise word-by-word into view. */
import { KineticHeading } from '../../components/kinetic/KineticHeading';
// r405 (ember-public · W2): the document sheets' editorial additions.
import '../../styles/public/public-editorial.css';
/* r424-a · A3 — calm measure (≤70ch) + document type scale. */
import '../../styles/public/legal-r424.css';
// r369 slice B — the sheet rides the warm world: PublicShell chrome
// (the landing's nav + footer), the kit's PageHead, and the T1 article
// grammar. The lg-* names stay as the API the nine pages and their
// tests already speak; their LOOK is re-keyed in legal.css to tokens +
// world shapes (22px cards, circled numbers, no hairline drafting
// frame, no mono-bracket indices, no grain). The public chunk never
// imports the student kit (components/student).
import '../../styles/legal.css';

/** The canonical public URL every page's canonical/OG:url derives from
 * (index.html:33 — the one absolute base the site declares).
 *
 * r415 finding (documented in docs/audits/20261211/glm53-public-platform.md,
 * NOT applied): RouteCanonical (App.tsx) rewrites link[rel=canonical]
 * to window.location.origin on every route while this hook ran with
 * the fixed vercel.app base, so og:url permanently declared
 * ulara.vercel.app on custom domains and canonical fought between two
 * writers. The runtime-origin fix is a one-line change but the pinned
 * assertion lives in tests/unit/legal-pages.test.tsx — a file owned by
 * the parallel audit/eyes-20261211 branch — so the patch is left for
 * that branch's integrator. */
const CANONICAL_BASE = 'https://ulara.vercel.app';

/* ═══ useLegalMeta — per-page head metadata ══════════════════════════
 *
 * The guest document sheets own their head tags the way the auth pages
 * own their tab title (usePageTitle): on mount, the page's description
 * lands on <meta name="description">, its path on the canonical link
 * and og:url, its title on og:title and the tab — and EVERY previous
 * value is restored on unmount, so route changes chain cleanly exactly
 * like the title does (the landing's platform description must come
 * back when a visitor leaves a policy sheet). SSR/jsdom-safe: every
 * access is guarded. */

function setMeta(selector: string, attr: string, value: string): string | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const previous = el.getAttribute(attr);
  el.setAttribute(attr, value);
  return previous;
}

/* r405 · W5 — the six family share cards (scripts/art/build-og-family.mjs)
 * exist on every deploy but no route ever pointed at them; this seat
 * wires the family card per page so a shared link shows the page it
 * is, not the global card. Same set/restore contract as the rest. */
const OG_FAMILY_IMAGE: Record<string, string> = {
  legal: '/og/ulara-og-legal-1200x630.png',
  product: '/og/ulara-og-product-1200x630.png',
  campus: '/og/ulara-og-campus-1200x630.png',
  auth: '/og/ulara-og-auth-1200x630.png',
  colleges: '/og/ulara-og-colleges-1200x630.png',
};

export function useLegalMeta(opts: {
  /** The page's Arabic title (the tab context, usePageTitle's contract). */
  title: string;
  /** The page's own path — canonical + og:url derive the absolute URL. */
  path: string;
  /** The honest one-line description (its own words, never the landing's). */
  description: string;
  /** r405 · W5 — the family share card (legal/product/campus/auth/colleges);
   * the global card stays when omitted. */
  ogImage?: keyof typeof OG_FAMILY_IMAGE;
}): void {
  const { title, path, description, ogImage } = opts;
  usePageTitle(title);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const canonical = `${CANONICAL_BASE}${path}`;
    const prevDescription = setMeta('meta[name="description"]', 'content', description);
    const prevCanonical = setMeta('link[rel="canonical"]', 'href', canonical);
    const prevOgTitle = setMeta('meta[property="og:title"]', 'content', title);
    /* r424 L5 — the twitter card rides the same seat (was static home
       copy on every route, so shares rendered the landing's title) */
    const prevTwTitle = setMeta('meta[name="twitter:title"]', 'content', title);
    const prevTwDesc = setMeta('meta[name="twitter:description"]', 'content', description);
    const prevOgUrl = setMeta('meta[property="og:url"]', 'content', canonical);
    const prevOgImage = ogImage
      ? setMeta('meta[property="og:image"]', 'content', `${CANONICAL_BASE}${OG_FAMILY_IMAGE[ogImage]}`)
      : null;
    return () => {
      if (typeof document === 'undefined') return;
      if (prevDescription !== null) {
        setMeta('meta[name="description"]', 'content', prevDescription);
      }
      if (prevCanonical !== null) {
        setMeta('link[rel="canonical"]', 'href', prevCanonical);
      }
      if (prevOgTitle !== null) {
        setMeta('meta[property="og:title"]', 'content', prevOgTitle);
      }
      if (prevTwTitle !== null) {
        setMeta('meta[name="twitter:title"]', 'content', prevTwTitle);
      }
      if (prevTwDesc !== null) {
        setMeta('meta[name="twitter:description"]', 'content', prevTwDesc);
      }
      if (prevOgUrl !== null) {
        setMeta('meta[property="og:url"]', 'content', prevOgUrl);
      }
      if (prevOgImage !== null) {
        setMeta('meta[property="og:image"]', 'content', prevOgImage);
      }
    };
  }, [title, path, description, ogImage]);
}

/* ═══ The shell ══════════════════════════════════════════════════════ */

/**
 * LegalSheet — the public document shell, r369 slice B: the warm
 * world's PublicShell chrome (nav + footer + theme control) around a
 * POLICY DOCUMENT on the T1 article grammar — the kit's PageHead
 * (circled index, display head, lede, pill actions), then the circled
 * section bars, world-card cells, and the honest colophon with the
 * آخر تحديث stamp. Everything the nine public pages share; the page
 * components own only their words. The R320–R341 drafting grammar
 * (frame, grain, mono brackets, hairline cells) is retired.
 */
export function LegalSheet({
  title,
  lede,
  updated,
  icon = 'shield',
  channelSection,
  children,
}: {
  /** The page's ONE h1 (Arabic, no tashkeel). */
  title: ReactNode;
  /** The one-paragraph lede under the h1. */
  lede: ReactNode;
  /** The آخر تحديث date (LEGAL_UPDATED — one stamp for the whole suite). */
  updated: string;
  /** r405 · W2 — each document carries its own glyph (the family shared
   * one shield; the pages now read apart at a glance). */
  icon?: GlyphName;
  channelSection?: { id: string; label: string };
  children: ReactNode;
}) {
  /* r369 — the T1 article: PublicShell chrome, the kit's head, then the
     numbered sections as world cards. Same words, same colophon, same
     stamp; the drafting frame is retired. */
  /* r405 · W2 — the document rail: the sheet's own numbered sections,
   * clickable with scroll-spy (the ScrollSpine chip keeps the progress
   * story on every viewport; the rail gives agency on wide screens). */
  const sections = usePageSections();
  usePublicFragmentHistory(true, '.p369-main .lg h2.lg-bar[id]');
  return (
    <PublicShell>
      <StickyToc items={sections} label="محتويات الوثيقة" />
      <div className="lg p369-t1">
        <PageHead
          n="01"
          icon={icon}
          kicker="وثيقة سياسة"
          title={title}
          lead={lede}
          actions={(
            <>
              {channelSection ? (
                <a href={`#${channelSection.id}`} className="w369-btn w369-btn-primary">{channelSection.label}</a>
              ) : (
                <Link to="/contact" className="w369-btn w369-btn-primary">قناة التواصل</Link>
              )}
              {/* r405 · W2 — the print affordance the help page promises:
                  a real control that does exactly what it says. */}
              <button
                type="button"
                className="w369-btn w369-btn-ghost"
                onClick={() => window.print()}
              >
                <Glyph name="print" size={16} aria-hidden />
                طباعة الوثيقة
              </button>
              <Link to="/" className="w369-btn w369-btn-ghost">الصفحة الرئيسية</Link>
            </>
          )}
        />

        {children}

        <footer className="lg-colophon">
          <p className="lg-colophon-line">منصّة مستقلّة · بيانات العرض اصطناعية بالكامل</p>
          <p className="lg-colophon-stamp">
            آخر تحديث: <span className="lg-mono" dir="ltr">{updated}</span>
          </p>
        </footer>
      </div>
    </PublicShell>
  );
}

/**
 * LegalSectionBar — the policy sheet's numbered heading on the pattern
 * library's section seat (pf-section-header): a strong opening hairline
 * + the mono `[nn]` index (LTR, decorative — the Arabic title carries
 * the meaning) + the section title. The §B2 student SectionBar's
 * register in the PUBLIC sheet's own classes — the public chunk must
 * never import the student kit.
 */
export function LegalSectionBar({
  index,
  title,
  id,
  focusOnJump,
}: {
  /** 1-based — rendered zero-padded 01, 02… */
  index: number;
  /* r420 A6: ReactNode so a caller can pin a phone line-break
     (the /app §02 colon seat); strings keep the KineticHeading
     word-rise exactly as before. */
  title: ReactNode;
  /** Optional anchor id (aria-labelledby wiring). */
  id?: string;
  /** Let a native fragment jump focus this heading without adding a Tab stop. */
  focusOnJump?: boolean;
}) {
  /* r369 — the circled number replaces the mono-bracket index (the
     drafting grammar is retired); still LTR and decorative, the Arabic
     title still carries the meaning. */
  return (
    <h2 className="lg-bar p369-article-head" id={id} tabIndex={focusOnJump ? -1 : undefined}>
      <span className="lg-bar-index p369-article-num" dir="ltr" aria-hidden="true">
        {String(index).padStart(2, '0')}
      </span>
      <span className="lg-bar-title">{typeof title === 'string' ? <KineticHeading text={title} /> : title}</span>
    </h2>
  );
}

/**
 * LegalCell — one hairline-ruled block: the document's basic container
 * (radius 0, 1px rule, no shadow — the r313 ladder). Sections compose
 * their paragraphs, lists and tables inside cells.
 */
export function LegalCell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ? `lg-cell ${className}` : 'lg-cell'}>
      {children}
    </div>
  );
}

/**
 * PendingTag — the honest `[يُستكمل قبل الإطلاق]` marker: every legal
 * fact the owner hasn't decided yet is VISIBLE but tasteful (mono,
 * muted ink, never hidden and never guessed) and mirrored as a row in
 * docs/redesign/r320/LEGAL-TODO.md — the audit trail the pages and the
 * TODO file can never drift apart (LEGAL-TODO §3 rules 1 + 5).
 */
export function PendingTag() {
  return <span className="lg-pending">[يُستكمل قبل الإطلاق]</span>;
}

/**
 * CodeRun — a Latin/technical run inside Arabic prose (storage keys,
 * cookie names, routes, TTL values): dir=ltr mono, wrapped in <bdi> so
 * the surrounding sentence's bidi flow is never punctured (the R319
 * mono-run contract).
 */
export function CodeRun({ children }: { children: string }) {
  return (
    <bdi className="lg-code lg-mono" dir="ltr">
      {children}
    </bdi>
  );
}


/* ═══ r405 · W2 — «اقرأ أيضًا»: the family cross-links ═══════════════
 * Each policy sheet closes with its siblings' honest one-liners (the
 * same ledes the pages themselves carry), so a reader inside one
 * document can walk the family without going back to the footer. */
const LEGAL_FAMILY = [
  { to: '/legal/privacy', icon: 'shield', title: 'سياسة الخصوصية', body: 'ما تجمعه أُلارا ولماذا، وأين يُخزَّن، وحقوقك.' },
  { to: '/legal/terms', icon: 'file', title: 'شروط الاستخدام', body: 'ما هي أُلارا وما ليست، وقواعد الحساب والمحتوى.' },
  { to: '/legal/cookies', icon: 'settings', title: 'ملفات تعريف الارتباط', body: 'الكوكي الوحيد ومفاتيح التخزين التسعة، وما يُحذف عند الرفض.' },
  { to: '/legal/accessibility', icon: 'users', title: 'بيان إمكانية الوصول', body: 'ما نطبّقه فعلًا للوصولية وما لم يُقيَّم بعد.' },
  { to: '/legal/security', icon: 'lock', title: 'الأمن والإفصاح المسؤول', body: 'الضوابط المطبَّقة فعليًا وطريق الإبلاغ عن الثغرات.' },
  { to: '/legal/data', icon: 'layers', title: 'البيانات وبيانات العرض', body: 'الحدّ بين بيانات العرض الاصطناعية وبياناتك الحقيقية.' },
] as const;

export function LegalAlsoSee({ current, exclude = [] }: { current: string; exclude?: string[] }) {
  const links = LEGAL_FAMILY
    .filter((l) => l.to !== current && !exclude.includes(l.to))
    .slice(0, 3)
    .map((l) => ({ ...l }));
  return <LinkRowCard title="اقرأ أيضًا" links={links} />;
}
