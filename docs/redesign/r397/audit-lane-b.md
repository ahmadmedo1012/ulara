# ULARA r397 — Lane B UI & UX Audit (`audit-lane-b.md`)

> **Scope:** Public (`/`, `/about`, `/help`, `/contact`, `/app`, `/colleges*`, `/campus`, `/capabilities`, `/competitions*`, `/vision*`, 6 `/legal/*`, `/403`, `/404`, `/500`, `/maintenance`, `/document/:filename`, `/__design`, `/__brand`, `/__plates`), Admin & Institutional (`/admin/*`, `/institution/*`), Quality (`/quality/*`), and Owner (`/owner/*`).
> **Method:** `r376/sweep.mjs` automated Playwright + axe-core WCAG 2.1 AA sweeps (`904` cells across `guest`, `ADMIN`, `QUALITY`, `OWNER` on local Vite `:5399`) + targeted `STUDENT` probe (`20` cells for auth-gated `/vision*`, `/competitions*`, `/document/:filename`) + visual inspection of `12` rendered PNG captures (`~/ulara-evidence/r397/audit-b/`) + source audit (`ui-ux-pro-max` priority rubric + `impeccable` 5-dimension audit & critique method) against `spec/constitution.md` ("Ink & Lapis"), `spec/specify.md`, and the 15-point checklist.
> **Baseline Commit:** `aeb444ddd4f4ff6e6e9d4672b493d2ed572ba42f`

---

## 1. Executive Summary & Audit Health Score

The current Lane B UI passes automated `axe-core` critical/serious checks (`0` axe violations across `904` sweep cells and `60` visual-probe cells), preserves RTL document direction (`dir="rtl"`), and ships zero horizontal overflow (`overflow: 0` across `320px–1920px`). However, **Implementation Integrity fails for r397 ("Ink & Lapis")** and the rendered experience suffers from **five coexisting visual eras**, **systemic CLS spikes**, **English drafting-era chrome leaks in Arabic surfaces**, **below-the-fold CTA truncation on error sheets**, and **high viewport crowding on dashboards and tables**.

### Audit Health Score (`impeccable` 5-Dimension Rubric)

| # | Dimension | Score | Key Finding |
|---|---|---|---|
| 1 | Accessibility | 3 / 4 | `0` axe AA violations, strong `ChartFrame` sr-tables; broken by `20×27px` `.icon-btn` targets on `/__design` (P1) and `12.5px` `/__design` `h1`. |
| 2 | Performance | 2 / 4 | `13` measured `CLS > 0.1` failures (`0.1001–0.1603`) across public, document viewer, quality, and institutional detail routes. |
| 3 | Theming | 2 / 4 | Light/dark token cascade works structurally, but pre-r397 `#FBF6EC`/`#1E1A3C`/`#F29A1F` palette conflicts with Ink & Lapis (`#F6F0E4`/`#0E1020`/`#1E3FD0`), and charts render monochrome indigo/grey instead of semantic categorical tones. |
| 4 | Responsive Design | 3 / 4 | Zero horizontal overflow (`320–1920px`), `.tbl-stack` cards on mobile; however `248` sweep cells flag `crowded` (`text ≥ 22/vp` or `elements ≥ 70/scr`) and error pages push primary actions below the `900px` desktop fold. |
| 5 | Implementation Integrity | 1 / 4 | **FAIL** — Five incompatible eras ship side-by-side (`r305ao`, `hr-scope`, `r359-grammar`, `r364 ArtPageHeroPlan`, `r369`, `r389A`), leaking English uppercase labels (`NO CONTEXT`, `COURSES`, `AI Predictor`) and stale infra/XP copy. |
| **Total** | | **11 / 20** | **Acceptable (Significant Work Needed — Full Ink & Lapis Unification Required)** |

### Findings Summary by Severity
- **P0 (Blocking / Identity & Task-Flow Critical):** `4` findings (`LB-01` – `LB-04`)
- **P1 (Major / WCAG AA, CLS, Voice & Usability):** `11` findings (`LB-05` – `LB-15`)
- **P2 (Minor / Density, Consistency, Chart & Copy Polish):** `10` findings (`LB-16` – `LB-25`)
- **P3 (Polish):** `3` findings (`LB-26` – `LB-28`)

---

## 2. Measured Baseline Sweep & Visual Probe Counts

### 2.1 Automated `sweep.mjs` Results (`http://127.0.0.1:5399`)

| Sweep Role | Routes | Cells | Duration | P0 | P1 | P2 | P1 Breakdown | P2 Breakdown | Densest Cell | Emptiest Cell |
|---|---|---|---|---|---|---|---|---|---|---|
| `guest` (`sweep-guest.json`) | 32 | 448 | 208s | 0 | 28 | 102 | `target-24`: 16, `cls`: 12 | `crowded`: 32, `bounced`: 70 | `/colleges/leaderboard @1920/light` (37.7 text/vp, 151 elems/scr) | `/404 @320/light` (5.3 text/vp, 8 elems/scr) |
| `ADMIN` (`sweep-admin.json`) | 33 | 264 | 120s | 0 | 5 | 78 | `cls`: 5 | `crowded`: 70, `bounced`: 8 | `/admin/analysis @1440/light` (39.1 text/vp, 109 elems/scr, gap 0) | `/admin/permissions/1 @320/light` (1.8 text/vp, 35 elems/scr) |
| `QUALITY` (`sweep-quality.json`) | 10 | 80 | 37s | 0 | 2 | 40 | `cls`: 2 | `crowded`: 40 | `/quality/dashboard @1440/light` (34.7 text/vp, 179 elems/scr, gap 4) | `/quality/courses @320/light` (5.8 text/vp, 30 elems/scr) |
| `OWNER` (`sweep-owner.json`) | 14 | 112 | 69s | 0 | 0 | 28 | — | `crowded`: 28 | `/owner/users @1440/light` (39.2 text/vp, 111 elems/scr, gap 0) | `/owner/activity @320/light` (4.0 text/vp, 41 elems/scr) |
| **Total (`sweep.mjs`)** | **89** | **904** | **434s** | **0** | **35** | **248** | **`target-24`: 16, `cls`: 19** | **`crowded`: 170, `bounced`: 78** | — | — |

