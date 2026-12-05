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

## TOP-3 GAPS (final assembly, all 27 routes seen)

1. **Honest-data cluster (P1, systemic).** The progress-fill bug is not one screen: the
   same near-invisible fill renders on `/student/courses` (62%/100%), `/student/dashboard`
   (16/16 week rail) and `/student/profile` (70% completion stub) — a 70–100% value that
   renders as a hairline stub is dishonest data on three surfaces. Beside it: results
   «100/100 (84%)» self-contradiction, catalog's leaked «(MOCK_NOT_IMPLEMENTED)» dev
   constant, and the gamification journey whose completed vs locked nodes are
   indistinguishable.
2. **Voice-law + copy cluster (P1).** Gamification («الإنجازات ونقاط الإتقان») is a
   VOICE-LAW surface and its sub-copy says «260 نقطة للمستوى التالي» — level-speak the law
   bans — while the same 1,240 number is called «نقطة إتقان» in the topbar chip and «نقطة
   الإنجاز» in the hero stat. Profile stacks garbled labels: «روابط مصوطة (حفظ مطبق في
   متصفح فقط)», «بدون منشورة», a truncated password rule, and a garbled records note.
3. **Bidi/LTR-run breaks (P1, one fix covers a family).** «درجة النجاح ≥ 60%» renders as
   «≥ % 60», and every LTR email on profile breaks with stray spaces («student@zu. edu.
   ly», «info@demo. ulara. ly») across all viewports and themes. One protected-LTR-span
   utility + audit closes this whole class.

## 1. SCORE — student family round 0: **6.5 / 10**

Reshaped rubric (per law, /10 each, averaged):

| Dimension | Score | Why |
|---|---|---|
| Identity & tokens (ground/ink/amber/royal/fonts/radii) | 8 | Warm paper + indigo ink are recognisably Ulara; amber discipline stretches on gamification (topbar chip + path fill + current node on one screen) and royal sits on the profile avatar seat |
| Arabic typography & voice | 6 | Garbled/ambiguous labels on 5 routes (courses, calendar, results, profile, gamification); bidi operators and LTR emails break; gamification voice-law slip («المستوى التالي») |
| Honest data | 5.5 | Systemic progress-fill stub (3 surfaces), results fraction/% contradiction, catalog MOCK leak + 2 console errors, journey node states unreadable |
| Hierarchy & composition | 7.5 | Competent, consistent; gamification and the AI workspace own real composition moments (journey map, chat layout) — the template-rhythm concern softens after batch 6 |
| States & interaction | 7 | 44px targets hold; no overlap of primary content; frictions: detached destructive trash icons, carousel clipping mid-glyph on phone AI |
| Dark parity & clipping | 7.5 | Dark parity genuinely maintained on 26/27 surfaces; profile hero banner inverts to a cream card in dark (the lone break); phone-edge micro-text fragments remain |

**Final: 6.5 / 10.** Direction is real and recognisably Ulara; what holds it under 7 is
that the honest-data and copy defects are *systemic* (same bug, same broken-word class,
repeated across routes) rather than one-off polish items. Fix-top-down list in §6.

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

## Batch 6 — gamification · AI assistant · profile (desktop+phone, light+dark)

