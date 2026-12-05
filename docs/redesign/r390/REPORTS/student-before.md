# BEFORE — student family (r395 producer lane, better-interface pass 2)

Evidence: `docs/redesign/r390/EVIDENCE/student/before/*` — 14 student-family
routes × desk 1440×900 + phone 390×844, viewport + fullPage, against the
hermetic mock transport (`frontend/tests/e2e/r395-before.e2e.ts`, dev server
53041, STUDENT session, frozen clock 2026-03-15T10:00Z). Shot 2026-03-16.

Scope walked: dashboard, courses, course-detail, lecture-player, results,
schedule, achievements (/achievements), alerts, social, gamification,
profile, messages, matrix, calendar (+ assignments/online-exams probes).

## What the baseline already gets right (do not regress)

- The r304/r390 skeleton is intact on every walked surface: one h1, one
  eyebrow («طلاب الجامعة»), one primary action per screen, paper ground,
  indigo ink, amber used as the single signal (the due-row dot, the «74٪»
  weakest-grade numeral), royal reserved for links/identity chips.
- Dashboard phone is the family's register: week ruler → exam hero band
  (one «متابعة» CTA) → «اليوم» day strip with the amber signal dot. The
  desk day strip however spends its width on four empty day cells
  (dead space at 1440) — cells with no events render as blank frames.
- States are honest: /student/assignments is a real 404 page (the route
  moved to the calendar), results' empty evaluation queue carries the
  mascot + prose («لا شيء بانتظار التقييم الآن»), social composer's
  «نشِر» starts disabled at 0/2000.
- Error surfaces carry the retry affordance and the support exits
  (course-detail with an unknown offering id renders «تعرّذ تحميل هذا
  القسم» + «إعادة المحاولة» + help/support/bug buttons).

## Ranked findings (better-interface BEFORE)

1. ~~**P1 · results chart renders empty at first paint**~~ —
   **CLOSED AS CAPTURE ARTIFACT (r395 root-cause, NOT a product
   bug)**. The hermetic harness freezes the wall clock
   (`page.clock.setFixedTime(FIXED_NOW)`, fixtures/e2e.ts «timers keep
   running; Date is frozen»); chart.js 4.6's animation clock reads the
   frozen `Date.now()`, so the 520ms bar entrance never advances — the
   animator spins rAF forever with every bar frozen at progress 0
   (measured: 63 clears/sec, bar element `{x:752, base:752}` = zero
   width, canvas 97.6% transparent). Proof: an identical probe WITHOUT
   the clock freeze paints both bars (19,621 green + 16,495 amber px —
   `results-liveclock-desk-chart.png`). The chart draws fine in
   production; no recompose fix needed. RESIDUAL (chart.js domain,
   noted to the lead): a frozen/stopped wall clock wedges the chart.js
   animator — capture rigs and hostile embeds hit it, worth an
   upstream guard someday.
2. **P1 · paper kit unwired** — the lead's
   `PrintableCertificate/Transcript/Schedule` + `PrintDocHost` exist but
   no student page mounts them; «طباعة» is absent from results,
   achievements and schedule action hierarchies. This is the family's
   committed r395 delta (HANDOFF row 6).
3. **P2 · results summary band tricolor** — «ملخّص الدرجات» paints its
   three stat numerals green/gray/amber in one dark band. Three hues in
   one band dilute the one-amber-signal register; the band is a summary,
   not a signal row. Recompose: ink numerals, amber reserved for the
   number that asks for action (أخفض درجة), success green only where it
   means «منجَز».
4. **P2 · alerts hierarchy inversion** — on «الإشعارات» the PRIMARY
   (filled, dark) control is «تعلّم الكل مقروءًا» while the unread-filter
   chip is demoted; the page's primary action should be reading/
   navigating notifications, with mark-all-read as a quiet trailing
   action.
5. **P2 · social composer counter order** — «2000 / 0» (max/current in
   RTL display) reads backwards against Arabic expectations; should read
   current-first «0 / 2000».
6. **P3 · matrix badge contrast** — FIXED on this branch already
   (83af4d5a: badge re-keyed to `--neutral-700`, axe color-contrast
   serious at 320px).
7. **P3 · social like-pair accessible-name mismatch** — FIXED on this
   branch already (83af4d5a: count moved beside the button).
8. **P3 · dashboard desk day-strip dead cells** — empty day frames
   consume the full strip width at 1440; consider min-width on event
   cells only (chrome/lane boundary: the strip markup lives in
   DashboardPage — in-lane).

## Vocabulary / law spot-checks (identity block)

- «الإنجازات ونقاط الإتقان» (gamification h1), «نقطة تطوير» units,
  «الشهادات/الترتيب» tabs — academic register holds; no game words.
- Numerals ride the house formatter («74٪», «81.2٪», «1,240 نقطة إنجاز»).
- No reference-site traces; icons via Icon.tsx; token discipline visible
  (no raw hex in the walked sheets).

## Decision (the six lines applied)

The recompose pass keeps the r304 skeleton and spends the budget on:
(a) the paper-kit wire-up (certificate → achievements, transcript →
results, schedule print → schedule), (b) the results band re-register,
(c) the alerts hierarchy swap, (d) the composer counter order, (e) the
results-chart paint verification. Everything else stays.