### 2.2 Targeted Authenticated Shared-Route Probe (`visual-probe.jsonl`)

Because `/vision`, `/vision/intro`, `/document/sample.pdf`, `/competitions`, and `/competitions/1` are gated by `<ProtectedRoute />`, the `guest` sweep bounced them (`70` cells) to `/auth`. Probing them directly as `STUDENT` (`390px` & `1440px` × `light` & `dark` = `20` cells) measured:
- `/document/sample.pdf @1440/light`: **`CLS = 0.1497` (P1)** (`Suspense` PDF fallback → rendered canvas height shift).
- `/competitions/1`: `mock-transport` answered `501` (`no fixture for GET /api/v1/competitions/1`), landing on `ErrorState` instead of competition detail (fixture gap).
- `/competitions @1440`: rendered `h1` at **`84.96px`** inside `AppShell` (`.inx-head` display override), vs `46.08px` on `/vision`.
- `/vision @1440`: `crowded=true` (`15.7 text/vp`, `94 elems/scr`), first card title in raw English (`AI Predictor`).

### 2.3 Exact P1 Cells Observed Across Sweeps
- **Target < 24px (`16` cells):** `/__design` at `768`, `1024`, `1440`, `1920` (light & dark) — `button.icon-btn` (`تحديث` and `تحديث (معطّل)`) measured **`20×26px` – `20×30px`**.
- **CLS > 0.1 (`20` cells total = `19` sweep + `1` visual probe):**
  - `/colleges` (`0.1158` @320 light/dark, `0.1233` @360 dark, `0.1436` @390 light, `0.1001` @1440 light)
  - `/campus` (`0.1231` @360 light/dark, `0.1064` @1024 light)
  - `/capabilities` (`0.1438` @1024 light)
  - `/legal/cookies` (`0.1130` @1024 light/dark)
  - `/legal/data` (`0.1130` @1024 dark)
  - `/document/sample.pdf` (`0.1497` @1440 light)
  - `/quality/professors` (`0.1501` @390 light)
  - `/quality/notifications` (`0.1603` @768 light)
  - `/institution/councils/council_1/meetings/meeting_1` (`0.1012` @320 dark)
  - `/institution/licenses` (`0.1030` @1440 dark)
  - `/institution/research/res_proj_1` (`0.1009` @320 light, `0.1010` @320 dark)
  - `/institution/facilities/fac_1` (`0.1004` @320 dark)

---

## 3. 15-Point Checklist Audit Matrix

