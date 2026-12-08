# ULARA Back-Office + Foundation — Fresh-Eyes Visual Census (BEFORE state)

Date: 2026-12-08 · Light theme · Widths 390px + 1440px · Dev server `localhost:5180`, hermetic mock API, seeded sessions.

## How this was captured (read first)

The supplied harness `scripts/lane1-shot.mjs` passes the bare role **string** (`'ADMIN'`) to `seedSession(ctx, role)`, whose signature expects a `FixtureUser` object. The seeded `ula-auth` payload therefore contains `user:"ADMIN"` (a string), `user.role` is `undefined`, and `ProtectedRoute` crashes at `ROLE_HOME[user.role]` → every guarded route renders the generic error page (`TypeError: Cannot read properties of undefined (reading 'pathname')`, 9 console errors per shot). `/admin`, `/admin/users`, `/institutional`, `/quality` are also **not registered routes** (the app's real paths come from `frontend/src/lib/routes.ts`).

To capture the real surfaces, an unmodified-harness-compatible copy was written — `scripts/lane1-shot-fixed.mjs` — which seeds `ROLE_USERS[role]` and passes `sessionUser` to `installMockApi` (the same pattern `scripts/e2e/role-shots.mjs` and `scripts/audit/p4/sweep.ts` use). Same CLI, same JSON health report, same screenshot naming. **The harness bug itself is finding #0 below.**

Route substitutions (task route → actual mounted route):
- `/admin` → `/admin/dashboard` (ADMIN home; `/admin` itself 404s)
- `/admin/users` → `/admin/teachers` (the page that consumes `GET /admin/users`; there is no `/admin/users` route — the users wire-shape feeds the teachers/students rosters)
- `/institutional` → `/institution` (InstitutionWorkspaceLayout overview)
- `/quality` → `/quality/dashboard`
- `/owner`, `/settings`, `/__design`, `/admin/courses` exist as given (`/owner` → `/owner/dashboard` via ROLE_HOME)

Shots: `scripts/shots/<surface>/{390,1440}-light.png` + `report.json` + `analysis-<width>.txt` (per-image VLM review).

Legend for console-error notes: the one axe-core error on `/admin/teachers@1440` is `insufficient color contrast of 4.26 (foreground #76728f, background #fbf6ec, 11px)` — a real, machine-measured contrast failure, consistent with the grey-on-cream defects below.

---

## 1. /admin/dashboard (ADMIN) — scripts/shots/admin-dashboard

### (a) What the page shows (top 3 visual elements)
1. **Hero title "لوحة إدارة المؤسسة"** — huge navy display type (~#1E1B4B, ~48px) with a gold shield icon tile (~#F5C243 on cream).
2. **Right sidebar** — cream rail (~#FBF7EF) with a full-width dark-navy active pill; the strongest contrast block on screen.
3. **KPI strip** — four oversized navy numerals (342 / 137 / 1,042 / 2) in a white card mid-page; plus the amber "سجل الطلاب" CTA (~#F59E0B), the most saturated element.

### (b) Concrete visual defects (ranked)
1. **SEV1 — ~500×370px dead zone, top-left quadrant** (1440): the hero occupies only the right ~55% of the content width; the left half above the KPI strip is empty cream with only a floating dashed-outline drag-handle artifact and the orphaned amber CTA. Unbalanced at desktop.
2. **SEV1 — bottom-edge clipping** (1440): the chart card's x-axis strip (0·50·100…450) is sliced mid-render at the viewport bottom; the "مؤشرات سريعة" card's last row (1,204) is half-cropped; a "→" glyph is clipped at x≈60,y≈868.
3. **SEV1 — KPI cell internal hierarchy scrambled**: numerals top-right, labels far below-right, sub-labels left-aligned — zig-zag rag inside one container; divider strokes run edge-to-edge colliding with the card border; sub-label "عمو" appears truncated by the column divider.
4. **SEV2 — numeral/bidi mangling**: "1,042" renders with detached comma ("1 ,042"-style break); sub-label "ممثلّك فf النظام" contains a stray Latin "f"; mixed Latin-digit KPIs vs Arabic text with no numeral policy.
5. **SEV2 — four+ different ambers on one screen**: CTA #F59E0B, badge #F59E0B, bars #F0A93E, shield #F5C243, logo mark #F0A93E — near-identical but all different.
6. **SEV2 — radius anarchy**: sidebar active pill ~6–8px, KPI card ~10px, CTA full pill (~999px), badge tile ~12px, cards ~12–16px, topbar search ~10px — no scale.
7. **SEV2 — topbar crowding** (1440): logo chip and tiny chips abut with ~2–3px gaps; the bell's amber "2" badge overhangs asymmetrically; placeholder ellipsis jams against the Ctrl+K keycap with uneven 6px/14px padding; big dead gap between search (ends x≈510) and the right button cluster (starts x≈925).
8. **SEV2 — sidebar icon/text collisions**: active-row icon nearly touches the rail's right edge (~8px); icon baselines wobble 2–4px between rows; three different icon color treatments (grey #9CA3AF, warm brown-grey #8A7F6D, larger notifications icon).
9. **SEV3 — low-contrast sidebar section labels** ("النظام", "ADM" ~#B0A99E on #FBF7EF) — well under 3:1.
10. **SEV3 — chart bar sins**: both bars the same amber (no categorical differentiation); amber-on-cream is low contrast; bar labels bold/regular inconsistent between rows; axis ticks faint #A8A29E and clipped.
11. **SEV3 — stepped chrome edge**: topbar has a bottom border but the sidebar has no top border — the corner at x≈1188 looks unfinished; theme-toggle sun chip (8px radius) mismatches its 24px pill and overflows the pill's bottom edge by ~2px.
12. **SEV3 — bottom stagger**: chart card top y≈658 vs indicators card y≈682 — a 24px stagger with no reason; inter-card gutter (22px) narrower than outer margins (48px).

### Mobile (390) extras
13. **SEV1 — bottom nav defects**: active "الرئيسية" icon sits higher than siblings and reads clipped/half-rendered; nav strip appears inset with a dead cream gutter along the right edge and a stray hairline seam above it; "المزيد" tab is a tiny ~10px ellipsis far below 44px target.
14. **SEV2 — stat-card text truncation**: "بسيطًا، 5,231" reads as a broken mid-word join; labels dangle at card edges with ragged gaps.
15. **SEV2 — three separation styles on one screen**: card borders, hairlines, and a full-width hard rule coexist.

### (c) Console / scroll
No horizontal scroll at either width; 0 console errors both widths (no axe report either).

### (d) Score: **5/10** (desktop 5, mobile 5)

---

## 2. /admin/teachers (ADMIN) — scripts/shots/admin-teachers — the /admin/users roster surface

### (a) What the page shows (top 3 visual elements)
1. **Page title "إدارة الأساتذة"** — large bold navy (~#1E2749) display type.
2. **Sidebar** (right, ~225px cream #F7F3EA) with the navy active pill.
3. **The "3" stat card** — a giant numeral in a large bordered card, visually louder than everything after it; plus the amber "إدارة المقررات" chip.

### (b) Concrete visual defects (ranked)
1. **SEV1 — ~500×300px dead zone, left-center** (1440): the "لم يتم تحديد عنصر بعد" empty state (mail icon in a #EFEAE0 circle) floats in a vast unbounded region with no card container — table (right) and empty state (left) look unrelated.
2. **SEV2 — stat-card layout collision**: giant "3" flush to the card's top-left corner, labels right-aligned in the opposite corner, ~60% dead middle; the card has no affordance but looks clickable.
3. **SEV2 — sidebar icon/label crowding**: trailing icons sit flush against final glyphs (near-zero gap) in several rows; spacing varies row to row (cramped vs comfortable).
4. **SEV2 — topbar chip cramping**: "إدارة المؤسسة" / "جامعة أثير الوطنية" chips have icons jammed against text and uneven inter-chip padding; chip heights/paddings differ.
5. **SEV2 — checkbox column orphaned**: tiny grey #E0E0E0 squares hang in whitespace at the table's left with no header cell, vertically off-center vs row baselines.
6. **SEV2 — two different search fields on one screen**: topbar compact with Ctrl+K chip vs page-level large rounded field — inconsistent patterns.
7. **SEV3 — avatar colour clash**: violet (#7C5CFF-family) and blue (#2F6BFF) avatars appear nowhere else in the palette (navy/amber/cream/green/red) — orphan accents.
8. **SEV3 — status badge unevenness**: "نشط" green and "مؤقوف" red badges differ subtly in radius, padding, and fill weight down the rows.
9. **SEV3 — breadcrumb separator spacing uneven** (tighter on the last "‹"); divider tints differ between sidebar (#E5E0D5) and content (#ECE7DB).
10. **SEV3 — amber eyebrow "إدارة المؤسسة" (#E8A33D on cream #FBF4E6)** — low contrast, hard to read.

### Mobile (390) extras
11. **SEV1 — avatar clipped at card edge**: the blue "أ ر" avatar sits flush against/overlapping the list card's left border.
12. **SEV1 — grey placeholder rectangle** (~#C4C4C4) at the list card's top-right (~y=638) — reads as a skeleton/debug stub.
13. **SEV2 — row column misalignment**: labels right-aligned but values ("أحمد الزاوي", "نشط") pushed left/center — ragged structure.
14. **SEV2 — two-tone page column**: cream hero band bleeds to the card edge while white content below doesn't — mismatched transition.
15. **SEV2 — cramped hero**: eyebrow + 34px title + 3-line paragraph + button packed with 8–12px gaps; paragraph nearly touches the CTA.

### (c) Console / scroll
No horizontal scroll. **1 console error at 1440**: axe-core contrast failure — `#76728f` on `#fbf6ec` at 11px = 4.26:1 (below 4.5:1 AA). 0 errors at 390.

### (d) Score: **4.5/10** (desktop 5, mobile 4)

---

## 3. /owner/dashboard (OWNER) — scripts/shots/owner-dashboard

### (a) What the page shows (top 3 visual elements)
1. **Page title "لوحة التحكم الرئيسية"** — huge navy serif display type (~#1E2A4A) beside a cream bank-icon tile.
2. **Right sidebar** (~240px, #FAF3E6) with the navy active pill — highest-contrast block.
3. **KPI stat row** — four large serif numerals (5,231 / 342 / 96 / 1,284) in a bordered strip.

### (b) Concrete visual defects (ranked)
1. **SEV1 — topbar chip clipped at viewport edge**: the "مالك / OWNER" pill at far top-left is cut by the viewport frame; the bell badge collides with its edge.
2. **SEV1 — sidebar logo block collision**: the circular gold "U" badge overlaps the wordmark; baselines of mark, wordmark, and "نظام تشغيل الجامعة" caption don't align.
3. **SEV2 — sidebar right-edge clipping**: several leading icons (grid beside active item, "المحتوى والهوية التجارية", "سجل النشاط") butt against the rail's hard right edge with 0–4px padding; the active pill bleeds to the edge while other rows are inset — inconsistent.
4. **SEV2 — mixed-script glyph corruption look**: labels render with Latin fragments embedded ("body", "AI", "OWN" style), and the "AI" yellow pill (#F5D98B bg / #8A6A1F text) next to "الذكاء الاصطناعي" is vertically misaligned with its label. (The "OWN" mono chip is an intentional role seat, but it reads as debug debris to a fresh eye — presentation problem.)
5. **SEV2 — dead zone top-left** (1440): ~500×120px blank cream band; header row entirely right-aligned.
6. **SEV2 — KPI strip asymmetric**: numerals left-aligned, labels right-aligned within cells ("إجمالي التسجيلات" cell) — ragged; divider heights inconsistent.
7. **SEV2 — notice-bar baseline mess**: orange dot, bold link, grey date, and the "96 آخر نشاط" fragment sit on different baselines; dot vertically off-center.
8. **SEV3 — bottom-row cards sliced at the fold**: "الحالة التشغيلية" card's second row clipped; the "توزيع المستخدمين" donut cropped mid-arc.
9. **SEV3 — sidebar icon column wobble**: leading icons at slightly varying x-offsets; group divider rules differ in weight.
10. **SEV3 — three warm backgrounds nearly identical** (#F7F1E4 content vs #FAF3E6 sidebar vs white cards) — boundary relies on a faint line only.

### Mobile (390) extras
11. **SEV1 — stat cards amputated at bottom**: "5,231" and "342" tiles chopped mid-label just above the bottom nav, no padding before the nav zone.
12. **SEV1 — badge "2" collides with bell glyph**, no white ring separating them.
13. **SEV2 — bidi chaos in stat sub-lines**: "1,042 , 141 • 137" shows orphaned comma placement; "• 137" dangles left-aligned against an RTL parent.
14. **SEV2 — bottom nav squeeze**: "المستخدمون" nearly touches "المراقبة"; the active tab's orange indicator spans only part of its slot — reads like a stray rule.
15. **SEV2 — asymmetric nav rounding**: one rounded top corner only (~18px top-right), top-left square — reads as a bug.
16. **SEV3 — orphan fragment "امس أذا"** clipped at a stat card's bottom-right edge, colliding with the border.

### (c) Console / scroll
No horizontal scroll; 0 console errors both widths.

### (d) Score: **4/10** (desktop 4.5, mobile 3.5)

---

## 4. /institution (OWNER) — scripts/shots/institution — institutional workspace overview

### (a) What the page shows (top 3 visual elements)
1. **Right sidebar** (~250px cream #FAF6EE) with the navy selected item "مساحة العمل المؤسسية" — highest-contrast block.
2. **Hero title "نظرة عامة على المؤسسة"** — huge navy headline (~#1E1A4D) on a warm cream/blush gradient.
3. **Orange "تعديل التصنيف" pill** (~#F59E0B) on the legal-entity card + the "نظرة عامة" white pill tab with amber edge indicator.

### (b) Concrete visual defects (ranked)
1. **SEV1 — stats row jammed against card edge** (1440): the leftmost stat "1" sits flush against the container padding; the divider above spans edge-to-edge and collides with the card's rounded corner; caption text appears clipped at its left edge.
2. **SEV1 — broken search composition** (topbar): the Ctrl+K chip overlaps the placeholder's start; the truncated ellipsis lands mid-word; the search pill's radius mismatches the square-ish "المزيد" button beside it.
3. **SEV2 — garbled glyph joins across Arabic strings**: "البيكل التنظيمي", "المراقبة اللحظية", "سجلات الترخيص" etc. render with broken ligature/letter-spacing — looks like font-fallback or forced tracking on Arabic. (Worst instance on any surface.)
4. **SEV2 — mixed radius system**: selected pill ~8–10px, CTA ~18px near-round, "نشطة" badges full-pill, tab ~12px, theme card ~16px — 4+ unrelated radii.
5. **SEV2 — value-column zig-zag**: right-column labels right-aligned but left values mix alignments (Latin "Ulara National University" left-of-center vs Arabic right-adjacent); row separators have uneven insets.
6. **SEV2 — badge "-2" on bell renders as minus-two** and is clipped by the bell's rim.
7. **SEV2 — chip collision**: the amber "مالك" chip (#FEF3C7 bg, #B45309 text) floats left of "المراقبة اللحظية" and sits higher than the row's text baseline.
8. **SEV3 — hero meta rows crowded**: three stacked meta lines ("جامعة حكومية · التعليم العالي…", the orange-brown caption, "منصة أولا التعريفية") with inconsistent line-heights and near-zero breathing room; the amber house-icon tile floats unaligned to both the tab row and the headline.
9. **SEV3 — LTR digits inside RTL captions**: "2026/102" renders with an ambiguous/wrong-direction year; stats "1 / 2 / 1" sit left of caption centers.
10. **SEV3 — dead zones**: ~80px band between hero and stats card; large void bottom-left below the table; footer link low-contrast #9CA3AF on cream.
11. **SEV3 — three near-identical hairline greys** (#EAE3D6 / #EDE6DA / #F0EAE0) for sidebar, card, and topbar dividers.

### Mobile (390) extras
12. **SEV1 — bottom nav flush to screen edge**: labels' baselines ~13px from the bottom with zero safe-area padding — would overlap a home indicator.
13. **SEV1 — orphaned third stat**: "1 سجلات الترخيص" right-aligned alone in a second row, leaving a ~180px dead left half; row baselines and number-to-label gaps differ between rows.
14. **SEV2 — active tab accent bar floats**: the orange right-edge bar doesn't span the tab height; white gaps above/below; straight bar clashes with the pill's radius.
15. **SEV2 — overline near-invisible**: "مساحة العمل المؤسسية" tiny orange ~#C97A2B on cream (~2.5:1) with letter-spacing that breaks Arabic ligature flow.
16. **SEV2 — gradient banding seams** between page bg (#FBF1E8) and card surfaces (#FDF8F2) — dirty edges rather than intentional elevation.

### (c) Console / scroll
No horizontal scroll; 0 console errors both widths.

### (d) Score: **4/10** (desktop 4.5, mobile 3.5)

---

## 5. /quality/dashboard (QUALITY) — scripts/shots/quality-dashboard

### (a) What the page shows (top 3 visual elements)
1. **Page title "لوحة الجودة"** — huge navy display type (~#1E2235) with orange accent label above.
2. **KPI strip** — five oversized numerals (1,042 / 137 / 486 / 80% / 55%) in a white card with soft shadow on beige.
3. **Right sidebar** (#F3E8D7) with the navy active pill "لوحة الجودة" and orange left notch (~#F0A030).

### (b) Concrete visual defects (ranked)
1. **SEV1 — active sidebar pill clipped at rail edge**: the label and icon have near-zero padding against the sidebar's right border; the orange notch collides with the pill's rounded corner; the pill's ~10px radius meets a squared 0px edge — the worst single-element clipping in the census.
2. **SEV1 — invisible sidebar/content seam**: sidebar #F3E8D7 vs canvas #F7F1E8 are nearly identical hues with no divider — the boundary is mushy and the sidebar band merges into the header zone.
3. **SEV2 — bottom-left dead zone**: ~350px of empty beige below the "توزيع الحضور" rows, against a dense right card — badly unbalanced.
4. **SEV2 — stray glyph fragment beside the title**: an orphaned "()" / clipped micro-text after the orange label above "لوحة الجودة".
5. **SEV2 — five radius languages**: collapse button ~20px+, KPI card ~16–20px, search stadium, chips stadium, active pill ~10px, "QUA" button ~4px.
6. **SEV2 — theme trio misaligned**: the sun's white square sits offset upward vs the pill's vertical center; "عرض الجودة" link ~8px from the viewport bottom.
7. **SEV2 — mixed-direction numerals**: "CS-310" and "68%" flip direction mid-sentence; "2,972 مى 1,622" shows a corrupted "مى" glyph (broken "من" ligature).
8. **SEV3 — orange bullets misaligned**: triangles/dots sit above the text baseline and hug the divider lines (~4px) in the left column.
9. **SEV3 — feed icon styles mixed**: green outline clipboard vs solid red document — outline/filled inconsistency in one list.
10. **SEV3 — contrast failures**: grey captions ~#8A8577 on beige (~3.5:1, "منذ 268 يومًا"); white-on-orange selected tab ~2.9:1 — fails AA; "QUA" micro-label clipped.
11. **SEV3 — topbar/sidebar header mismatch**: the white topbar strip ends with a hard 1px shadow at ~60px while the sidebar's logo block extends below it — headers miss a shared baseline by ~10–15px.
12. **SEV3 — KPI caption orphan**: "سرعة التدريس" sub-caption wraps leaving a lonely second-line word.

### Mobile (390) extras
13. **SEV1 — white "عني" chip overlapping the bell**: absolutely positioned on top of the icon, clipping it — reads as a stray tooltip/debug chip.
14. **SEV1 — card hard-truncated at the fold**: the "تتبع الجودة" card shows ~30px of content then is cut by the bottom nav with no fade or affordance; the orange underline indicator is cut mid-width.
15. **SEV2 — stats grid alignment arbitrary**: the 2×2 cells each align differently (right, left-ish, right, left) — no rule; the orphan "55%" row spans alone leaving a dead half-card.
16. **SEV2 — arbitrary emphasis band**: only the "80%" metric gets a beige tint — not the headline 1,042 figure.
17. **SEV2 — six tabs in 390px**: ~65px targets with ~10px labels; "الاختبارات"/"المناهج" tight against neighbors.

### (c) Console / scroll
No horizontal scroll; 0 console errors both widths.

### (d) Score: **4/10** (desktop 4.5, mobile 3.5)

---

## 6. /settings (ADMIN) — scripts/shots/settings

### (a) What the page shows (top 3 visual elements)
1. **Page title "إعدادات الحساب"** — large navy headline (~#1E1B2E).
2. **The "المظهر" theme card** — cream inner card with white pill segmented control; sun segment active with amber accent.
3. **Topbar search field** — wide rounded field with Ctrl+K chip stretching across the chrome.

### (b) Concrete visual defects (ranked)
1. **SEV1 — sidebar logo collision**: the orange "U" badge overlaps/touches the wordmark glyph — zero clearance; wordmark sits ~6px above the badge's baseline; the tagline left-hugs instead of right-aligning with the group (RTL wrong side).
2. **SEV2 — three adjacent background tones with no hierarchy**: pure-white topbar vs cream canvas (#FAF7F2) vs beige sidebar (#F7F1E5) — the hard topbar seam looks unfinished.
3. **SEV2 — settings-row dead space** (1440): both "المظهر" and "الصوت" cards pin the control far-left and the label far-right, leaving a ~500px empty gutter mid-card — distribution looks broken.
4. **SEV2 — two control languages in consecutive cards**: the theme segmented control (white pill on beige track) vs the "مؤقوف" bordered chip — different radius, border, and idiom.
5. **SEV2 — active sidebar item's orange right-edge bar** bleeds to the rail's very edge, unlike every other item — reads as a stray element.
6. **SEV3 — nav row heights vary ~4px**; one icon baseline sits higher than siblings; a kashida artifact before the "الاتصال بـ" icon.
7. **SEV3 — group labels "الرئيسية"/"الرقمية"** ~10px light grey #9A917E on beige ≈2.9:1 — fails WCAG.
8. **SEV3 — "النظام" topbar text has no affordance** while its sibling button has a border — inconsistent siblings.
9. **SEV3 — collapse chevron button** floats with excess padding and a heavier shadow than any other sidebar element.

### Mobile (390) extras
10. **SEV1 — text clipped in the "أصوات الواجهة" card**: paragraph cut mid-sentence at the card's bottom edge — partial glyph tops visible (hard truncation of live content).
11. **SEV1 — "موافق" chip clipped at the card's left (RTL-end) edge** — its corner and background sliced off.
12. **SEV1 — bottom nav overlaps the sound card** with no fade/scrim/scroll padding — an ugly collision.
13. **SEV2 — subtitle runs to x=390 with zero right padding** while the title has a 16px inset.
14. **SEV2 — bottom-nav icon set mixes**: filled home + graduation cap vs outlined sitemap/layers vs a literal "…" ellipsis icon (no real icon).
15. **SEV2 — stray cream strip seam** between the white topbar and the pinkish-cream body — looks like an accidental layered div.
16. **SEV2 — orphan gear button** floats top-right in dead whitespace, aligned to nothing.
17. **SEV3 — theme segments ~36×36px** — below the 44px threshold; ◑/☾ glyphs look like unicode dingbats, stroke weights differ from the sun icon.

### (c) Console / scroll
No horizontal scroll; 0 console errors both widths.

### (d) Score: **4/10** (desktop 4.5, mobile 3.5)

---

## 7. /__design (ADMIN) — scripts/shots/design — component-system foundation page

### (a) What the page shows (top 3 visual elements)
1. **Giant headline "نظام مكونات أُلارا"** — huge navy display face (~#1E1B4B), the largest element on any surface.
2. **Two outlined theme pills "فاتح / داكن"** — the only interactive-looking chrome (no sidebar/topbar at all — it is a standalone sheet).
3. **The icon-card grid** — cream cards (~#F5F1E8, 1px #C9C2B2 border) with paired stroke icons and tiny mono lowercase labels (star, sparkle, burst, jar…).

### (b) Concrete visual defects (ranked)
1. **SEV1 — scale collision at the top-right**: the ~90–110px headline's meta block — 4–5 lines of ~9px text (~#6B6350) — is wedged against the headline's baseline with ~5px clearance; the smallest text on the page collides with the largest. On mobile the same meta renders as a tiny glyph-symbol row that reads as a test legend.
2. **SEV1 — raw Latin icon IDs as card labels** (`star`, `sparkle`, `burst`…) at ~8–9px, ~3:1 contrast, lowercase mono — in an Arabic RTL product this reads as an internal icon-library page published as-is. Same for the `[ 00 ]` mono counter (mobile: "[ 00 ] أقسومات أُلارا" — clearly a debug-style index).
3. **SEV2 — every card is ~70–75% dead space**: two small icons top-right-ish, label bottom-left, blank middle — repeated 24 times; diagonal emptiness reads as unfinished.
4. **SEV2 — double divider dead band** (desktop): two 1px rules stacked ~32px apart with ~200px blank around them.
5. **SEV2 — icon-pair sizing ruleless**: small-outline + large-filled pairs vary per card (clock: tiny outline + large filled; ladder: same-size twice).
6. **SEV3 — label baselines drift ~2px between cards**; separator lines above labels vary a few px.
7. **SEV3 — card fill vs page bg nearly identical** (#F3EFE6 vs #F0ECE2) — cards read as floating borders, not surfaces.
8. **SEV3 — pill selection state ambiguous**: the "active" pill has a subtly darker border but no fill/shadow reinforcement.
9. **SEV3 — grid right gutter off by ~5px** vs the headline's right edge — no shared alignment line; last row clipped at the fold with no affordance.
10. **SEV3 — mobile: no bottom nav at all** on a 390px back-office surface (structural, if this page is meant to be reachable in-app).

### (c) Console / scroll
No horizontal scroll; 0 console errors both widths. (Note: at 1440 the body text confirms no AppShell — the CoordReadout debug chip does NOT appear here, which is correct for a foundation page.)

### (d) Score: **3.5/10** — as a "living style guide" it should be the most polished surface; instead it has the worst dead-space ratio and ships raw English icon IDs.

---

## 8. /admin/courses (ADMIN) — scripts/shots/admin-courses

### (a) What the page shows (top 3 visual elements)
1. **Page title "إدارة المقررات"** with the orange book icon chip (#F5A623).
2. **Right sidebar** (~280px cream) with the navy active item and orange edge accent.
3. **The courses table card** (white, ~16px radius) with red "حذف" delete pills (#B03A2E with #7A241B icon chips); plus the orange "إضافة مقرر" CTA and three giant "2" stat numerals.

### (b) Concrete visual defects (ranked)
1. **SEV1 — topbar collision chain** (1440): logo block jammed against the bell with ~0 gutter; the bell then nearly touches the search field; meanwhile the topbar's middle is dead space. The placeholder text then runs underneath the Ctrl+K chip — a clear text-on-text overlap.
2. **SEV1 — toolbar defects above the table**: page-search placeholder clipped at the input's right edge; an **unexplained empty beige box (~90px wide)** beside it with no label/icon/content — a dead control; the "كل الكليات" select is grouped inconsistently (uneven gaps both sides); its caret is flush against the left edge with no padding.
3. **SEV2 — header/row misalignment**: header baselines sit higher than row content; "الكلية / القسم" body cell wraps to two lines and crowds the course-name cell; numeric columns center-aligned with wildly uneven widths ("المعدل" far wider than "عذر" for the same 1–3 digit content) — dead gaps inside the table.
4. **SEV2 — checkbox column clipped at the card's left edge**; table padding asymmetric (~12px left vs ~40px right).
5. **SEV2 — red-on-red delete button**: the #7A241B icon chip nearly touches the #B03A2E pill's inner edge — muddy double-red layering.
6. **SEV2 — course-code column left-aligned** while every other cell is right/center — alignment inconsistency; "CS-201" LTR next to Arabic labels reads ragged.
7. **SEV3 — stats row: three "2"s spread across the full width with vast dead cream between them**; dead bands above and below.
8. **SEV3 — duplicate "إدارة المؤسسة" chrome** (sidebar section caption + logo subtitle); breadcrumb grey #8A8FA3 at ~11px on cream — low contrast; the orange tag above the title crowds the title's ascenders (~4px).
9. **SEV3 — logo lockup**: three different baselines (ULARA wordmark, Arabic wordmark, subtitle) with the star glyph hanging off the "U".
10. **SEV3 — theme-toggle active state** (white square + orange icon) inconsistent with the sidebar's filled-dark active idiom.

### Mobile (390) extras
11. **SEV1 — red vertical hairline down the left edge** (x≈2, full height, ~#E23B3B) — a leaked debug ruler/border; plus a stray red pixel cluster at (x≈355, y≈600).
12. **SEV1 — card sliced at the fold**: a data row ("مقدمة في الخوارزميات / CS-201") cut mid-row by the bottom nav; "CS-201" and its label hang half-visible.
13. **SEV2 — bottom nav has no active state**: active "الرئيسية" indistinguishable from inactive (all grey #6B7280); nav strip tint differs from both the page bg and the card above.
14. **SEV2 — stats band ~40% dead space**: two stats side-by-side, the third orphaned right-aligned below, no shared alignment axis.
15. **SEV2 — search double-frame**: nested white field inside a cream outer container ("pill inside pill") with asymmetric inner padding — squeezed text right, empty gutter left.

### (c) Console / scroll
No horizontal scroll; 0 console errors both widths.

### (d) Score: **4/10** (desktop 4, mobile 4)

---

## 0. Meta-finding — the harness itself

**The stock `scripts/lane1-shot.mjs` cannot capture any guarded surface.** It seeds `user: "ADMIN"` (a string) into `ula-auth`, so every role-gated route dies in ProtectedRoute with `TypeError: Cannot read properties of undefined (reading 'pathname')` and renders the generic error page (9 console errors). Any prior "health report" produced with it for ADMIN/QUALITY/OWNER roles measured the error page, not the app. Fixed copy: `scripts/lane1-shot-fixed.mjs` (seeds `ROLE_USERS[role]`, passes `sessionUser`, mirrors the role-shots/audit-sweep pattern). Severity: tooling-critical for the rebuild effort.

Also note: `/admin`, `/admin/users`, `/institutional`, `/quality` are not routes — ROLE_HOME entries are `/admin/dashboard`, `/quality/dashboard`, `/owner/dashboard`; the /admin/users wire-shape feeds `/admin/teachers` and `/admin/students`.

---

## Top 15 worst cross-cutting problems (ranked)

1. **Bottom-of-viewport truncation at both widths** — cards sliced mid-row, stat tiles chopped mid-label, chart axes and donuts cut mid-arc, with no fade/affordance (all five dashboards + courses + settings mobile). The fold always lands on content; above-the-fold budgets are mismanaged because of the dead zones (see #2).
2. **Massive dead zones from half-empty heroes and orphaned grid cells** — 500×370px blank quadrants (admin dashboard), ~500×300px unbounded empty states (teachers), ~70–75% empty cards (/__design), orphaned third stats (institution, courses, quality mobile), ~500px mid-card gutters (settings desktop). Whitespace is unstructured, not deliberate.
3. **No radius system anywhere** — 4–6 unrelated radii per screen (pills ~999px, cards 10–16px, chips 4–8px, badges stadium, icon tiles 12–18px, one-corner-rounded nav). Every surface; the single most repeated inconsistency.
4. **No neutral-colour token discipline** — three near-identical warm backgrounds per screen (canvas cream, sidebar cream, white cards) separated by invisible seams; four different ambers (#F59E0B / #F0A93E / #F5C243 / #E8A33D) doing the same job; violet/blue avatars and grey #E0E0E0 checkboxes appearing from nowhere; three different hairline greys per page.
5. **WCAG contrast failures throughout, machine-confirmed** — axe-core measured 4.26:1 (#76728f on #fbf6ec, 11px) on the teachers page; visual estimates repeat the pattern everywhere: sidebar section labels ~3:1, orange eyebrows ~2.5–3.4:1 on cream, white-on-orange tabs ~2.9:1, grey captions ~3.5:1 on beige, /__design mono labels ~3:1.
6. **Sidebar chrome defects shared by every surface** — logo lockup collisions (badge overlapping wordmark, 3 mismatched baselines, star glyph hanging off "U"), icon/label crowding with 0–4px gaps, icon baseline wobble, active pill clipped at the rail edge (quality worst), near-invisible section labels, and the bottom role-code/theme cluster misalignment.
7. **Bottom navigation (mobile) is under-designed everywhere** — labels ~10–11px, targets visually cramped at 5–6 tabs per 390px, "المزيد" rendered as a literal "…" ellipsis glyph, zero safe-area padding at the bottom edge, no active state on /admin/courses, active icon misaligned on /admin/dashboard, asymmetric rounding on /owner, and it visually collides with content beneath it (settings, quality).
8. **Bidi/numeral handling is uncontrolled** — detached commas in "1,042", orphaned "• 137" fragments, LTR codes ("CS-310", "CS-201") flipping direction mid-sentence, "2026/102" ambiguous years, mixed Latin-digit KPIs in Arabic text, stray Latin letters inside Arabic strings ("فf"), corrupted ligatures ("مى" for "من", broken letter-joins on /institution).
9. **Topbar crowding and collision chains** — logo chip vs bell vs search at 0–3px gaps (courses worst: placeholder text runs under the Ctrl+K chip), notification badge overlapping the bell with no ring and clipped by container corners (renders as "-2" on /institution), a chip clipped off the viewport edge on /owner, huge dead middle gap at 1440.
10. **KPI/stat-card internal alignment is ruleless** — numerals and labels in opposite corners, per-cell alignment varying arbitrarily within one grid (quality mobile), dividers edge-to-edge colliding with card borders, inconsistent divider heights/tints, sub-captions orphaned onto second lines.
11. **Search is two different components** — topbar compact field with Ctrl+K keycap vs page-level rounded field, appearing on the same screen (teachers, courses) with different radii, paddings, and truncation behavior; placeholders clip and double-frame ("pill inside pill") on mobile.
12. **Leftover debug-looking debris in production chrome** — a red vertical hairline + red pixel cluster down /admin/courses mobile, a grey placeholder stub on /admin/teachers mobile, a white "عني" chip overlapping the bell on /quality mobile, an empty beige box beside the courses toolbar, the "[ 00 ]" mono counter on /__design — plus the intentional-but-debug-looking role mono chips (ADM/QUA/OWN) and the fixed X:0000PX/Y:0000PX CoordReadout chip on every desktop surface, which reads as a dev overlay to any fresh eye.
13. **Tables lack a system** — header baselines above row baselines, columns with arbitrary widths for identical content, left/right padding asymmetry, clipped checkbox columns with no header, mixed outline/filled row icons, no hover affordance, LTR code columns left-aligned against right-aligned Arabic.
14. **Elevation and separation vocabulary is inconsistent** — one card casts a soft shadow while its neighbors are flat (bank icon chip on /owner, gear button on /settings), the mobile bottom nav is pasted flat over content, gradient banding seams pass for dividers, and hairline/hard-rule/card-border separation styles coexist on single screens.
15. **/__design — the foundation — is the least polished surface** — raw English icon IDs as labels, a debug "[ 00 ]" index, ~70% dead space per card, a 9px-meta-vs-110px-headline scale collision, ambiguous pill selection states, and no shared right-alignment line. The style guide that should define the system instead exhibits every system failure above; any rebuild should treat it as the first customer of the new tokens.

### Score summary

| Surface | 390 | 1440 | Overall |
| --- | --- | --- | --- |
| /admin/dashboard | 5 | 5 | **5/10** |
| /admin/teachers (the /admin/users surface) | 4 | 5 | **4.5/10** |
| /owner/dashboard | 3.5 | 4.5 | **4/10** |
| /institution | 3.5 | 4.5 | **4/10** |
| /quality/dashboard | 3.5 | 4.5 | **4/10** |
| /settings | 3.5 | 4.5 | **4/10** |
| /__design | 3.5 | 3.5 | **3.5/10** |
| /admin/courses | 4 | 4 | **4/10** |

Average: **4.2/10** — a coherent warm cream/navy/amber palette and a consistent page skeleton (hero → KPIs → cards) exist, but execution-level polish (radius, contrast, spacing, bidi, fold management, debug debris) is far below shipping quality across every surface.
