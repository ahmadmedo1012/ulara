# BASELINE review — Teacher dashboard (`/teacher/dashboard`, round 0)

Reviewer: sub-agent B (independent). Method: reviewer-manual §1 «全新界面与改版评审»
(tool/workspace variant) + `better-accessibility` (WCAG 2.2 AA). Judged on the worktree
build only (vite :5392 → API :4001). Logged in through the real form at `/auth` as
`teacher@test.ly` (test-account table, `shared/testAccounts.ts`); onboarding modal
completed first (it is first-run state).

Evidence crops: `docs/redesign/r390/EVIDENCE/B-round0/teacher-*.jpg`.

## Quick checklist

- [问题 1] `/teacher/dashboard` 1440/390 light+dark — KPI «1 بحاجة تقييم» (a link to
  `/teacher/assignments`) contradicts the same screen's queue card «لا انتظار — كل
  التسليمات مُقيَّمة» and the target page's «0 تسليمات بانتظار درجتك» → the counters
  reconcile or the labels name their different objects.
- [问题 2] `/teacher/dashboard` **390 @ 200 % text zoom** — horizontal scroll appears
  (scrollWidth 456 > 390) from the closed off-canvas `nav.sidebar` (640 px wide parked
  at `left:390`) + `a.skip-link` (446 px wide at zoom 2) → closed drawer is clipped out
  of layout (WCAG 1.4.10 family).
- [问题 3] `/teacher/dashboard`, `/teacher/assignments` — `span.hr-chip` renders the
  visible text «1 •» (mono `bdi` + CSS dot) while its meaning «عنصر يحتاج متابعة» is
  `sr-only`; on `/teacher/assignments` the same chip shows a bare «•» → sighted users
  get a colour-coded dot with no label.
- [问题 4] teacher family — raw Latin strings in the Arabic UI: `span.sg-label`
  «PENDING» (mobile summary card `[04]PENDING…`) and `span.sidebar-role-code` «FAC»
  (sidebar footer) → translate or map to the Arabic job vocabulary.
- [问题 5] `/teacher/assignments` — date «2026/12/11» (ISO, Latin digits) next to
  «4 ديسمبر» on the dashboard and slash ratio «0 / 27» → one date + ratio convention.
- [提升 1] sidebar: 20+ destinations in 3 groups at 1440 → collapse rarely-used items.
- [提升 2] empty states are the family's best voice — extend it; remove the stray «•».
- [提升 3] motion: two settled animations, both reduced-motion-guarded — keep it this
  quiet on grading screens.

## 1. Three-second test (tool/workspace variant)

At 1440 and at 390 the screen says «لوحة الأستاذ» and within three seconds a teacher can
name: my classes (31 students), attendance (84 %), and the one thing waiting for me.
Surface order is clean and airy (KPI strip → grading queue → schedule/performance
rail); core business relation (students ↔ assessments ↔ grading) is legible at a glance.
Category baseline (learning-management dashboards): sidebar + topbar + KPI strip +
work queues is the accepted grammar — no penalty; the execution above it is tidy.
Not swappable to an unrelated product: every object is academic. No veto triggered —
text legible at 100 % (h1 15.4:1, body 15.4:1, muted lead 6.1:1 measured), main visual
is real UI not a placeholder, protagonist and primary action clear.

## 2. Problems (ranked; max 5)