| # | Checklist Criterion | Public + Legal + Errors + Dev | Admin + Institutional | Quality + Owner |
|---|---|---|---|---|
| 1 | **Ink & Lapis Palette Readiness** | **FAIL** — Uses r369 `#FBF6EC`/`#1E1A3C`/`#F29A1F`; `/403`, `/500`, `/maintenance` use `--grad-band-coral`; `/colleges` uses `#2540D9` blueprint SVG. | **FAIL** — Uses `#FBF6EC` + r305 hairline rules (`.r305ao`); `.admin-priorities` dark surface lacks border contrast. | **FAIL** — Quality uses `.hr-scope` (`ds-core.css`); Owner uses `.r305ao`; charts use grey/indigo instead of Lapis/Gold/Cinnabar. |
| 2 | **Typography & Arabic Floor** | **FAIL** — `.w369-h1` has `line-height: 1.02` (<1.12 floor); `.inx-head` touches diacritics on `/colleges`; `/__design` `h1` is **`12.5px`** (`1.5rem` on `8.33px` fluid root). | **PARTIAL** — `Baloo Bhaijaan 2` 46.08px/28px + `Readex Pro`; `Geist Mono` widens Arabic thousands separators (`1 , 042`). | **PARTIAL** — Same `Geist Mono` wide comma bug (`1 , 622`); Quality eyebrow `قطاع ضمان الجودة` renders with clipped half-pill bracket. |
| 3 | **Single Authoring / Era Cohesion** | **FAIL** — Mixes `r369` (`PublicShell`/`w369-btn`), `r320/r341` (`ErrorSheetPage`/`RegCross`/`auth-grain`), `r364` (`ArtPageHeroPlan`), `r359` (`__plates`), `r323` (`__design`). | **FAIL** — Admin uses `.r305ao` + `SheetSection` (`RegCross` + `[01]` brackets); Institutional uses `KpiBand`/`DataSheet` + `art-v2/podium-scene.webp`. | **FAIL** — Quality uses `.hr-scope` + `teacher/ds-core.css`; Owner uses `.r305ao` + `.sg-section` (`18px` radius vs `22px` `.card`!). |
| 4 | **Voice & Honest Copy (r374/r397)** | **FAIL** — `PublicNav` links to «الحرم الجامعي» while `/campus` says «لا حرمَ جامعيًّا»; `/vision` has `AI Predictor`; `/competitions` fixture has `نقاط خبرة`; `/legal/privacy` says `Render` instead of `Vercel`. | **FAIL** — `SheetSection` / `KpiBand` / `SheetEmpty` emit 30+ uppercase English strings (`ORG UNITS`, `NO CONTEXT`, `NO MEETINGS`); `/institution/audit` prints raw English enums (`ROLE_CHANGE`). | **FAIL** — Quality/Owner inject uppercase English captions (`STUDENTS`, `FACULTY`, `EFFECTIVE`, `COURSES`); Owner sidebar carries `AI` badge; `/owner/dashboard` shows stale `2026/03/15`. |
| 5 | **Touch Targets (≥44px / ≥24px AA)** | **FAIL** — `/__design` `.icon-btn` renders `20×27px` (`16` P1 cells); `AppDownloadPage` mixes `.w369-btn` and `.btn.sm`. | **PASS (sweep)** — `0` `<24px` targets in `264` cells (`world.css` 44px floor holds). | **PASS (sweep)** — `0` `<24px` targets in `192` cells; `.owner-toggle-track` preserves `44×44px` hit box. |
| 6 | **Accessibility (WCAG 2.2 AA & Axe)** | **PASS (axe)** — `0` axe violations; FAQ uses native `<details>/<summary>`; `/404` and `/403` push primary CTAs below `900px` fold. | **PASS (axe)** — `0` axe violations; `ConfirmDialog` traps focus; `DataSheet` uses semantic `<caption>` & `<th scope="col">`. | **PASS (axe)** — `0` axe violations; `QualityPages` read-only cue and `Owner` actions keyboard reachable. |
| 7 | **Focus Visibility & Unobscured** | **PASS** — Token ring (`--accent`, 2px + 2px offset) visible; skip links present on `LandingPage` and `PublicShell`. | **PARTIAL** — Topbar `Ctrl+K` badge overlaps truncated search placeholder text in `AppShell`. | **PARTIAL** — Same topbar search truncation; Quality collapsed `<details>` accordions hide charts without clear affordance. |
| 8 | **RTL & Bidi Integrity** | **FAIL** — `AppDownloadPage` puts `dir="ltr"` on whole Arabic button labels (`تنزيل APK`, `صفحة الإصدارات (المرجع الدائم)`); `/` amber underline crosses dots on `ي` in `في`. | **PARTIAL** — Emails/IPs use `<bdi dir="ltr">`; `/institution/audit` runs whole action/resource columns `dir="ltr"`. | **PASS** — Numeric/email cells use `<bdi dir="ltr">`; sidebar role badges (`QUA`, `OWN`, `AI`) remain LTR codes. |
| 9 | **Table Density & Mobile Stacking** | **PARTIAL** — `/legal/cookies` `.lg-table` stacks cleanly ≤767px; `/colleges/leaderboard` hits `37.7 text/vp` (`151 elems/scr`). | **FAIL** — `70/264` cells flagged `crowded` (`/admin/analysis` 39.1 text/vp, `/admin/students` 34.0, `/institution/audit` 128 elems/scr, gap 0). | **FAIL** — `68/192` cells flagged `crowded` (`/quality/dashboard` 179 elems/scr, `/owner/users` 39.2 text/vp, gap 0). |
| 10 | **Empty, Error & Loading States** | **PARTIAL** — Uses legacy `EmptyStateArt` / `MkIllustration` / `ErrorSheetPage` instead of Ink & Lapis ink-blot states; `/competitions/1` lacks mock fixture (501). | **PARTIAL** — Institutional `ContextRequiredState` uses `art-v2/podium-scene.webp` + English `NO CONTEXT`; `/admin/dashboard` pending `.admin-priorities` lacks framing in dark mode. | **PASS (functional)** — Mirror skeletons (`StatStripSkeleton`, `TableSkeleton`) present; illustrations are pre-r397 kit, not ink-blot states. |
| 11 | **Layout Stability (CLS ≤ 0.05)** | **FAIL** — `12` guest cells + `/document/sample.pdf` exceed `0.10` (`0.1001–0.1497`). | **FAIL** — `5` institutional cells exceed `0.10` (`0.1004–0.1030`). | **FAIL** — `/quality/professors` (`0.1501`) and `/quality/notifications` (`0.1603`) exceed `0.10`. |
| 12 | **Chart Accessibility & Semantics** | **N/A** (except `/__design` §14 Sparkline specimen). | **PARTIAL** — `ChartFrame` supplies `role="img"` + hidden `<table>`, but `/admin/dashboard` bars are muted grey with axis ticks touching card bottom. | **PARTIAL** — `ChartFrame` + `ULChart` used properly; `/owner/dashboard` doughnut renders near-identical dark monochrome slices without distinct categorical contrast. |
| 13 | **Responsive & Viewport Coverage** | **PASS (overflow)** — `0` horizontal overflow (`320–1920px`); `/403` & `/404` vertical centering wastes top space and clips CTAs at `900px` height. | **PASS (overflow)** — `0` overflow; `.inst-rail` sticky horizontal scroll works on mobile; `.ws-table.tbl-stack` stacks rows ≤640px. | **PASS (overflow)** — `0` overflow; `.stat-strip` adapts 4→2→1 columns cleanly. |
| 14 | **Motion & `prefers-reduced-motion`** | **PARTIAL** — `LandingPage` honours RM, but current `/` has no WebGL2/Canvas2D interactive Experience or T0 twin; `useReveal` still arms `[data-reveal='pending']`. | **PASS** — `.r305ao` disables transform press jumps; `chartTheme` collapses animation under RM. | **PARTIAL** — `Quality` and `Owner` respect RM; `OwnerContentPage` swatch stagger uses CSS vars. |
| 15 | **Visual & Brand Asset Parity** | **FAIL** — `manifest.webmanifest`, `index.html`, `/__brand` (`MARK_COLORS`), `/__plates` (`@shared/art`), and `/` all encode r369 cream/amber instead of Ink & Lapis. | **FAIL** — Sidebar carries `ADM` mono code + hatched square instead of Ink & Lapis academic seal. | **FAIL** — Sidebars carry `QUA` / `OWN` mono codes + hatched squares; `/owner/content` reads live tokens (will update once tokens land, but layout uses `.r305ao`). |

---

## 4. Structured Findings Table

