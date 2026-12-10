/**
 * r374 «منصّة جامعية هادئة» — the public landing surface.
 *
 * ONE composition, one idea per band, told as a numbered argument about
 * the academic record — not a game loop:
 *   01 المهمّة        hero — the product itself in a phone, + the promise
 *   02 المنهج         every recorded piece of work → mastery points
 *   03 التقدّم        mastery points → course progress and the matrix
 *   04 التوثيق        accumulation → recorded achievements, standing,
 *                     the course certificate (earned, never bought)
 *   05 الانتظام       a calm measure of study rhythm, no punishment
 *   06 المسار         the mastery path (4 academic phases, 20 stations)
 *   07 معًا           student · teacher · admin, then the closing CTA
 *
 * Contracts kept from the previous landing (business, not decoration):
 * · the funnel — exactly 5 primary CTAs → /auth/register (nav, mobile
 *   menu, hero, finale, footer) and exactly 5 login affordances → /auth;
 * · honest copy — no invented product statistics, ratings or testimonials
 *   anywhere. Every number this page animates describes THE PAGE (how many
 *   sections you have read) or a count of things the platform really
 *   ships; the phone mockup is labelled as a demonstration;
 * · accessibility — one h1, landmarks, 44px targets, keyboard-operable
 *   FAQ (native details/summary), a polite live region for the section
 *   index, decorative emblems hidden from the tree;
 * · reduced motion — every reveal and count-up resolves instantly.
 *
 * The old drawing-sheet tree (sections/*, journey/*, hero/*) is retired
 * with the r313 art direction; this file and its sheet are the whole
 * public surface now.
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../lib/routes';
import { PerlinBorder } from '../experience/chrome/PerlinBorder';
import { Logo } from '../../../brand';
/* r378 WP1 (D04): the scroll engine (progress rail / active stage) is
 * the product's shared `layout/scrollEngine` — extracted verbatim from
 * this file so every long surface reuses the landing's physics instead
 * of duplicating it. The presentation (ScrollRail / StageNav /
 * SectionIndex) stays here: this page keeps its own grammar. */
import { prefersReduced } from '../../layout/scrollEngine';

/* ─────────────────────────── motion helpers ─────────────────────────── */

/** Reveal-on-enter. Returns a ref + the boolean; RM resolves true. */

/**
 * r369 reveal — CONTENT IS VISIBLE BY DEFAULT.
 *
 * The old shape (CSS hides everything, then a 1.2s `setTimeout` force-
 * reveals) could pop a band in late and looked identical to a bug. This
 * one is the opposite, and the difference matters for no-JS, print,
 * deep links, screenshots and slow CPUs:
 *
 *   · nothing is hidden until JS decides to hide it;
 *   · and it only decides for an element that starts BELOW the fold, so
 *     nothing on the first screen ever animates (no CLS, no flash);
 *   · the observer then flips `data-reveal="pending"` → `"in"` once,
 *     never back — scrolling up never re-hides content;
 *   · reduced motion, or no IntersectionObserver, means never armed.
 *
 * The visual grammar lives in the sheet (`[data-reveal='pending']`), so
 * this hook carries no timing of its own.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (prefersReduced() || typeof IntersectionObserver === 'undefined') return undefined;
    const box = el.getBoundingClientRect();
    // already on screen (or above it): show it, never animate it
    if (box.top < window.innerHeight * 1.25) return undefined;
    el.dataset.reveal = 'pending';
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          el.dataset.reveal = 'in';
          io.disconnect();
        }
      },
      // reveal 25% of a viewport BELOW the fold: the settle has played before
      // the card arrives, never inside the visible screen after the stop
      { rootMargin: '0px 0px 25% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Counts 0 → target once `run` flips. RM jumps straight to the value. */

/**
 * Reveal safety: the armed state is a PROGRESSIVE ENHANCEMENT, so it is
 * switched off wherever “scroll into view” may never happen — printing
 * (the whole page must be on paper) and a deep link that drops the
 * reader mid-page. Both are real, and both would otherwise hide content
 * the reader is looking at.
 */

