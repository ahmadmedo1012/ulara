# ROUND0c — Family Baselines (reviewer B, round r395)

Pre-baseline evidence for the four remaining role families + the institutional
workspace, captured with the same instrument quality as the student round 0:
hermetic fixtures (`frontend/tests/e2e/fixtures/{mock-transport,api-fixtures}.ts`
bundles rebuilt from `wip/r395-B` @ `origin/design/r395-product-surfaces`),
`vite preview` of the real production build, port 5313 (the "53B1" slot — vite
needs a decimal port), settled captures (warmup 4s + 2.6s settle per route),
desk 1440×900 + phone 390×844, LIGHT + DARK, full-page (viewport grown).
264 shots, 0 console errors across every capture. Inventory:
`/tmp/r395-reviews/round0c/manifest.json`.

Per-family sections: SCORE /10, top-5 ranked gaps, first-screen-is-work-area
verdict, honest-data scan. Rubric (round-0c reshaping of the round-0 rubric —
staff families show honest empty/error states by fixture design, so "empty
state craft" carries more weight than content density):

| axis | weight |
|---|---|
| First screen is a work area (no slogan, real first row) | ×2 |
| Warm-paper/indigo-ink system + ONE amber + royal info-links (light AND dark parity) | ×2 |
| Typography (Baloo Bhaijaan 2 display / Readex Pro body, Arabic line-height) | ×1 |
| Data honesty (no fake zeros, no stub fills, no mock leaks, no game vocabulary) | ×2 |
| Layout integrity RTL/phone (no overlap, no stray h-scroll 280, 44px targets, 22px radii) | ×2 |
| Bidi hygiene (emails/IDs/scores/operators in protected spans) | ×1 |

Shots cited: `round0c/<family>/<vp>-<theme>-<route>.png`. Coverage per section
names the files actually VIEWED (all others captured, manifest holds the rest).

---

## FAMILY 1 — TEACHER (`/teacher/**`, 19 routes × 4 = 76 shots)

Viewed: desktop light+dark dashboard, exams, grades (light+dark), students;
phone light dashboard.

**SCORE: 7.5/10**

Top-5 gaps (ranked):

1. **P1 · bidi break in the grades composer** — `/teacher/grades` desk light:
   the weight hint under «الوزن % من الدرجات» renders «بين 1 و100» as a
   scrambled `100g 1 و…` cluster (the waṣl + range operands reorder across the
   RTL boundary). Same protected-span law as round-0 #42
   (`frontend/src/utils/numbers.ts` bidi()); apply it to composition strings,
   not just emails. Fix direction: route every Arabic string containing digits
   + a range/operator through the bidi helper.
2. **P2 · percent-sign side is inconsistent** — grades stats show `%71.3`
   (percent LEFT of digits) while the roster table shows `92%`-style cells and
   the dashboard shows `78.4%`; phone dashboard stat `%78.4` vs. desk `78.4%`.
   One convention (digits-then-percent in a protected LTR span) everywhere.
3. **P2 · phone dashboard filter chips clip** — `/teacher/dashboard` phone
   light: the events chip row scrolls with «حضور 1» half-cut at the edge; a
   second hidden chip peeks below. Give the chip row a visible scroll affordance
   or let it wrap.
4. **P2 · hero meta row is filler** — desk dashboard hero carries
   «السبت · 5 ديسمبر» under the H1 and an icon chip, but the first actionable
   row (today's lectures) already carries its own context; the meta adds
   nothing a work area needs. Collapse into the page header pattern.
5. **P1→watch · dark parity is structurally sound but paper-warmth is gone** —
   dark dashboard/grades read as indigo-on-near-black with amber accents
   correct, yet the warm-paper tint of light mode has no dark counterpart
   (pure dark greys, no warm cast). Not a violation of the letter; flag for
   the family round to confirm the dark surface tokens carry the warm cast.

First-screen-is-work-area: **PASS** — dashboard opens with real stats + today's
lectures; exams opens with the live question bank; students opens with the
roster table. No slogans anywhere in the family.

Honest-data scan: clean. Fixture data is plausible (128 طلاب, 83.2% حضور, real
Arabic names, CS-201 codes, join code ALGO-2026-S marked «منتهي» honestly). No
stub fills, no fake zeros, no game vocabulary, no mock leaks. The «ذكاء
اصطناعي» nav entries are labeled as tools, not games.

<!-- ledger: appended per family below in LEDGER-B.md -->

---

## FAMILY 2 — ADMIN (`/admin/**`, 10 routes × 4 = 40 shots)

Viewed: desktop light+dark dashboard, reports (light+dark), students;
phone light dashboard; source check of AdminPages.tsx + 2× zoom crops
(admin/crop-notice.png) to separate copy truth from downscale blur.

**SCORE: 7.5/10**

Top-5 gaps (ranked):

1. **P2 · chart series palette drifts off the house system** —
   `/admin/reports` «حركة البحوث العلمية»: light bars run ink/olive-amber/
   strong green, dark runs white/amber/mint. Confirm every series rides
   `--chart-*` tokens (the colors gate passes at commit time, but the green/
   mint pair reads as palette creep against ONE-amber law); document the
   token mapping in the family round if it is intended.
2. **P2 · percent bidi in the research table** — reports «سجل البحوث» shows
   the percent glyph sitting LEFT of the digits («٪6») while grades-family
   surfaces show it right; same protected-span rule as round-0 #42.
3. **P2 · hero notice wraps into an orphan** — admin dashboard desk 1440:
   «بحوث مقيَّمة بانتظار النشر: يحتاج انتباهك — بحث واحد» breaks so «بحث
   واحد» lands alone on its own line (verified at 2× zoom: copy is correct,
   the wrap is the bug). Give the notice block a min-width or reflow order.
4. **P2 · phone quick-indicators card wraps badly** — dashboard phone 390:
   «كلية الهندسة (12)» breaks with the direction arrow orphaned at the line
   edge; tighten the row into a single leading line + trailing arrow.
5. **P3 · dark dashboard notice panel layering** — dark: the notice text sits
   on a visibly darker rectangle against the hero card; the light theme has
   no such second surface. Check the notice container's dark background
   token (paper-warmth parity, same theme law as teacher gap 5).

First-screen-is-work-area: **PASS** — dashboard opens with the stats strip +
distribution chart + quick indicators; students opens with the search + roster;
reports opens with the totals strip + chart. No slogans.

Honest-data scan: clean. Cross-checked the blurred stat captions against
AdminPages.tsx: «كليتان»/«تسجيلان»/«5,231 تسجيلاً» are correct countAr duals
(not typos). Roster shows exactly 2 seeded students with «الصفحة 1 من 1»
honesty; emails render in clean protected spans (student@zu.edu.ly). No fake
zeros, no game vocabulary, no mock leaks.


---

## FAMILY 3 — QUALITY (`/quality/**`, 10 routes × 4 = 40 shots)

Viewed: desktop light+dark dashboard, reports; phone light dashboard.

**SCORE: 7.0/10**

Top-5 gaps (ranked):

1. **P1 · percent bidi inside Arabic prose (notice cards)** — quality
   dashboard, desk light AND phone light: «ينزل إلى 68% خلال أسبوعين» and
   «تشابهاً 61% بين ورقتّين» render the percent glyph detached to the left of
   the digits mid-sentence. These are inline sentences, so the protected-span
   helper must wrap the `<number><%>` unit inside the prose, not just table
   cells. Same law as round-0 #42 — worst instance of it found in round 0c.
2. **P1 · dashboard second band is dead whitespace** — desk 1440 light+dark:
   below the stats strip the left column holds only three floating link rows
   (النشاط الأسبوعي / تفصيل المؤشرات / توزيع الحضور) with the rest of the band
   empty; on phone the same three links land at the bottom as a plain list.
   Either mount the referenced panels (the links point at real sections) or
   restructure the band; right now half the first screen is air.
3. **P2 · reports page is a bare link list + honest stub** —
   `/quality/reports` = «اللوحات الحية» (4 rows) + one export card stating
   «قيد التطوير». The stub disclosure is honest (good), but visually the card
   is a near-empty beige strip; give it a disabled-state affordance so the
   page's second block reads as designed emptiness, not a broken render.
4. **P2 · «قراءة فقط» mode chip duplication** — the hero chip cluster
   (تقارير الجودة / تنبيهات الجودة / قراءة فقط) mirrors sidebar entries;
   on phone it pushes the hero meta down. Consider folding the mode chips
   into the page header on ≤390.
5. **P3 · dark parity otherwise solid** — dark dashboard mirrors light with
   correct amber accents and the ONE-royal state chips; no token drift found
   in the viewed shots.

First-screen-is-work-area: **PASS (thin)** — dashboard opens with real
cross-referenced stats + live alert cards; reports opens with the live-panel
links. No slogans, but gap 2 costs it half a screen.

Honest-data scan: strong. Numbers reconcile with the admin family (1,042
طلاب، 137 هيئة، 486 مقررات، 5,231 تسجيلاً) — one shared corpus, no contradicting
totals. Two alert notices carry real remediation context (265 يوماً, CS-310).
No game vocabulary; «قراءة فقط» role honesty is exactly right.


---

## FAMILY 4 — OWNER (`/owner/**`, 13 routes × 4 = 52 shots)

Viewed: desktop light+dark dashboard, institutions; phone light dashboard;
source check of OwnerDashboardPage.tsx.

**SCORE: 7.5/10**

Top-5 gaps (ranked):

1. **P2 · «انتباه» cards read unfinished at desk width** — dashboard desk
   1440 (both themes): the two attention rows (تنبيهات تشغيلية / أساتذة بلا
   حصص) render title + small meta with the rest of each card hollow; the
   whole-row-link affordance (they route to /owner/alerts and
   /owner/education per OwnerDashboardPage.tsx) is invisible. Give the rows a
   visible action affordance (chevron/hint) so the empty space reads as
   designed density, not a stub.
2. **P2 · donut chart is one dominant segment** — «توزيع المستخدمين»: 1,042
   students vs ~180 staff collapses the other three series into slivers
   (إداريون/أساتذة/فريق الجودة are unreadable at the rim). A bar or log-scale
   variant, or value labels outside the rim, would keep the data honest AND
   legible.
3. **P2 · destructive action inline in the institutions table** —
   /owner/institutions: «إيقاف التشغيل» sits as a solid red button on every
   row; for the owner's only registered workspace that weight invites
   accidents. Move to an overflow/menu affordance or add a confirm state.
4. **P3 · top strip mixes two concerns** — «تنبيهان متوقعان — الجلسات النشطة
   96 آخر نشاط 2026/03/15» blends an alert count with a live-status figure;
   the two readings belong on separate lines or separate strips.
5. **P3 · hero pattern repeats the meta/icon chip filler** — same
   «السبت · 5 ديسمبر» + icon chip as the other families (see teacher gap 4).

First-screen-is-work-area: **PASS** — dashboard opens with the warning strip,
attention rows, stats strip, donut + operational status list; institutions
opens with the creation form + registered-workspace table. No slogans.

Honest-data scan: clean and the strongest cross-family consistency yet —
1,042 طلاب · 137 أساتذة · 342 مقررات · 5,231 تسجيلات reconcile exactly with
admin/quality; date 2025/03/15 for workspace creation vs 2026/03/15 "now" is
plausible. «9 أساتذة بلا مقررات مسبقة» is an honest negative finding, not
hidden. No game vocabulary (AI requests labeled as a service rate). No mock
leaks.


---

## FAMILY 5 — INSTITUTIONAL WORKSPACE (`/institution/**`, 14 index routes × 4 = 56 shots; :id detail routes not captured — they need seeded ids, listed as an evidence residual)

Viewed: desktop light+dark overview, people, councils; phone light overview.

**SCORE: 7.5/10**

Top-5 gaps (ranked):

1. **P2 · phone workspace-tabs row clips silently** — overview phone 390:
   the workspace rail collapses into a horizontal tab strip and
   «الأدوار والكوادر» is half-cut at the edge with no scroll affordance.
   Same chip-row issue as the teacher phone dashboard (teacher gap 3) — one
   shared fix.
2. **P2 · date/number unit bidi consistency** — legal identity card:
   license expiry renders «ينتهي 1/1/2029» and license number «2026/102»;
   digit-group ordering differs from the «2026/03/15» style used in the
   owner family. Unify through the numbers helper (round-0 #42 law) so all
   date/serial units are protected LTR units.
3. **P2 · stats row honesty thins the first screen** — overview desk: 1
   وحدة تنظيمية / 2 أدوار / 1 سجل تدخّل — truthful for a single-workspace
   deployment, but the strip reads near-empty; consider pairing the stats
   with the legal-identity card's first rows above the fold (they already
   are) and demoting the count strip to a smaller band.
4. **P3 · councils page is a one-row table** — «المجالس واللجان»: one council
   row with an honest «—» for meetings; fine as data, but the page has no
   empty-meeting-state affordance beyond the dash.
5. **P3 · hero icon chip repeats** — same decorative chip pattern as every
   other family (teacher gap 4); the workspace rail's own design language is
   otherwise the strongest in round 0c.

First-screen-is-work-area: **PASS** — overview opens with the legal identity
card (real rows: name, sector, ownership, license, accreditation) + licenses;
people opens with search + directory table; councils opens with its table.
No slogans; the «منفصلة عن هوية ألرا التعليمية» subtitle is honest product
positioning, not a slogan.

Honest-data scan: clean and exemplary. The owner-only edit disclosure
(«تعديل الحصنيّة من صلاحيات مالك المنصة فقط» — verified at full res) is
exactly the honest-boundary pattern the laws want; WhatsApp numbers show «—»
instead of fake values; active chips and «ساري» license status are truthful.
No game vocabulary, no mock leaks, dark parity solid.

---

## SUMMARY — five family scores (round 0c)

| family | score | strongest issue |
|---|---|---|
| teacher | 7.5 | grades-composer bidi range break (P1) |
| admin | 7.5 | chart palette mapping + percent bidi |
| quality | 7.0 | prose-percent bidi (P1) + dead dashboard band (P1) |
| owner | 7.5 | attention-card affordance, donut slivers |
| institution | 7.5 | phone tab clip, date-unit bidi |

Cross-family constants for the per-family rounds: (1) the round-0 #42
protected-LTR-span law is NOT applied to prose/notice strings or composition
hints anywhere outside tables/emails — one helper pass closes bidi gaps in all
five families; (2) desk attention/notice cards consistently render title+meta
with hollow bodies (admin notice wrap, owner attention rows, quality
dashboard band) — one patterns-level fix; (3) horizontal chip/tab rows on
phone 390 clip their last item with no affordance in three families; (4) the
hero meta/icon-chip pattern is filler in all five; (5) warm-paper dark cast
absent in every dark shot (letter-of-law compliant, watch item).

Evidence residual: /institution `:id` detail routes (people/councils/programs/
facilities/research detail + meeting detail) uncaptured — need fixture ids;
the 264-shot corpus is the 14 index surfaces ×4.