**问题 1 — MEDIUM (misleading state; the UX walk's wrong turn).** On
`/teacher/dashboard` (1440/390, both themes; `teacher-1440-light-settled.jpg`,
`teacher-390-light.jpg`) the KPI strip says «1 بحاجة تقييم / واجبات ومشروع» and the
page-actions chip says «1 عنصر يحتاج متابعة», while the grading-queue card below says
«لا انتظار — كل التسليمات مُقيَّمة». The KPI is `a.sg-kpi` → `/teacher/assignments`,
where the counters read «0 تسليمات بانتظار درجتك · 0 إجمالي التسليمات المستلمة» and
the queue says «لا تسليمات بانتظار التصحيح»
(`teacher-assignments-empty-vs-kpi.jpg`). Following the dashboard's own signal leads to
a screen that says there is nothing to do. Suspected cause: the KPI counts a different
entity (an assignment wanting attention — e.g. setup/due state) than the queue
(submissions), but borrows grading vocabulary («بحاجة تقييم»). Acceptance: clicking the
«1» lands on a list where the 1 is visible and actionable, or the KPI label names its
object («واجب يحتاج متابعة») and the numbers agree.

**问题 2 — MEDIUM (reflow at zoom).** At 390×844 with 200 % text zoom the page scrolls
horizontally (456 vs 390 CSS px). Offenders measured: the **closed** `nav.sidebar`
(`left:390`, 640 px wide — the mobile drawer parked off-canvas still counted in
scrollWidth) and `a.skip-link` (446 px wide at zoom 2).
`teacher-390-zoom200-overflow.jpg`. Same probe on `/` shows no overflow — this is
family-specific. Acceptance: `scrollWidth == clientWidth` at 390 @ 200 % (clip or
`visibility:hidden` the closed drawer).

**问题 3 — MEDIUM (meaning gap / colour-alone).** `span.hr-chip[data-tone=signal]`
renders «1 •» — `<bdi class="font-mono" dir="ltr">1</bdi>` plus a tone-coloured CSS dot,
with «عنصر يحتاج متابعة» in `sr-only` only. On `/teacher/assignments` the same chip
renders a bare «•» under the page actions. A sighted user cannot learn what the 1 or the
dot means (colour alone; no tooltip/label found). Acceptance: visible label text (even
«1 يحتاج متابعة») or a visible icon+label; no bare dot chips.

**问题 4 — LOW-MEDIUM (locale/voice).** Latin enum values leak into the Arabic UI:
`span.sg-label` «PENDING» inside the mobile summary card (accessible name observed
`[04]PENDING1بحاجة تقييم…` at 390) and `span.sidebar-role-code` «FAC» at the sidebar
footer. Acceptance: Arabic job vocabulary (the project already has one — see the
test-account table's job labels), or explicit `<bdi>` isolation if a code is
deliberately kept.

**问题 5 — LOW (formats).** `/teacher/assignments` table date «2026/12/11» versus the
dashboard's «4 ديسمبر»; slash ratio «0 / 27» (bidi family of home 提升 1). One date
convention and one ratio convention across the family.

## 3. Improvements

**提升 1 (精致度) — sidebar density.** 20+ destinations (لوحة الأستاذ … إدارة البث
المباشر، المعامل الافتراضية، المكتبة الإلكترونية، المساعد الذكي، الملف الأكاديمي،
الرسائل، الإشعارات، المجتمع الجامعي، كليّات الجامعة) in three groups compete with the
work queues; peer products keep 8–12 visible. Target: the daily five first, the rest
under one «المزيد» group — without dropping the current group-label structure (it is
good).

**提升 2 (设计感) — the empty states are the family's voice.** «لا انتظار — كل
التسليمات مُقيَّمة» + mascot-on-clipboard art (mascot correctly confined to an empty
state per identity) is calm, honest and distinctive. The stray hr-chip dot (问题 3) is
the only thing breaking the polish on these screens.

**提升 3 (动效) — restraint is correct here.** Only two settled animations
(`reveal-rise`, `ulara-empty-wiggle`), both silenced under `prefers-reduced-motion`
(measured 0 running). Exam/assignment screens stay silent per the identity — keep this
as the family rule when A adds screens.

## 4. Verified-clean items (measured)

- **Overflow:** clean at 320/390/768/1440, light and dark (the 200 % zoom failure is
  问题 2).
- **Keyboard/focus:** skip-link first; 22 stops at 1440 (sidebar nav included) and 390
  (topbar, accordion summaries, bottom nav) — every stop has a visible ring; zero
  targets <24 px; bottom-nav items 78×69.
- **Onboarding modal:** `role="dialog"`, `aria-modal="true"`, labelled
  (`onboarding-flow-title`), focus moved inside on open, «تخطّي» escape hatch, does not
  return after completion — mechanics pass.
- **Reduced motion / forced colours:** pass (sanity).
- **Dark parity:** full (`teacher-1440-dark-settled.jpg`).
- **Contrast:** measured pairs 6.1–16.2:1 both themes.
- **Forms:** `/auth` email/password carry `<label for>`, `autocomplete="username"` /
  `current-password`, a show-password toggle — pass.

## 5. Deviations vs ULARA identity

See `BASELINE-home.md` §5 table — rows D2 (green «مكتمل» pill), D3 («FAC»/«PENDING»)
originate in this family. Everything else on these screens matches the boundary: warm
paper + indigo ink measured exactly (`#FBF6EC` / `#1E1A3C`), amber as the active-state
signal only, duotone Lucide icons, 22 px-ish radii, pill buttons, Arabic-first RTL,
academic calm voice, no game vocabulary on the grading surfaces.

## 保留

- The **quiet empty states with the drop mascot** («لا انتظار — كل التسليمات مُقيَّمة»)
  — do not replace them with charts or encouragement copy.
- The **honest «—» KPI** («متوسط الواجب / لا تقييمات») instead of fake zeros.

## Score

**7 / 10.** The direction is settled and the surface order is category-clean, but one
issue actively sends users wrong (问题 1: the dashboard's «1 بحاجة تقييم» leads to a
page that says nothing is pending) — that is exactly the 7-anchor's "one issue that
makes a user go astray". Docked alongside: the zoom reflow and the meaning-free chip.

**To reach 8:** reconcile 问题 1 and clear 问题 2–3. Beyond 8: fold the sidebar density
work (提升 1) in and keep the empty-state voice consistent across the remaining teacher
screens.