| ID | Severity | Route / File | Issue | Evidence | Ink & Lapis Redesign Plan |
|---|---|---|---|---|---|
| **LB-01** | **P0** | `/` · `LandingPage.tsx`, `components/landing/r369/index.tsx`, `styles/landing/r369.css` | Pre-r397 r369 landing ships instead of the Ink & Lapis Experience; hero uses `#FBF6EC`/`#1E1A3C`/`#F29A1F`, `line-height: 1.02` (<1.12 floor), and amber underline bisects Arabic letter dots (`في`). | `home-1440-light.png`, `r369.css:76-84,104-122`, `visual-probe.jsonl:21-22` (`h1Size: 100px`, `--bg: #FBF6EC`, `--gold: #F29A1F`). | Replace `/` composition in P3 (`P3-EXP-ENGINE`, `P3-EXP-ART`, `P3-AUDIO`, `P3-INTEGRATE`) with Acts 0..V Ink & Lapis Experience + semantic T0 twin + slim header («ابدأ»/«دخول»). |
| **LB-02** | **P0** | All Lane B routes · `tokens.css`, `tokens.generated.css`, `r305-admin-owner.css`, `ds-core.css`, `r359-grammar.css` | **5-era split visual identity:** `.r305ao` (Admin/Owner), `.hr-scope` (Quality), `.sg-section`/`RegCross` (Institutional + Admin), `r369` (Public), and `r320/r389A` (`ErrorSheetPage`) paint conflicting card radii (`18px` vs `22px`), shadows, borders, and surface rules. | `visual-probe.jsonl` (`cardRadius: 18px` on `/owner/dashboard`, `/vision`, `/__design` vs `22px` on `/admin/dashboard`, `/quality/dashboard`, `28px` on `/legal/privacy`); `admin.css`, `owner.css`, `r305-admin-owner.css`, `ds-core.css`. | Retire `.r305ao`, `.hr-scope`, `RegCross` drafting corners, and `r364` blueprint heroes. Unify all Lane B pages on Ink & Lapis tokens (`#F6F0E4`/`#0E1020`/`#1E3FD0`/`#C9A24B`) and Lead's unified `world.css` + card/table recipes in P4. |
| **LB-03** | **P0** | `/403`, `/500`, `/maintenance`, `/404` · `ErrorSheetPage.tsx`, `errors.css`, `NotFoundPage.tsx` | **Split error-page shell + below-the-fold CTAs:** `/403`, `/500`, `/maintenance` render the retired `RegCross` + `auth-grain` + `--grad-band-coral` frame (`ErrorSheetPage`), while `/404` uses `PublicShell`; on **both** `/403` and `/404` at `1440×900`, primary CTAs are pushed below the fold and clipped. | `403-1440-light.png` (actions cut off at y=900px; `h1Size: 100px` wraps 4 lines), `404-1440-light.png` (illustration touches nav bar; actions completely off-screen at `h1Size: 84.96px`). | Migrate `ErrorSheetPage` onto `PublicShell` (shared with `/404`), replace `RegCross`/`auth-grain`/coral gradient with Ink & Lapis ink-blot state illustrations + gold rule, and clamp error `h1` to `--fs-app-h1` (`28–44px`) so title + illustration + primary CTAs fit cleanly inside `720px` height. |
| **LB-04** | **P0** | `/admin/*`, `/quality/*`, `/owner/*`, `/institution/*` · `Sheet.tsx`, `kit.tsx`, `OverviewPage.tsx`, `QualityPages.tsx`, `Owner*.tsx`, `AuditLogPage.tsx` | **English uppercase mono leaks across Arabic UI:** 30+ `KpiBand`/`SheetSection` captions (`STUDENTS`, `FACULTY`, `ORG UNITS`, `EFFECTIVE`), `SheetEmpty` codes (`NO CONTEXT`, `NO INSTITUTION`, `NO MEETINGS`), and `/institution/audit` raw English action/resource enums (`ROLE_CHANGE`, `CourseOffering`). | `rg` scan across `QualityPages.tsx:484-517,762,1077,1370,1560`, `OverviewPage.tsx:123-139`, `kit.tsx:97,109`, `CouncilDetailPage.tsx:280,594,648,715`, `AuditLogPage.tsx:56-60`. | Request Lead (P4-SHELL-PRIM) to replace `SheetSection`/`KpiBand`/`SheetEmpty` English codes & `RegCross` with Arabic-only Ink & Lapis headers/gold hairlines; translate `AuditLogPage` actions/resources using shared `ACTION_LABEL`/`RESOURCE_LABELS` map. |
| **LB-05** | **P1** | `/__design` · `DesignPage.tsx:1023-1028`, `design.css:22-26` | **Two WCAG/floor violations on `/__design`:** (a) `<button className="icon-btn">` (`تحديث` & `تحديث (معطّل)`) renders `20×26px`–`20×30px` (`<24px` WCAG 2.5.8 fail); (b) `.r323d-wordmark` `h1` uses `1.5rem` on `8.33px` fluid root, computing to **`12.5px`** at `1440px`! | `sweep-guest.json` (`16` P1 `target-24` cells at 768/1024/1440/1920), `visual-probe.jsonl:31-32` (`h1Size: "12.5px"` @1440, `"14.8855px"` @390), `__design-1440-light.png`. | Request Lead (in `HANDOFF.md`) to add `min-inline-size: 44px; min-block-size: 44px` to `.icon-btn` in `world.css` (without requiring `.btn`), and rebase `design.css` `.r323d-wordmark` / `.r323d-title` onto `--fs-app-h1` / `max(..., 13px)` floor. |
| **LB-06** | **P1** | `/colleges`, `/campus`, `/capabilities`, `/legal/cookies`, `/legal/data` | **`CLS > 0.1` on 5 public routes (`12` cells):** measured `0.1001–0.1438`, exceeding both the `0.10` sweep P1 bar and the `0.05` r397 scorecard target. | `sweep-guest.json`: `/capabilities @1024` `0.1438`, `/colleges @390` `0.1436`, `/campus @360` `0.1231`, `/legal/cookies @1024` `0.1130`, `/legal/data @1024` `0.1130`. | Reserve explicit `min-block-size` on `ArtPageHero` / `SurfaceShowcase` seats, eliminate `useReveal` above-the-fold `[data-reveal='pending']` reflows, and stabilize `ScrollSpine` mount reservation. |
| **LB-07** | **P1** | `/document/:filename` · `DocumentViewerPage.tsx:30-38` | **`CLS = 0.1497` on PDF load (`@1440 light`):** `ViewerFallback` skeleton height mismatches the hydrated `PdfViewer` canvas + toolbar layout. | `visual-probe.jsonl:6` (`cls=0.1497`), `document_sample.pdf-1440-light.png`. | Coordinate with Lane A (`DocumentViewerPage.tsx` owned by A in Wave 2) to lock `.pdf-viewer` / `.pdf-page-skeleton` aspect/flex height so fallback → canvas transition produces `0` shift. |
| **LB-08** | **P1** | `/quality/professors`, `/quality/notifications`, `/institution/{licenses,facilities/:id,research/:id,councils/:id/meetings/:id}` | **`CLS > 0.1` on 7 authed cells (`0.1004–0.1603`):** async skeleton heights (`ListSkeleton`, `DetailSkeleton`, `TableSkeleton`) differ from resolved rows/headers. | `sweep-quality.json` (`/quality/notifications @768` `0.1603`, `/quality/professors @390` `0.1501`); `sweep-admin.json` (`5` institutional cells `0.1004–0.1030`). | Match skeleton row heights and `KpiBand`/`PageHeader` slot heights exactly to resolved Ink & Lapis card/table metrics; avoid conditional mount jumps above fold. |
| **LB-09** | **P1** | `/colleges*` · `CollegePages.tsx`, `ArtPageHero.tsx`, `landing/inner.css:39-50` | **Blueprint hero mismatch + diacritic collision:** `/colleges` mounts the retired R364 blueprint architectural SVG (`ArtPageHeroPlan` with royal `#2540D9` `01` box & `160m` drafting grid), and `.inx-head`'s `1px` top border collides with the `h1` hamza (`أُلارا`). | `colleges-1440-light.png` (hamza touches top rule; blueprint drawing dominates viewport); `inner.css:39-50`. | Replace `ArtPageHeroPlan` with an Ink & Lapis academic/architectural ink-and-lapis emblem band; remove `.inx-head` top hairline or add `--sp-6` clearance; restrict `.inx-head` display sizing to guest-only pages (not authed `/competitions`). |
| **LB-10** | **P1** | `/competitions*` · `CompetitionsPages.tsx`, `inner.css`, `api-fixtures.ts:1740` | **Oversized `85px` H1 in AppShell + banned XP copy + missing detail fixture:** `/competitions` renders `.inx-head` at `84.96px` inside `AppShell`, fixture `api-fixtures.ts:1740` injects `"شهادة + نقاط خبرة"`, and `/competitions/1` returns `501` in mock mode. | `competitions-1440-light.png`, `visual-probe.jsonl:8` (`h1Size: "84.96px"`), `api-fixtures.ts:1740`, `task-167.log` (`501 GET /api/v1/competitions/1`). | Drop `.inx-head` from authed `CompetitionsPages` (use standard `--fs-app-h1`); request fixture update in `HANDOFF.md` (`نقاط خبرة` → `نقاط إتقان` + add `competitions/1` mock fixture). |
| **LB-11** | **P1** | `/app` · `AppDownloadPage.tsx:108,159,162` | **Broken RTL direction on Arabic buttons + mixed button recipes:** `dir="ltr"` is placed on full Arabic CTA anchors (`تنزيل APK`, `صفحة الإصدارات (المرجع الدائم)`), and page mixes `.w369-btn` (header) with `.btn.primary.sm` (body). | `AppDownloadPage.tsx:108-110,159-164`. | Keep `dir="rtl"` on the `<a>` element and isolate only `<bdi dir="ltr">APK</bdi>`; unify all buttons on the Ink & Lapis `.btn` recipe. |
| **LB-12** | **P1** | `/campus` + `PublicShell.tsx:28` | **Contradictory navigation & page copy:** Top nav and mobile menu label `/campus` as «الحرم الجامعي» ("The Campus"), while the page `h1` literally opens with «لا حرمَ جامعيًّا — بيئة تُبنى من بياناتك». | `PublicShell.tsx:28`, `CampusPages.tsx:41`, `colleges-1440-light.png`. | Rename nav link in `PublicShell` / `Footer` to «بيئة المنصّة» or «بيئة العمل الرقمية» (coordinate with Lead C for `PublicShell`/footer). |
| **LB-13** | **P1** | `/legal/privacy`, `/legal/data` · `LegalPages.tsx:79,482` | **Stale infrastructure truth:** Both pages state web hosting runs on `Render` (`خدمة الويب تعمل على Render`), whereas ULARA ships on `Vercel (fra1)` with Neon PostgreSQL (`AGENTS.md`, `vercel.json`). | `LegalPages.tsx:79,482`. | Update hosting disclosure copy to `Vercel` + `Neon PostgreSQL` and review all `PendingTag` (`[يُستكمل قبل الإطلاق]`) markers (11 occurrences) for launch readiness. |
| **LB-14** | **P1** | `/vision` · `lib/vision.ts:26`, `VisionPages.tsx` | **Raw English card title in Arabic gallery:** Top prototype card renders `"AI Predictor"` untranslated in an RTL Arabic list, plus uses `art-v2`/octagram gradient chips instead of Ink & Lapis ink-seal accents. | `vision-1440-light.png`, `lib/vision.ts:26`, `vision.css:47`. | Translate `"AI Predictor"` to Arabic (e.g. «متنبّئ المسار الأكاديمي») and restyle `.vision-chip` from rainbow gradients to Ink & Lapis flat lapis/gold/cinnabar seals. |
| **LB-15** | **P1** | `/admin/dashboard` · `AdminPages.tsx:219-235` | **Dark-mode `.admin-priorities` container & spacing defect:** `LedgerPanel` renders as an unpadded dark rectangle touching row edges in dark mode, and in `OwnerDashboardPage` (`TodayList`) priority icons float without card framing. | `admin_dashboard-1440-dark.png`, `admin_dashboard-1440-light.png`. | Style `.admin-priorities` / `LedgerPanel` with `--surface`, `1px solid var(--border)`, Ink & Lapis `--r-xl` radius, and `--sp-5` internal padding; pair priority badge with cinnabar (`#C23B22`) urgent dot. |
| **LB-16** | **P2** | Admin, Institutional, Quality, Owner, Colleges (`248` sweep cells) | **Systemic high viewport crowding:** `170/904` sweep cells fail the `crowded` gate (`text ≥ 22/vp` or `elements ≥ 70/scr`): `/owner/users` (`39.2 text/vp`), `/admin/analysis` (`39.1`), `/colleges/leaderboard` (`37.7`, `151 elems/scr`), `/quality/dashboard` (`34.7`, `179 elems/scr`), `/admin/students` (`34.0`), `/institution/audit` (`33.3`, `128 elems/scr`). | `sweep-guest.json`, `sweep-admin.json`, `sweep-quality.json`, `sweep-owner.json` (`densityByRole`). | Adopt progressive disclosure, calmer card padding (`--sp-5`/`--sp-6`), higher line-height/vertical gap (`minGapPx >= 8px`), and paginated/compact row sublines so dense workspaces drop below crowding thresholds. |
| **LB-17** | **P2** | `/owner/dashboard`, `/admin/dashboard`, `/quality/dashboard` | **Chart palette & layout polish:** Owner doughnut renders near-indistinguishable dark monochrome indigo slices; Admin horizontal bars use muted grey with `0–450` x-axis ticks pressed against the card bottom; Quality wraps charts in collapsed `<details>` leaving left column empty. | `owner_dashboard-1440-light.png`, `admin_dashboard-1440-light.png`, `quality_dashboard-1440-light.png`. | Bind `chartTheme.ts` series to Ink & Lapis categorical palette (Lapis `#1E3FD0`, Gold `#C9A24B`, Teal `#12805C`, Cinnabar `#C23B22`, Ink `#0E1020`), add `padding-block-end` inside `ChartFrame`, and default primary Quality chart open. |
| **LB-18** | **P2** | All Admin/Quality/Owner/Vision KPI strips (`StatStrip` / `KpiBand`) | **Wide `Geist Mono` comma spacing in Arabic numbers:** Thousands separators render with excessive horizontal gaps (`1 , 042`, `5 , 231`, `1 , 622`). | `admin_dashboard-1440-light.png`, `quality_dashboard-1440-light.png`, `owner_dashboard-1440-light.png`. | Request Lead (in `tokens.css` / `components.css`) to render KPI display numerals in `Readex Pro` with `font-variant-numeric: tabular-nums` (keeping `Geist Mono` strictly for Latin codes/IDs), eliminating wide comma gaps. |
| **LB-19** | **P2** | `/quality/dashboard` · `QualityPages.tsx:348`, `teacher/ds-core.css` | **Clipped eyebrow bracket on Quality header:** Header renders `( • قطاع ضمان الجودة` with a broken partial pill/border clipping the leading edge. | `quality_dashboard-1440-light.png`. | Remove `.hr-scope` `.pf-eyebrow` override and adopt the clean Ink & Lapis `PageHeader` eyebrow + gold rule. |
| **LB-20** | **P2** | `/institution` · `OverviewPage.tsx:105`, `workspace.css` | **Duplicate status chip & button-like read-only notice:** `نَشِطة` status chip renders twice (header meta + subtitle row), and `"تعديل التصنيف من صلاحيات مالك المنصّة فقط."` renders in a cream-filled rounded box resembling a disabled button. | `institution-1440-light.png`. | Keep one `StatusFlag` in header meta and restyle the read-only permission note as a quiet inline caption with gold hairline (`border-inline-start`), never a pill/button box. |
| **LB-21** | **P2** | `/__brand` · `BrandPage.tsx:129-133`, `shared/brand.css` | **`/__brand` specimen encodes r369 palette:** Swatches and copy document `#FBF6EC`/`#1E1A3C`/`#F29A1F` (`r369` amber) instead of Ink & Lapis (`#F6F0E4`/`#0E1020`/`#1E3FD0`/`#C9A24B`/`#C23B22`). | `BrandPage.tsx:129-133`, `MARK_COLORS`. | Coordinate with Lead C (`P4-BRAND-MAIL-MOB` / `P4-SHELL-PRIM`) to update `MARK_COLORS` and `/__brand` swatches to Ink & Lapis. |
| **LB-22** | **P2** | `/__plates` · `PlatesPage.tsx:109-145` | **`/__plates` exhibits retired `r359` art library & `[R359] ART LIBRARY` header:** Still showcases `art-v2`/`r359` scenes and English uppercase bracket title. | `PlatesPage.tsx:33-40,117`. | Coordinate with Lead C to update `/__plates` scenes to Ink & Lapis primitives & ink-blot/tessellation art plates. |
| **LB-23** | **P2** | AppShell Topbar + Sidebar (Admin/Quality/Owner) | **Truncated search input & English role codes:** Topbar search placeholder clips behind `Ctrl+K` badge (`ابحث في المنصّة (مقرّرات، مح...`), sidebar bottom displays `ADM`/`QUA`/`OWN` + hatched square, and AI link displays `AI` pill. | `admin_dashboard-1440-light.png`, `quality_dashboard-1440-light.png`, `owner_dashboard-1440-light.png`. | Log in `HANDOFF.md` for Lead C (`P4-SHELL-PRIM`): shorten placeholder («ابحث في المنصّة…»), replace `ADM`/`QUA`/`OWN` hatched box with Arabic role seal, localize `AI` badge. |
| **LB-24** | **P2** | `/owner/dashboard` · `OwnerDashboardPage.tsx` | **Date mismatch in operational status bar:** Status strip displays `آخر نشاط 2026/03/15` alongside header `السبت، 5 ديسمبر` (mock fixture drift). | `owner_dashboard-1440-light.png`. | Align `api-fixtures.ts` relative/recent timestamps with current mock date or label demonstration timestamps clearly. |
| **LB-25** | **P2** | All Empty/Error states (`States.tsx`, `kit.tsx`) | **Pre-r397 state illustrations:** `EmptyState` renders `EmptyStateArt` (r389 mascot) or `MkIllustration`, and institutional states render `art-v2/podium-scene.webp` instead of Ink & Lapis custom ink-blot state illustrations (`spec/specify.md` §Surface 2). | `States.tsx:26-44`, `kit.tsx:18,100`. | Replace raster `podium-scene.webp` and r389 mascot empty/error scenes with custom Ink & Lapis ink-blot SVG/procedural illustrations in P4. |
| **LB-26** | **P3** | `LandingPage.tsx`, `PublicShell.tsx` | **Segmented 3-way theme toggle in slim public header:** Takes disproportionate horizontal space next to primary/secondary auth pills on desktop. | `home-1440-light.png`. | Slim header in r397 Experience uses compact single-button theme cycler + audio toggle + «ابدأ» + «دخول». |
| **LB-27** | **P3** | `legal.css`, `owner.css`, `admin.css` | **Legacy era comments & stale hex references:** Comments and CSS notes reference `#B3B3AF`, `#262019`, `#C43E16`, `#B57438`, and `legal.css:189` carries 1 `!important` (print display:none). | `admin.css:128,167,268,360`, `owner.css:62,84,90,604`, `legal.css:189`. | Clean up stale historical CSS comments during P4-ROLL-B rewrite and verify stylelint ratchet drops. |
| **LB-28** | **P3** | `/admin/analysis` | **Legacy bookmark redirect:** `/admin/analysis` bounces (`8` P2 cells) to `/admin/reports?trend=table`. | `App.tsx:598-602`, `sweep-admin.json`. | Keep intentional bookmark redirect (`App.tsx:598`), optionally exclude from non-redirect density ranking or document as expected. |

