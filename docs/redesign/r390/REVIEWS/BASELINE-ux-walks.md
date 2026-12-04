# BASELINE UX walks — home + teacher dashboard (round 0)

Reviewer: sub-agent B. Method: `.agents/skills/oil-ui/references/ux-reviewer.md`
«轻量 UX 走查» — driven through the real running UI (headless Chromium, real clicks,
real keyboard) with no prescribed user case or expected path. Product understanding was
formed from the pages themselves; DOM inspection was used **after** each walk only to
name suspected causes. No scores here (the walks don't score).

Evidence: `docs/redesign/r390/EVIDENCE/B-round0/` + full walk crops under
`/tmp/r390-B-evidence/ux-walk/` (walk-*, td-*, home-*).

---

## Walk 1 — Home `/`: a visitor trying to sign up

**Product understanding (from the page, before acting).** An Arabic university
platform («جامعةٌ تعمل في نظام واحد»): courses, assignments, exams, attendance,
grades and mastery-points live in one system. Primary audience: students (and faculty)
arriving from a link. The page's own most prominent action is «أنشئ حسابك الجامعي» — so
the visitor's job is: decide this is my university system → create an account.

**Chosen task:** reach account creation from the landing page. Status:
**completed** (reached the role-picker step of `/auth/register`, the first decision the
flow requires; I did not submit step 2 — creating real records is outside a review).

**Actual path (each step: saw → why → happened).**

1. `/` hero → the dark pill «أنشئ حسابك الجامعي ←» is the only filled CTA; clicked it.
   → landed on `/auth/register` step 1 «من أنت؟» with a 2-step stepper («١ نوع الحساب»
   active, «٢ البيانات» pending). Correct, no detour.
2. The role picker shows two cards ([01] طالب / [02] عضو هيئة تدريس) with one-line
   descriptors, and an honest note that leadership/registrar/quality roles are granted
   by appointment — the right call for a self-serve sign-up.
3. Back on `/`, tested the page's demo affordances (a visitor would): the task rows in
   the scroll demo toggle on click (aria-pressed flips both ways at rest), «أضف نقطة»
   advances the mastery matrix, and «شاهد الجولة · 0:30» opens a story panel
   («تنجز المهام الدراسية» + «أكمل القصة» / «إغلاق»). All functional.

**Friction points (3 max).**

1. **Click swallowed during scroll choreography — 待复现.** Facts: at 1440, after
   `wheel(0, 2400)`, clicking the unchecked demo row «مراجعة ملفّ المشروع» left
   `aria-pressed="false"` and counters unchanged (crop `home-demo-after-click.png`);
   the same click at a fixed scroll position toggles reliably (verified twice,
   true↔false). Suspected cause: the demo's scroll-driven state re-sync overwrites a
   click that lands while the panel is mid-transition. Suggested result: a manual
   toggle always wins until the user scrolls the panel out and back. Low severity —
   it did not block the sign-up task.
2. **First-readable moment is late.** Facts: preloader splash at ~0.2 s
   (`home-preloader-200ms.jpg`), content ~40 % legible at ~1.2 s
   (`home-entrance-1200ms-washed.jpg`), full strength ~2–4 s. On a cold load a visitor
   reads the headline noticeably later than the 3-second promise of the hero. Suspected
   cause: the preloader scrim's fade overlaps the entrance fade. Suggested result:
   settled text by ≈1.2 s.
3. **Bidi ratio reading in the hero mockup.** Facts: the floating chip's DOM is
   `<b>12 / 30</b>` (`dir:rtl`) and renders visually as «30 / 12»
   (`home-1440-light-settled.jpg`). A number-first reader parses "30 of 12". Suspected
   cause: no `<bdi>` isolation on slash ratios (the wallet chip does isolate with
   `dir:ltr` — the two conventions coexist). Suggested result: one convention.

**Not verified:** real account creation (step 2 submit), email delivery, sound/haptics,
真机 mobile touch feel, and normal-speed motion feel beyond frame probes.

---

## Walk 2 — Teacher dashboard: a teacher grading what's waiting

**Product understanding (from the pages).** After logging in as a teacher, the
dashboard «لوحة الأستاذ» shows my classes, attendance, and what is waiting for me;
the sidebar promises the full teaching workspace (assignments, grades, question bank,
exams, live sessions…). The obvious teacher job here: clear the grading queue.

**Chosen task:** grade the one item the dashboard says needs grading («1 بحاجة
تقييم»). Status: **not completed** — the product sent me to an empty screen.

**Actual path.**

1. `/teacher/dashboard` (post-onboarding) → KPI strip: «31 طلاب · 84 % الحضور · —
   متوسط الواجب · **1 بحاجة تقييم**», and directly below, the queue card «طابور
   التصحيح — لا انتظار — كل التسليمات مُقيَّمة». Two adjacent widgets told me opposite
   stories. I chose to believe the actionable number (1).
2. The KPI is a link (`a.sg-kpi`). Clicked it → `/teacher/assignments`, which reports
   «0 تسليمات بانتظار درجتك · 0 إجمالي التسليمات المستلمة» and «لا تسليمات بانتظار
   التصحيح» (`teacher-assignments-empty-vs-kpi.jpg`). Nothing to grade. **Stuck** —
   the goal (grade the pending item) is unachievable and the «1» is unaccounted for.
3. Recovery attempt via the sidebar «الواجبات والاختبارات» → same page; the table
   below lists one published assignment («مشروع: UML للتصميم», due 2026/12/11, 0/27
   submissions, 0 %). No submission exists to grade anywhere in the family.

**Friction points (3 max).**

1. **走错 — contradictory states on one screen and across the jump.** Facts: dashboard
   KPI «1 بحاجة تقييم» (link → `/teacher/assignments`) vs queue card «لا انتظار — كل
   التسليمات مُقيَّمة» vs target page «لا تسليمات بانتظار التصحيح / 0 تسليمات
   بانتظار درجتك» (crops `teacher-1440-light-settled.jpg`,
   `teacher-assignments-empty-vs-kpi.jpg`). Suspected cause: the KPI counts assignments
   needing attention (setup/due), the queue counts submissions; grading vocabulary is
   used for both. Suggested result: following the number always lands on a list
   containing that number; labels name their object.
2. **犹豫 — meaning-free counter chip.** Facts: `span.hr-chip` shows «1 •» (dot
   colour-coded `data-tone=signal`, meaning «عنصر يحتاج متابعة» only in `sr-only`);
   on `/teacher/assignments` the same chip shows a bare «•». I could not tell what the 1
   refers to without inspecting. Suspected cause: a compact counter component designed
   for a labelled row, dropped into a bare page-actions slot. Suggested result: visible
   label or icon+text.
3. **走错-lite — bilingual leftovers interrupt trust.** Facts: the mobile dashboard's
   summary card exposes «PENDING» (`span.sg-label`) and the sidebar footer shows «FAC»
   (`span.sidebar-role-code`) in an otherwise fully Arabic UI; the assignments table
   dates as «2026/12/11» while the dashboard dates as «4 ديسمبر». Suspected cause:
   enum/date values rendered raw. Suggested result: Arabic vocabulary + one date format.

**Not verified:** actually submitting a grade (impossible — no submissions exist; this
is itself the walk result), messaging/notifications flows, the mobile drawer beyond the
tab walk, and screen-reader announcement order (names/roles probed instead).

---

## Cross-walk note

Both walks completed their entry paths without dead ends except the teacher goal above.
Keyboard/skip-link/theme-switcher behaviour was walked separately in the measurement
probe (see the two BASELINE reviews §4) and did not add friction.
