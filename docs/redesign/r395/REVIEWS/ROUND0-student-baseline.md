# ROUND 0 — Student family baseline review (sub-agent B, r395)

Reviewer: sub-agent B (independent reviewer + UX walker), re-spawned run — captures from
`/tmp/r395-reviews/round0/student/` (109 PNGs: 27 routes × desktop 1440×900 × light/dark,
24 routes × phone 390×844 × light/dark). Rubric: `oil-ui/references/reviewer-manual.md`
(verify-against-identity, evidence-only) + `better-interface` (ranked report) +
`DESIGN.md` (r369 identity + r374 voice + r376 measure + r393 craft laws).

Laws judged against: warm paper ground, indigo ink #1E1A3C, ONE amber signal #F29A1F,
royal only info/links, Baloo Bhaijaan 2 + Readex Pro, 22px radii, academic calm,
mascot only empty/error, AA both themes, 44px targets, no horizontal scroll at 280,
honest data.

## 1. SCORE — current student family: **7 / 10**

Anchoring: direction is real and recognisably Ulara (warm paper, indigo ink, amber held
back to the one mastery-points chip, 22px cards, calm academic voice — no game vocabulary
observed anywhere in the 27 routes). Main flows render with no overlap/clipping of primary
content and dark parity is genuinely maintained. It is held at 7, not 8, by: (a) a repeated
**progress-fill rendering weakness** that makes 62–100% progress read as near-empty (honesty
+ hierarchy), (b) **unlabeled/ambiguous stat copy** on the courses page, (c) small clipped
micro-text artifacts at the phone edges, (d) composition that reads as competent admin
template rather than the strongest version of this product.
距离 8: fill/contrast + copy fixes plus one clearly-owned composition moment per screen
(currently every screen is heading → stats → card stack in the same rhythm).

## 2. Ranked gap list (worst first)

| # | Route · viewport · theme | What I see | Rubric lens | Fix direction | P |
|---|---|---|---|---|---|
| 1 | `/student/courses` · desktop + (assume phone, verify) · light + dark | Course rows show progress % labels 62% and 100% but the track renders as a hairline with only a small tick visible near the start; a 100% row looks empty | honest data + states | Render the fill as an actual filled span of the track (token ink, ≥3:1 vs ground) so 100% reads full at a glance | **P1** |
| 2 | `/student/dashboard` · phone 390 · light + dark | Thin strips of clipped micro-text at the very top edge (above the topbar) and bottom edge of the viewport — glyph fragments unreadable | clipping | Identify the element (likely a clipped toast/marquee) and seat it fully inside the viewport or remove it | **P1** |
| 3 | `/student/courses` · desktop light/dark | Fourth stat label reads «باجتاجه الى امتحام» — ambiguous/broken phrasing (expected «الإجازة إلى الامتحان»-family copy); a stat label the user cannot parse defeats the stat | Arabic typography / writing | Verify the copy seat in code; rewrite as a known academic unit phrase | **P1** |
| 4 | `/student/dashboard` · desktop light/dark | Semester week rail: «أسبوع 16/16» marker present but the 16/16 track fill is barely distinguishable from the empty track; also the lone `45%` tick label sits at the far edge with no partner labels — unclear what it measures | rhythm + honest data | Fill the 16/16 track and either label the mid-semester position or drop the orphan % | **P2** |
| 5 | `/student/dashboard` · phone · light/dark | Metrics grid: 4 stats flow in 2-col rhythm, then 58% lands alone, bottom-right, misaligned with the grid above — ragged ending | alignment / rhythm | Keep the grid consistent to the bottom (2-col or a full-width last row) | **P2** |
| 6 | `/student/dashboard` · phone · light/dark | Timetable row: empty day columns (2,3,4) occupy most of the width while today's column content (CS-201/CS-310) is squeezed into narrow cells wrapping «CS-310 11:00–12:30» onto 2–3 lines | density / large+small screens | On narrow screens collapse empty day columns; give today's column the width | **P2** |