---

## 5. Cross-Lane Handoff Notes (to log in `HANDOFF.md` when entering P4)

1. **Lead C (`P2-IDENTITY` / `P4-SHELL-PRIM`):**
   - Add `min-inline-size: 44px; min-block-size: 44px` to `.icon-btn` in `world.css` (fixes `/__design` P1 `target-24`).
   - Fix `.r323d-wordmark` fluid `rem` sizing in `design.css` (`12.5px` → `--fs-app-h1`).
   - Switch KPI display numerals (`StatStrip`, `KpiBand`, `StatLine`) from `Geist Mono` to `Readex Pro` + `tabular-nums` to eliminate wide comma spacing (`1 , 042`).
   - Retire `.r305ao` (`r305-admin-owner.css`), `.hr-scope` (`teacher/ds-core.css`), `RegCross` + English uppercase captions in `SheetSection`/`KpiBand`/`SheetEmpty` (`Sheet.tsx`, `r359-grammar.css`).
   - Update `chartTheme.ts` categorical palette to Ink & Lapis (`#1E3FD0`, `#C9A24B`, `#12805C`, `#C23B22`, `#0E1020`).
   - Fix AppShell topbar search placeholder truncation behind `Ctrl+K`, replace `STU`/`ADM`/`QUA`/`OWN` hatched sidebar badge with Arabic role seal, and rename `/campus` nav label in `PublicShell`/`Footer` from «الحرم الجامعي» to «بيئة المنصّة».