/**
 * Ambient loops (the marquee, the flame flicker) only run while on screen.
 * An infinite keyframe loop off screen still wakes the main thread every
 * frame, which is measurable jank during a phone fling. One observer flips
 * `data-ambient` and the CSS pauses the loop (animation-play-state).
 */

/* ─────────────────────────── scroll engine ───────────────────────── */

/* r378 WP1 (D04): useScrollProgress / useActiveSection (the landing's
 * useActiveStage) / the rail writer now live in
 * `components/layout/scrollEngine.ts` — the ONE engine for the landing,
 * the public pages' ScrollSpine and the app shell. Extracted verbatim;
 * the landing's DOM output is unchanged. */

/**
 * Which stage is on screen — the landing's seat of the shared engine's
 * active-section observer: the last band whose top has crossed the
 * middle of the viewport (the [data-stage] nodes, in document order).
 * The node list is read once per mount (the original r369 contract), so
 * the observer is created exactly once per page.
 */

/** The stage pill: travels to the active item (measured, not guessed).
 *  RTL verdict (r385 L2 measured): the physical measure (offsetLeft) +
 *  physical travel (left:0 + translate) are direction-agnostic and land
 *  exactly in RTL — the pill is the anchor links' own offset, not a
 *  guessed fraction. What was broken was staleness: the measure ran
 *  once per active-change, so the cold-load font swap (Baloo/Readex
 *  widening the labels) left the pill 23px off its item, and a window
 *  resize never re-measured at all. The observer + fonts.ready
 *  re-measure closes both; setting the vars never resizes the list
 *  (the pill is absolute), so there is no observer loop. */

/** The slim progress rail: one 2px line in the signal colour. */

/* ─────────────────────────── star jar (scroll) ───────────────────────── */

/**
 * The reader's position in the argument, not a reward: the index counts the
 * numbered sections behind you. It describes THIS PAGE only, which is why
 * it is safe to show — it makes no claim about the product.
 */


/* ─────────────────────────────── nav ─────────────────────────────── */


/* the phone menu carries the full public register; the desktop bar keeps
   the five story seats so the bar never crowds. */

/* r369 phase 3 — the top bar becomes a STAGE navigator: five steps, one
   per story band, with a pill that travels to the active step as you
   scroll. Labels are each band's subject, so the bar reads as the story
   you are inside. */



/* ─────────────────────────────── hero ─────────────────────────────── */


/**
 * The 30-second tour — built in-page instead of shipping a video: one
 * dialog, four beats, each beat is a real screen fragment of the story
 * (task → star → progress → reward). Native <dialog> gives the focus
 * trap, Escape and the backdrop for free; the beats advance on a timer
 * and the reader can step them by hand or close at any point.
 */



/* ───────────────────────────── marquee ───────────────────────────── */



/* ─────────────────────────── numbered story ─────────────────────────── */



/* ── shared: the burst ── */

/**
 * The earned-points note. r369-mat r1 replaced the six-spark confetti with
 * this: one line that rises and fades. A university product confirms an
 * entry; it does not throw a party over it.
 */

/* ── 02 the today list: tap a task, earn its stars ── */


/** the weekly goal, and where the three milestone ticks sit on it */


/* ── 03 the rolling counter: /30, by scroll and by tap ── */

/* the lane, in a 400x110 box; the CSS offset-path below is the SAME curve */


/* three courses with different weights: the same 30 points land at a
   different mastery on each, which is the point of a matrix */


/* r383 phone-smoothness — scroll-driven React state, coalesced on touch.
 * Measured (prod build, 6x CPU throttle, 390px, region-split frames):
 * the scroll-scrub bands cost 2-6x the frames of identical pinned bands
 * without scrubs, and the whole excess was React re-renders — freezing
 * the step setStates took the scrub region from p50 29-36ms with 83-138
 * long frames down to p50 16.9ms with 13, level with the plain pinned
 * bands. So on COARSE POINTERS the scroll-driven step updates coalesce
 * while the finger/fling is moving: only the newest step is kept and it
 * lands 150ms after the scroll pauses (immediately when not scrolling).
 * The continuous in-between motion is carried by the compositor (the
 * view-timeline stage builds and the rail fill), so the pin never looks
 * frozen while React stays off the per-frame path. Fine pointers keep
 * the live per-frame counter they always had. */