| # | Route · viewport · theme | What I see | Rubric lens | Fix direction | P |
|---|---|---|---|---|---|
| 30 | `/student/gamification` · desktop · light + dark | **VOICE-LAW slip:** path sub-copy reads «منها 260 نقطة للمستوى التالي» — «المستوى التالي» is game level-speak the law bans (allowed register: «مسار الإتقان», «المرحلة 5»); the trophy glyph in the nav item sits right at the edge of game vocabulary | r374 voice law (gamification = academic calm) | Rewrite as «منها 260 نقطة نحو المرحلة 5»؛ audit every string on the route for level/reward-speak | **P1** |
| 31 | `/student/gamification` · desktop + phone · light + dark | The same 1,240 number is named twice on one screen: topbar chip «1,240 نقطة إتقان» vs hero stat «1,240 نقطة الإنجاز» (phone header chip truncates to bare «1,240 نقطة») | writing / component sameness | One canonical term («نقاط الإتقان») everywhere the number appears | **P1** |
| 32 | `/student/gamification` · desktop + phone · light + dark | Journey nodes 1–3 (completed) and 5–20 (locked/future) render as identical neutral dots — only node 4 is highlighted; the reader cannot tell where they are allowed to go, and a «65%» path whose nodes don't differentiate contradicts the fill | honest data + states | Three distinct node states (completed ✓ indigo fill, current amber ring, locked muted) | **P1** |
| 33 | `/student/gamification` · desktop · light + dark | Path progress fill: amber segment starts detached from the track's right edge with a dead lead-in — it does not read as a right-anchored 65% (compare results-page correct RTL anchoring) | honest data + RTL mirror | Anchor the fill flush right (results-page pattern) | **P2** |
| 34 | `/student/gamification` · desktop + phone · light + dark | Stray Latin numeral «02» floats at the top-left of the «الإنجازات الموثقة» card with no label or context | rhythm / writing | Remove or give it a label («٢ من ٤ مكتملة»-style) | **P2** |
| 35 | `/student/gamification` · phone · light + dark | Stats block: 1,240+4 in a 2-col row, then «6 الإنجازات الموثقة» lands alone full-width left-anchored — same ragged-grid ending as dashboard #5; final journey row leaves one empty cell | alignment / rhythm | Consistent grid to the bottom | **P2** |
| 36 | `/student/ai` · desktop · light + dark | Chat header title renders with a stray leading dash «— المساعد»; profile hero shows the same pattern «— الملف الشخصي» — a recurring stray-dash artifact across routes | Arabic typography | Verify the seat; the dash prefix is not a voice pattern — remove | **P2** |
| 37 | `/student/ai` · desktop · light + dark | Composer mode toggle reads «شرح مفصولا» — broken phrasing (expected «شرح مفصّل»-family) | writing | Verify copy seat; rewrite | **P2** |
| 38 | `/student/ai` · desktop · light + dark | Suggestion cards decorate their % values with the signal amber (35%، 52%) — amber as data decoration again, and the color asserts a state (weak/at-risk?) it never declares | signal law | Use ink for data numbers; if the % IS a status, declare it (legend/label) | **P2** |
| 39 | `/student/ai` · desktop + phone · light + dark | Conversation rows: the destructive trash icon floats at the far edge opposite the title with a large dead gap, with no confirm affordance visible — a destructive action looks like decoration | interaction / placement | Seat the delete adjacent to the row title (or behind an overflow menu) with confirmation | **P2** |
| 40 | `/student/ai` · phone · light + dark | Suggestion-card carousel clips the off-screen card mid-glyph at the viewport edge («التطبيق في ق…» cut in half) — peek-width too small | clipping | Widen the peek or add an edge fade so cut cards don't read as broken | **P2** |
| 41 | `/student/profile` · desktop + phone · light + dark | **Garbled copy cluster:** stat label «بدون منشورة» (unparseable), stat «0/3 روابط مصوطة (حفظ مطبق في متصفح فقط)» (garbled + parenthetical), records note «هذه البيانات مصريا سجلات الجامعة…» (garbled verb), password rule «12 حرفًا على الأقل وحتى 72 حرفًا — تُحتسب كلمات المرور الشائعة» (sentence cut mid-clause) | writing (multiple broken seats) | Verify each seat in code; rewrite as known academic phrases | **P1** |
| 42 | `/student/profile` · all 4 captures | LTR emails break with stray spaces: «student@zu. edu. ly», «info@demo. ulara. ly» — same bidi-break class as #22 (≥ 60%) | Arabic typography (bidi) | One protected-LTR-span utility applied to emails, IDs, scores; fixes a whole family | **P1** |
| 43 | `/student/profile` · desktop + phone · light + dark | «70%» profile-completion fill renders as a tiny stub inside the banner track — third surface with the systemic fill bug (#1/#4); phone dark renders it slightly longer but still ≪70% | honest data | Fix with #1 (one shared fill component) | **P1** |
| 44 | `/student/profile` · phone · light + dark | Verification chip renders «مؤثق ✓» (expected «موثّق») — diacritic/seat verify | writing | Verify copy seat | **P2** |
| 45 | `/student/profile` · desktop + phone · dark only | Hero banner inverts to a CREAM card in dark theme (it is dark indigo in light) — the lone cream block on the dark page; dark parity break of the banner's identity | dark parity | Keep the banner indigo in both themes (swap ink/ground roles inside it) or design a deliberate dark variant | **P2** |
| 46 | `/student/profile` · desktop + phone · light + dark | Avatar seat is a royal-blue square — royal is reserved for info/links | token law | Re-key the avatar to ink/indigo family | **P2** |
| 47 | `/student/profile` · phone · light + dark | Tab row scrolls with the last tab clipped at the edge («الإنجا…») and no affordance hinting more tabs exist | clipping / affordance | Edge fade or scroll hint on the tab strip | **P2** |

**Batch-6 keep notes:** the AI workspace genuinely owns a composition (chat + conversations
+ suggestions is a real workspace, not the template rhythm); gamification's journey-map
2-row snake grid is a strong, ownable moment; profile's academic-info field list is calm
and correctly RTL. Gamification's heading/hero copy itself («الإنجازات ونقاط الإتقان»،
«مسار الإتقان») is exactly the lawful register — only the sub-copy slips (gap #30).

## 6. Fix-top-down (ordered list for the producer)

Ordered by law-weight first, blast-radius second:

1. **One shared progress-fill component** — right-anchored RTL fill, ≥3:1 vs ground,
   real span not a stub. Fixes #1, #12, #4 (16/16 rail), #33, #43 in one seat. Highest
   blast radius for the honest-data law.
2. **Voice-law + canonical-terms pass on gamification** — kill «المستوى التالي» (#30),
   unify «نقاط الإتقان» naming (#31), differentiate journey node states (#32).
3. **Protected-LTR-span utility** for emails/IDs/scores/operators — fixes #22, #42 and
   prevents the whole bidi-break class; sweep all routes with it.
4. **Copy-verification sweep of the garbled seats** — #3 (courses), #10 (calendar),
   #18 (results), #41 + #44 (profile), #37 (AI): verify each in code, rewrite as known
   academic phrases. P1 seats first.
5. **Honest-data one-offs:** results 100/100(84%) (#15), catalog MOCK leak + console
   errors (#14), calendar legend colors (#7/#27).
6. **Dark-parity + token repairs:** profile cream banner inversion (#45), royal avatar
   (#46), library stray-blue chip (#25), amber-as-data-decoration on results/AI (#17/#38).
7. **Composition polish (last, only after 1–6):** ragged grid endings (#5/#35), dashboard
   timetable narrow-column squeeze (#6), detached calendar nav (#11), duplicate week
   header (#9), phone edge clips (#2/#40/#47), per-route owned composition moments.

Evidence gap that remains for round 1: the **course-detail / lecture-player route is
still not captured** — the core learning loop is unverified; the round owner must capture
it before round 1 re-review (noted in §3).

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
- **Assignment → results**: results page reviewed (batch 3, gaps #15–19): verdict copy,
  % contradiction and legend friction recorded there; the results→recovery path is the
  walk's one fully-verified loop.

## 4. Instrument sweep numbers

`/tmp/r395-reviews/round0/*.json` sweep report **not found** and no
`docs/redesign/r376/sweep-report.json` in this worktree — sweep numbers (P0/P1 counts,
CLS, DENSITY_CROWDING) are **NOT AVAILABLE** for this review. Note: the probe manifest
records `errors: 2` on all four `/student/catalog` captures (console errors) — catalog
ships with a console error in both themes; P1 for the round owner to reproduce.

## 5. Evidence index (never commit the PNGs)

- Baseline PNGs: `/tmp/r395-reviews/round0/student/` (108 captures + `manifest.json`;
  109 files incl. the manifest)
- Probe: `/tmp/r395-reviews/probe-round0.mjs` · logs: `/tmp/r395-reviews/preview-53B1.log`
- Fixtures: `/tmp/r395-reviews/fixtures-bundle.mjs`, `/tmp/r395-reviews/api-fixtures-bundle.mjs`
- Worktree: `/home/rh2011/wt/r395-B` (branch `wip/r395-B`)