2. **Agent A (`P4-ROLL-A`):**
   - Fix `/document/:filename` `CLS = 0.1497` (`ViewerFallback` → `PdfViewer` height reservation).
3. **Integrator / Fixtures:**
   - Replace `prize: 'شهادة + نقاط خبرة'` in `frontend/tests/e2e/fixtures/api-fixtures.ts:1740` with `'شهادة + نقاط إتقان'` and add a mock fixture for `GET /api/v1/competitions/1`.

---

## 6. Evidence Artifacts (Stored Outside Git)
- `/home/rh2011/ulara-evidence/r397/audit-b/sweep-guest.json` (`448` cells)
- `/home/rh2011/ulara-evidence/r397/audit-b/sweep-admin.json` (`264` cells)
- `/home/rh2011/ulara-evidence/r397/audit-b/sweep-quality.json` (`80` cells)
- `/home/rh2011/ulara-evidence/r397/audit-b/sweep-owner.json` (`112` cells)
- `/home/rh2011/ulara-evidence/r397/audit-b/visual-probe.jsonl` (`60` targeted cells incl. `/vision*`, `/competitions*`, `/document/sample.pdf`)
- `/home/rh2011/ulara-evidence/r397/audit-b/*.png` (`12` screenshots at `1440×900` & `390×844`, light & dark)