/** Coalescing applier on coarse pointers, direct apply elsewhere. */

/* desktop + fine pointer + motion allowed: the stars band becomes a pinned
   scene (see landing/r369.css "round 3 — the pinned scene"; the query is
   mirrored there). r374 S2: a pinned band must never fight native touch
   scrolling, so the query now requires a fine pointer too. */


/* ── 04 documentation: recorded emblems, their thresholds, the issued
      certificate. Earned by the record — never purchased, never granted
      by hand (r374: the old "rewards with a star cost" read as a shop). ── */



/* Scroll scrub: drives a quantised step (0..max) from how far the section
   has travelled through the viewport. Motion-allowed only; one rect read per
   frame, state set only when the step changes. Clicks still work. */


/* ── 05 study rhythm (Sat → Fri, the Gulf week) — a calm measure of
      continuity, never a pressure counter ── */



/* ── 06 the mastery path: four academic phases, twenty stations ──
 *
 * r374: the r369 "20-level ladder" (بذرة … المعلّم, one badge per rung)
 * was the page's strongest game cue. The same progression now reads as an
 * academic path — four named phases, five stations each, every station a
 * study competency a student can recognise — and the emblem is a sober
 * progress ring instead of a drawn badge. */



/**
 * One emblem, drawn from one rule: a static ring, an arc that reads the
 * station's position in the path, and a core whose weight marks the
 * phase. No rays, no halo, no stars — a progress ring, which is what the
 * thing actually is.
 */


/* ── 07 the hand-off: four steps, two phones, one approval ── */



/* ── 08 the showcase: seven real surfaces, one at a time ── */


/**
 * Seven small screens that actually say something — each is a labelled
 * demonstration built from the same primitives as the page, so a reader
 * can tell the student dashboard from the quality console at a glance.
 * Every one is marked «نموذج توضيحي»; none of them shows invented data
 * beyond the fixed demo numbers the rest of the page uses.
 */



/* ── 08 the principles, the true trust block, the audiences ── */




/* ── together: the three views ── */



/* ─────────────────────────────── FAQ ─────────────────────────────── */



/* ─────────────────────────────── CTA ─────────────────────────────── */


/* ───────────────────────────── FOOTER ───────────────────────────── */

const FOOTER_COLS = [
  {
    title: 'المنصّة',
    links: [
      { to: ROUTES.capabilities, label: 'القدرات' },
      { to: ROUTES.colleges, label: 'الكليات' },
      /* r410: «المجتمع» RETIRES from the PUBLIC footer — /community sits
         behind ProtectedRoute allow=['STUDENT'] and is NOT in App.tsx's
         documented guest-bounce list (/vision, /document, /competitions):
         every guest click bounced to login with no rationale. The
         community is an authed product surface; the login CTA carries
         guests to it. /competitions stays (documented intentional
         bounce). */
      { to: ROUTES.competitions, label: 'المسابقات' },
    ],
  },
  {
    title: 'المساعدة',
    links: [
      { to: '/help', label: 'مركز المساعدة' },
      { to: '/contact', label: 'اتصل بنا' },
      { to: '/about', label: 'عن أُلارا' },
      { to: '/app', label: 'حمّل التطبيق' },
    ],
  },
];

/* the nine legal/institutional doors — every one of them is a real route
   (App.tsx); the row rides the © bar. */
