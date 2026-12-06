# Feature: 001-web-appearance-total (task W)

**Branch**: web/appearance-total | **Date**: 2026-12-05 | **Input**: the owner's W brief
**Goal**: every visible and felt thing on the ULARA web app — one branch, Spec Kit backbone, one PR. Progress = a person notices the change within one second on a phone and on a desktop.

## Measured starting point (W0, on current main 29c8f9ee)
- r394 control register + stop grammar are ON main (verified: `--motion-duration-control` in tokens.css, `w369-hero-stop` markup, contract test present). Phases W2/W5 below = verify + extend, not redo.
- Known standing red: landing scroll p95 ≈ 50 ms at 4× CPU throttle vs the r387 budget ≤ 24 ms (inherited, documented; must not worsen; improvement is a target, not a blocker).

## User stories (acceptance = numbers + visible delta; FR = functional requirement)

### US1 — Loading experience (W1)
FR-1.1 One branded loading language: intro/splash, route fallbacks, skeletons, suspense, image placeholders — no layout jump, no flash of wrong theme, skip logic respected.
**Acceptance**: skeleton geometry = final content geometry (zero CLS from loading states measured by delta tooling's layout-shift log); splash exit is compositor-only (transform/opacity); perceived LCP on the 5 key routes improves or holds (web-vitals probe); reduced-motion: splash fades instantly.

### US2 — Scroll & touch on phones (W2)
FR-2.1 No pop-in-on-stop anywhere; reveals are compositor-only; scroll-driven `animation-timeline: view()` with @supports fallback; Lenis off on coarse pointers; tap response immediate (`:active`, no 300ms); `touch-action`/`overscroll-behavior` correct; sticky bars respect safe areas + `dvh/svh`; keyboard overlap solved on forms; no hover-only states on touch.
**Acceptance**: pop-in detector 0 events on landing + 6 role shells + guest pages; frame p95 and >50ms/1000px ≤ inherited budgets (never worsened); tap-first audit 0 hover-only controls on touch widths.

### US3 — Grounds, patterns, shapes (W3)
FR-3.1 One seamless ground system across pages and themes: no cut edges, no seams, no clipped shapes 280→2560px; one ornament vocabulary with explicit enter/leave rules (scroll-bound, compositor-only); original art only.
**Acceptance**: seam-audit 0 over-budget joins on the audited routes; clip-audit 0; both themes pass color-mix token resolution.

### US4 — Public pages & landing composition (W4)
FR-4.1 Every public route recomposed: section rhythm, hero, continuity, scroll-stop first/last, CTAs.
**Acceptance**: delta % perceptible (>0.5% pixels changed on ≥1 viewport per route) on all 10 guest routes + landing, both themes; overlap audit 0.

### US5 — Controls (W5)
FR-5.1 One control family (buttons/links/inputs/selects/checkboxes/toggles/segmented/chips/tabs) with complete states (hover/press/focus/loading/disabled/success), tactile on touch.
**Acceptance**: transition-audit 0 uncovered offenders on the full sample; contract test r394 stays green; state-machine review on the 5 most-used widgets.

### US6 — Colour & typography (W6)
FR-6.1 AA table green both themes (better-colors); Arabic typography pass (leading, measure, numerals via the one formatter, no italics/letter-spacing on Arabic); icon family consistency.
**Acceptance**: contrast table 0 AA failures; numerals audit: 0 Latin-digit leaks in shipped UI copy; icon census 100% duotone family on audited surfaces.

### US7 — Imagery & art (W7)
FR-7.1 Hero/section illustrations, avatars, placeholders (tint/blur-up), responsive images, OG per page family, favicons, empty/error art (mascot allowed here only).
**Acceptance**: every image route has width/height + alt; OG image per family resolves 1200×630; LCP image preloaded on the 5 key routes.

### US8 — Navigation & transitions (W8)
FR-8.1 Top/side/bottom bars, More sheet, command palette, page transitions, back/forward scroll restoration, focus management.
**Acceptance**: page-transition probe: focus lands on main heading after route change; scroll restoration on back for the 6 role shells; palette opens/closes with keyboard only.

### US9 — Data entry & display (W9)
FR-9.1 Forms (labels, help, errors, autofill, ≥16px inputs), tables→cards on phones, lists, modals/sheets/toasts/tooltips, calm chart language.
**Acceptance**: axe 0 serious on form-heavy routes; every table has a ≤768px card or scroll pattern; toast/tootip reduced-motion equivalents.

### US10 — Product surfaces (W10)
FR-10.1 student, teacher, admin, quality, owner, institution — per family: north-star six lines → before review → recompose (first screen = work area) → state machine on stateful widgets → shoot.mjs loop → independent fresh review ≥9/10.
**Acceptance**: reviewer score ≥9/10 per family recorded in docs/appearance/IMPECCABLE/; stress fixtures pass.

### US11 — Edge pages (W11)
FR-11.1 404/500/offline/maintenance/permission/empty/search-empty; print/PDF/certificates.
**Acceptance**: each edge route composed (mascot allowed), RTL + dark correct, delta visible vs main; print stylesheet renders certificates without chrome.

### US12 — Performance as appearance (W12)
FR-12.1 LCP/CLS/INP budgets, font loading (no FOUT jump), image weight, bundle ceiling, Lighthouse numbers recorded.
**Acceptance**: LCP ≤2.5s, CLS ≤0.1, INP ≤200ms on emulated phone (web-vitals probe) or documented delta with reason; fonts: `font-display: swap` + metrics-matched fallback (zero heading jump measured).

### US13 — A11y/RTL/forced-colors/reduced-motion/200% sweep (W13)
FR-13.1 Full sweep at 280→2560, both themes, RTL, 200% text, forced-colors.
**Acceptance**: second census vs W0: 0 new critical; axe 0 serious; 200% text: no clipped diacritics/truncation on the audited routes.

### US14 — Convergence (W14)
FR-14.1 tasks.md 0 unchecked; analyze 0 critical; converge = Converged; DESIGN.md additions appended; FINAL.md with marker WEB-APPEARANCE-FINAL.

## Constraints
- Gates listed in the constitution are law; no detector loosening.
- docs/ is near its size cap: concise docs only; bulky evidence stays out of git.
- No backend/api/mobile changes; no new dependencies without bundle accounting.