| 7 | `/student/calendar` · desktop + (verify phone) · light + dark | Event-type legend promises 4 colored dots (حصص/واجيات/اختبارات/بث مباشر — white, amber, red, purple) but every event dot in the month grid renders the SAME ink color; the legend's color code is not carried by the grid | component sameness + honest data | Give each event type its legend color in the grid dots (or drop the legend) | **P1** |
| 8 | `/student/schedule` · desktop · light/dark | Weekday strip (29–5) renders as if a weekly timetable grid follows, but the body is a flat list of today's sessions only — structure promises a grid, delivers a list | hierarchy / honest structure | Either render the week grid or retitle the strip as "this week's dates" context | **P2** |
| 9 | `/student/calendar` · desktop · light/dark | The same weekday row (الأحد…السبت 29–5) appears twice stacked — once as a page-level strip above the card and again as the grid header inside the card | rhythm | One week header only | **P2** |
| 10 | `/student/calendar` · desktop · light/dark | Stat copy «مواعد في الشهر الموعود» + sub-caption «9 أيام يا موعد» — garbled/filler phrasing (يا as filler is not academic voice); also legend label reads «بت مباشر» (expected «بث مباشر») | Arabic typography / writing + voice | Verify copy seats; rewrite as known unit phrases | **P2** |
| 11 | `/student/calendar` · desktop · light/dark | Month nav «<» «>» both sit at the far page-left while the month title is far right — controls detached from their object | alignment | Seat the arrows adjacent to the month title (RTL: prev at title's right) | **P2** |
| 12 | `/student/courses` · phone · light/dark | Same progress-fill weakness as #1 confirmed on phone (62% and 100% rows read near-empty) — extends gap #1 to all viewports | honest data | (fix with #1) | **P1** |
| 13 | `/student/courses` · phone · light/dark | Filter chips wrap onto two ragged lines with the last chip left-ends alone; course title wraps mid-block with the book glyph floating between the two lines | rhythm / component sameness | Let the chip row scroll horizontally or grid-wrap evenly; keep the row glyph aligned to the title block | **P2** |

| 14 | `/student/catalog` · desktop · light + dark (errors:2 per manifest) | The whole course catalog is a mock empty-state and the empty-state copy leaks a raw dev constant «(MOCK_NOT_IMPLEMENTED)» in English under the Arabic text; the sub-copy is an ERROR message («تعتذر عن إتمام الطلب…») used for a non-error empty state | honest data + voice + states | Replace the leaked constant with an Arabic «نموذج توضيحي» label per r374; give the empty state empty-state copy, not error copy; fix the 2 console errors | **P1** |
| 15 | `/student/results` · desktop · light + dark | Final-grades row 2 reads «اختبار قصير — التعقيد الزمني — 100 / 100 (84%)» — 100/100 ≠ 84%: the shown fraction and its percentage contradict each other | honest data | Make the displayed fraction and % the same measure (or label the weighting) | **P1** |
| 16 | `/student/results` · desktop · light + dark | Middle hero stat «المتوسط 81.2%» renders visibly dimmer/greyed than the amber 74% and green 88% beside it — one of the three headline numbers looks disabled | hierarchy / states | Give the average the same ink weight as its siblings (muting a headline number is not a state this screen declares) | **P2** |
| 17 | `/student/results` · desktop · light/dark | «درجات حسب المقرر» bars are green (88%) and amber (74%) with no legend — the color code is asserted but unexplained; amber is also the ONE signal color and here decorates a whole data bar | component sameness + signal law | Add a one-line legend or use chart-token colors distinct from the signal amber | **P2** |
| 18 | `/student/results` · desktop · light/dark | Assignment badge copy «متفرّد» is not a readable academic verdict (verify: maybe truncated «متفرّد»?) | writing | Verify the seat in code and use a known verdict word | **P2** |
| 19 | `/student/results` · desktop · light + dark | Hero summary card: each stat cell has a large dead-gap between the number and its bottom-seated label — the cell interior rhythm is loose compared to the tight dashboard stats | rhythm | Tighten the number→label gap inside the cells | **P2** |

**KEEP (do not polish away):** `تفصيل النتائج` fills its progress bars anchored to the RIGHT with the empty remainder at the left — a correct RTL mirror that the courses-page bars (#1/#12) should be brought up to; the results page's calm two-line advisory card («لا شيء بانتظار تقييم…») is the right voice register.

| 20 | `/student/online-exams` · desktop · light + dark | The «لا توجد اختبارات متاحة» empty state carries a grey diagonal-hatch placeholder rectangle instead of the mascot — reads as an unfinished asset slot; the empty state is exactly where the mascot belongs | states + mascot law | Swap the hatch box for the mascot (or a designed empty glyph) | **P2** |
| 21 | `/student/online-exams` · desktop · light + dark | Sidebar bottom label «ملف الشخصي» renders as scrambled glyph fragments (mid-animation capture? ends-state unverified) — compare clean render on dashboard | Arabic typography | Verify the sidebar label's animation ends-state; stagger must end legible | **P2** |
| 22 | `/student/online-exams` · desktop · light/dark | Micro-meta lines mix bidi operators awkwardly: «درجة النجاح ≥ 60%» renders with the ≥ and % visually broken across the RTL run (reads «≥ % 60») | Arabic typography (bidi) | Wrap LTR runs (≥ 60%) in a protected span | **P2** |
| 23 | `/student/library` · desktop · light/dark | Stats label «متأخرة الإرجاع» is awkward phrasing (expected «إرجاعات متأخرة»-family); overdue red underline above «استحق منذ 257 يومًا» is another near-invisible 2px hairline status | writing + honest data | Fix phrase; thicken status indicators to readable weight | **P2** |
| 24 | `/student/library` · desktop · light/dark | In الكتاب rows the row-expander chevron collides with / overlaps the «استعارة» pill edge | overlap/clipping | Separate the chevron from the pill (margin or move outside) | **P2** |
| 25 | `/student/library` · desktop · light/dark | Category glyph chips introduce a stray bright blue accent (fork icon on شبكات الحاسوب) alongside royal/purple chips — a third accent the system doesn't declare | component sameness | Re-key the glyph chip palette to the token seats (indigo/royal/amber only) | **P2** |

**Cross-route composition note (lens: design感):** every student page opens with the identical header recipe (eyebrow «طالب الجامعة» → H1 → subtitle → divider → buttons) and every body is heading→stats→card-stack in the same rhythm. Consistent, but by batch 4 it reads as one template repeated 20 times — no route owns a distinct composition moment. This is the main thing holding the family below 8/10.

| 26 | `/student/online-exams` · phone · light/dark | Hatch placeholder empty state confirmed on phone; meta line bidi issue «درجة النجاح ≥ 60%» also present on phone | (see #20/#22) | (same fixes) | **P2** |
| 27 | `/student/calendar` · phone · light/dark | Legend (4 colored dots) wraps to two ragged rows on phone while grid dots stay single-ink — legend/grid mismatch (#7) + wrap confirmed at 390px; «بت مباشر» truncation confirmed | honest data + clipping | Fix with #7; give legend labels full room | **P1** |
| 28 | `/student/calendar` · phone · light/dark | Duplicated week header (#9) and detached nav arrows (#11) confirmed at 390px | (see #9/#11) | (same fixes) | **P2** |
| 29 | `/student/results` · phone · light/dark | «100/100 (84%)» contradiction (#15) and the dimmed «المتوسط» (#16) confirmed at 390px; assignment title wraps with a dangling dash «— الأشجار الثنائية —» | honest data + writing | Fix with #15/#16; avoid line-break before/after dashes in titles | **P2** |

Note: phone captures are full-scroll heights (e.g. results 390×2119) — sufficient for the UX walk below.

(reserved — later batches append here)

## 3. UX walk (dashboard → courses → …) — from static captures

Evidence boundary: the capture set has **no course-detail or lecture-player route**, so the
walk stops at what exists: dashboard → courses → catalog → results/online-exams.

- **Dashboard**: entry state is strong — greeting, week position, today's classes, current
  assignment with a primary «متابعة» action visible without scroll (desktop). Friction:
  the primary «متابعة» continues «مقدمة في الخوارزميات» but the same card's chart + slide
  counter push the button to mid-card; on phone the button is far from the lecture title
  (title top, button bottom of card) — related elements separated.
- **Courses**: clear filter chips (الكل/قيد التقدم/مكتملة) and a single CTA per row («تابع»).
  Friction: the two courses are also reachable only via this page; the row itself is not
  visibly a link target beyond the small «تابع» pill (44px target ok, but hit-area
  ambiguity). Stat row friction: see gap #3 — unreadable label.
- **Course detail / lecture player**: NOT CAPTURED — cannot verify the core learning loop.
  Flagged as the walk's biggest hole (P1 evidence gap for the round owner to capture).
- **Assignment → results**: results page reviewed in a later batch (will append).

## 4. Instrument sweep numbers

`/tmp/r395-reviews/round0/*.json` sweep report **not found** and no
`docs/redesign/r376/sweep-report.json` in this worktree — sweep numbers (P0/P1 counts,
CLS, DENSITY_CROWDING) are **NOT AVAILABLE** for this review. Note: the probe manifest
records `errors: 2` on all four `/student/catalog` captures (console errors) — catalog
ships with a console error in both themes; P1 for the round owner to reproduce.

## 5. Evidence index (never commit the PNGs)

- Baseline PNGs: `/tmp/r395-reviews/round0/student/` (108 captures + `manifest.json`)
- Probe: `/tmp/r395-reviews/probe-round0.mjs` · logs: `/tmp/r395-reviews/preview-53B1.log`
- Fixtures: `/tmp/r395-reviews/fixtures-bundle.mjs`, `/tmp/r395-reviews/api-fixtures-bundle.mjs`
- Worktree: `/home/rh2011/wt/r395-B` (branch `wip/r395-B`)