const LEGAL_LINKS = [
  { to: '/legal/privacy', label: 'الخصوصية' },
  { to: '/legal/terms', label: 'الشروط' },
  { to: '/legal/cookies', label: 'ملفات التعريف' },
  { to: '/legal/accessibility', label: 'الوصولية' },
  { to: '/legal/security', label: 'الأمن' },
  { to: '/legal/data', label: 'بياناتك' },
  { to: '/about', label: 'عن أُلارا' },
  { to: '/help', label: 'المساعدة' },
  { to: '/contact', label: 'اتصل بنا' },
] as const;

export function Footer({ year }: { year: number }) {
  return (
    <footer className="w369-footer" data-surface="FooterUI">
      <div className="w369-footer-mark" aria-hidden="true"><Logo variant="mark" size={96} /></div>
      <div className="w369-footer-grid">
        <div className="w369-footer-brand">
          <Link to={ROUTES.root} className="w369-brand">
            <span className="w369-brand-mark" aria-hidden="true"><Logo variant="mark" size={36} /></span>
            <span className="w369-brand-word">أُلارا</span>
          </Link>
          {/* the honest identity statement — the SAME sentence /about and
              /legal render (one text, three seats; tests pin the equality). */}
          <p className="w369-footer-note">منصّة تعليمية تقنية مستقلّة. لا تنتمي إلى أيّ مؤسّسة تعليمية ولا تمثّلها؛ وبيانات العرض داخلها تخصّ «مساحة عمل أُلارا التجريبية»: مساحة اصطناعية بالكامل لأغراض العرض، لا تحاكي أي جامعة.</p>
          <div className="w369-footer-cta">
            <Link to={ROUTES.authRegister} className="w369-btn w369-btn-primary">أنشئ حسابك</Link>
            <Link to={ROUTES.auth} className="w369-btn w369-btn-ghost">تسجيل الدخول</Link>
          </div>
        </div>
        {FOOTER_COLS.map((c) => (
          <nav key={c.title} className="w369-footer-col" aria-label={c.title}>
            {/* r380 (Lighthouse a11y on /auth): these column titles sat
                at h3 under the page's h1 — a skipped level, so
                `heading-order` failed. They are not document headings:
                the <nav> already carries the accessible name
                (aria-label={c.title}), so they render as a styled <p>
                instead of promoting a phantom h2 that the legal-page
                heading contracts count. */}
            <p className="w369-footer-title">{c.title}</p>
            <ul>
              {c.links.map((l) => (
                <li key={l.to}><Link to={l.to} className="w369-footer-link">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {/* FooterUI channels: the plan's app + contact doors inside jittered
          Perlin plates that flash crimson on hover/focus. */}
      <nav className="w369-footer-tiles" aria-label="قنوات التواصل والتطبيق">
        <Link to="/app" className="w369-footer-tile">
          <PerlinBorder seed={21} />
          <span>التطبيق</span>
        </Link>
        <Link to="/contact" className="w369-footer-tile">
          <PerlinBorder seed={22} />
          <span>اتصل بنا</span>
        </Link>
        {/* r405 (ember-public · cross-scope, additive): the FAQ tile was a
            dead `#faq` anchor on every inner public page (the id exists
            only on the landing) — it now goes to the help sheet, the
            questions' real home. */}
        <Link to="/help" className="w369-footer-tile">
          <PerlinBorder seed={23} />
          <span>الأسئلة الشائعة</span>
        </Link>
      </nav>
      <div className="w369-footer-legal">
        <span>© {year} أُلارا — جميع الحقوق محفوظة.</span>
        <nav aria-label="روابط قانونية" className="w369-legal-links">
          {LEGAL_LINKS.map((l, i) => (
            <span key={l.to} className="w369-legal-item">
              {i > 0 && <span className="w369-legal-sep" aria-hidden="true" />}
              <Link to={l.to}>{l.label}</Link>
            </span>
          ))}
        </nav>
      </div>
    </footer>
  );
}

/* ───────────────────────────── preloader ───────────────────────────── */

/**
 * The entrance: the brand mark drawing itself, once per session, skippable and
 * entirely skipped under reduced motion. It never blocks the page —
 * the sheet renders underneath and the overlay fades itself out.
 */

/* re-exported for the page composer */