---

## 7. Character Bible — «الطاولتان» (ember-B, r397-B, 2026-12-06)

أصلية بالكامل: لا رسم ولا شخصية من أي مرجع. البناية حول بيانات ember-A في `engine/characters.ts`
(الطالبة ربع 0 · الأستاذ ربع 2 · العميد ربع 3) والهندسيات في `engine/geometry.ts` —
الشفرة عند `art/characters.ts`، والضربات عند `art/generated-characters.ts` (مولّدة بالبذرة).

### 7.1 الطالبة — الحقيبة غير المتناظرة وخيط الحبر
- صورة: حقيبة ساتشيل مائلة محشوة بأوراق تتسرّب كذُرَيات، خيط حبر طويل يخرج من القلم ويسجّل
  أين كانت — الخيط نفسه يصبح مسار الفصل الثالث (عشرون محطة).
- قوس وضعيّة: مثقلة (0) → باحثة (0.5) → منتصبة (1). أربع حالات تجسّد بمذخّرها.
- حالات الوجه (7): تائهة (حاجبان مائلان، عينان نصف مغمضتين، فم مقوّس لأسفل · أوراق 4، خيط 0.2) ·
  مرهقة (الأقسى · أوراق 5) · قلقلة (حاجبان مرفوعان، عينان واسعتان) · فضولية (ميل رأس 8°) ·
  مركزة (مطابقة لربع الأطلس 1 · أوراق 1) · مطمئنة (فم صاعد، أوراق 0) · فخيمة (منتصبة، خيط كامل 1).

### 7.2 الأستاذ المرشد — السجلّ الثقيل والمصباح
- صورة: طويل قليل الانحناء، نظارة، معطف ذو جيوب، سجلّ ثقيل يخفّ كلما حُلّت hardship،
  ومصباح مكتب ينمو ضوؤه (0.2 → 1.0).
- حالات الوجه (6): متعب · باحث · منتبه · مرشد · أخفّ · راضٍ — ضوء المصباح وسنّ السجلّ
  يُقرآن من `props`، لا من لون.

### 7.3 العميد — اللوح والظهوران فقط
- صورة: عمود قائم، لوح معايير مؤطّر، قاعدة مرتفعة. حالتان: هادئ · يقظ.
- يظهر في ضربتين فقط (فصل العميد + الباب)، لا أكثر.

### 7.4 قواعد الفن (ملزمة للوحدتين)
- الوجوه ضربات محفورة مُعلّمة: `browAngleDeg · browLift · eyeOpen · mouthCurve · cheekHatch · headTilt`
  تُتداخل بسلاسة (`interpolateFace`) بدل تبديل ربع الأطلس.
- نظام سماكات من ثلاث: 1 (شعر) · 2 (رئيسي) · 3 (عريض) — بلا قيمة رابعة.
- اللون لا يُخزَّن في الفن؛ الرسامون يستعملون توكنز قانون القرمزي والحبر والورق عند الطلاء.
- الأصلح هو ضمان التوأم: كل حالة لها `hull` (صورة للضرب والتصوير) و`props` قابلة للرسم.

### 7.5 القياس (B-1)
- المولّد: `node scripts/art/ink-world/generate.mjs` → 15 حالة (7+6+2)، إعادة توليد بالبذرة
  `20261206` ناتج تطابق بتًا (md5 قبل/بعد الحذف والعودة متطابقان — موثّق في الاختبار).
- الوحدة: `npx vitest run tests/unit/experience-art-characters.test.ts` → 8 ناجح / 0 فشل.
- ما لم يُقَس: جماليات الوجوه في المتصفح (زامل المشاهد البصري عند B-3/T0 + سطح القصص).

### 7.6 Story copy — «الطاولتان» (B-2, e97f85d5)
- `story.ts`: 24 ضربة (Act 0: 2 · I: 6 · II: 3 · III: 5 · IV: 6 · V: 2)، اتجاه يُقرأ يمين→يسار.
- صدوق النصوص: كل H1..D1 كلها مُنهاة إلى صفحة حقيقية (مُتحقق من `lib/routes.ts` + وثيقة r369):
  H1/مسار، H2/انتظام، H3/مصفوفة، H4+T3/مقلوبة، H5/بحوث، H6/مجتمع+تدريب، T1/واجبات،
  T2/ذكاء الأستاذ `/teacher/intelligence`، D1/جودة. لا أرقام، لا مفردات لعب، لا «نموذج توضيحي» إلا على
  ضربات العرض (III + IV).
- القياس: `copy-lint --strict` → 430 ملف، 0 مخالفة 0 تحذير. typecheck + eslint نظيفان.
- ما لم يُقَس: انتشار كل ضربة في سطح T0 والتصويري (B-3/B-4).

### 7.7 T0 twin (B-3)
- `twin/T0Twin.tsx`: لوحة `T0TwinPanel` (شكل+figcaption يمين→يسار، alt هادئ، شارة نموذج، اختيار محطات بلوحة
  المفاتيح لتمثيل الفصل الثالث) + `T0TwinStrip` (24 شكلًا، يقبل SSR).
- الربط: `ExperienceShell.tsx` فرع T0 يُبقي الشفرة `exp-twin-panel` (اختبار التدهور يوثّقها) ويزيد
  اللوحة المصوّرة بعدها — بلا أي تغيير في تأكيد. اختبارا الوحدة: توين 6 + SSR 1.
- الميزانية: دُفعت بالشبكة الصحيحة للأحداث (إحداثيات الفن المولّد أعداد صحيحة) — البندل 875.7/878.
- القياس: CLS على T0 عبر PerformanceObserver = 0.0069 (≤ 0.1) · axe (subset) = 0. اللقطة:
  `/home/rh2011/ulara-evidence/r397/B/t0-panel.png`.

### 7.8 Story + a11y tests (B-4)
- الوحدة (`experience-art-story`): 24 ضربة وتوزيع الأفعال (2·6·3·5·6·2)، ترتيب RTL (معاملات تصاعدية
  ثم أفعال غير متناقصة)، دوران Act II (طالب·أستاذ·مؤسسة)، H1..D1 كلها مُنهاة (T3 يشارك ضربة
  المقلوبة مع H4)، كل ضربة حالة بايبل حقيقية، قانون الكتابة (لا «!»، لا أرقام مختلطة، alt غير فارغ)،
  العرضات الـ11 في III+IV فقط. 7/7 مع توين 6 + SSR 1 + شخصيات 8.
- e2e (`r397-experience-story`): اللوحة تلتزم ترتيب القصة الحي (Act0→Act I)، منتقي Act III بلوحة
  المفاتيح (Enter/أسهم/Backspace)، دوران الأدوار الثلاثة، CLS ≤ 0.1، بلا overflow أفقي. 3/3.
- ما لم يُقَس: المشاهدة البصرية الكاملة للفصول الـ24 في T2 (بانتظار A-1 SwiftShader)، Lighthouse
  للواجهة (عند القائد).

### 7.9 B-5 — صفحات الأخطاء لوحات حبر (2026-12-06)
- المقعد: أربع لوحات حبر إجرائية (`InkPlate` + `generated-errors.ts` مولّدة بـ
  `scripts/art/ink-world/generate-errors.mjs`، بذرة 20261206): 404 طالبة تائهة بين الأوراق ·
  403 عميد يغلق بوابة · 500 أستاذ يبحث تحت المصباح · maintenance ثلاثة يرتبون المكتب —
  إطار محفور مُذبذب (Perlin-seeded)، تظليل تخطيطي، ختم ذهبي، و**النباتات البرونزية الراتنجية**:
  غصنان محفوران على مقعد الذهب (`--gold-ink`) يحيطان خط الأرض (2 لكل لوحة).
- التثبيت: قطع mk-ill الأربع (`not-found`/`forbidden`/`error-generic`/`server-waking`) تُوجَّه
  إلى `InkPlate` (−221/+65 سطر في pieces + NotFoundPage + errors.css). اللوحة ثابتة 400:260
  (CLS-safe)، تزيينية افتراضيًا (aria-hidden) أو role=img عبر `title`. الألوان كلها توكنز
  (`--text`/`--gold-ink`)، forced-colors مغطّى. العنوان يركب `--fs-app-h1` (لا سلّم العرض) —
  العنوان + اللوحة + CTAs داخل طيّة 900px.
- القياس (B-5، فعلًا مُقاس): الوحدة `ink-errors.test.tsx` **5/5** (قائمة اللوحات 11 + تحديد
  الشخصيات، تحديد المولّد byte-identical، نسبة 400:260، النباتات 2×4 لوحات، title→role=img) +
  `MK-illustration`/`Illustration`/`States-illustration` **43/43** (لم تُوَهْن؛ أسماء mk-ill كما هي).
  e2e `r397-error-plates.e2e.ts` **8/8** (4 أوراق × [داخل الطية + CLS ≤ 0.05])،
  workers=1 وworkers=2 كلاهما أخضر (تعثّر تنافسي واحد تحت ضغط بناء متزامن — إعادة التشغيل خضراء).
  البوابات: colors --strict · raw-css --strict · icons · motion-tokens · tsc كلها PASS.
  البندل بعد البناء: **877.4/878 KB gz** (دخول 46.7/92 · pdf 93.5/110) — PASS دون رفع السقف.
- ما لم يُقَس: اللقطات البصرية للوحات الأربع في المتصفح (تُلتقط في B-6/B-7 sweep)، WebKit (RESIDUAL).
