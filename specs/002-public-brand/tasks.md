# Tasks — Public Site + Brand (Lane 2)

Format `[ID] [P?] [Story] Description`. Tick with commit SHA. A task is done only when
its visible result is verified (build + sweep + fresh-eyes where noted).

## P0 — Base + evidence

- [x] T0.1 Contract file `frontend/src/styles/tokens/world-contract.css` byte-for-byte,
      imported from `styles/landing.css` (entry `styles/landing/world.css` created).
      — `03484e6c`
- [x] T0.2 Spec Kit initialized; `.specify/` + `.claude/` excluded via
      `.git/info/exclude`; constitution/spec/clarify/plan committed. — this commit
- [x] T0.3 REFERENCE-NOTES — `bc7b538b`.md: measured systems of the 6 references (390/1440, computed
      CSS, easing/durations, section joins) → mapped to contract tokens.
- [x] T0.4 CENSUS — `bc7b538b`.md: every lane-2 page × {390,768,1440} × {light,dark} baseline defects.
- [x] T0.5 tasks.md complete — `5d58118b` (this file) + checklist.md.

## P1 — Landing rebuild (US1)

- [x] T1.1 `styles/landing/world.css` foundation — `9e2733cc`: ground system, section joins,
      typography, w2- primitives (btn/chip/card), press recipe, focus ring, dark theme.
- [x] T1.2 `WorldLanding` shell — `9e2733cc` + WorldPublicHeader (wordmark, section nav, «ابدأ» +
      «تسجيل الدخول», menu sheet sections-only) + skip link + a11y landmarks.
- [x] T1.3 Statement hero — `9e2733cc`: one Arabic sentence, primary CTA, original shape art,
      dark-friendly, no photo dependency, LCP-safe.
- [x] T1.4 Product-window previews — `9e2733cc`: window/device frame components rendering student
      dashboard, course, exam, teacher grading, admin stats from fixtures; lazy below
      fold; tabbed on phone; «بيانات تجريبية» label.
- [x] T1.5 Three-pillar section — `9e2733cc` (Minerva-style) + journey story band
      «كيف تعمل أُلارا» (scroll reveals, transform/opacity only).
- [x] T1.6 Programme/college cards — `9e2733cc` with chips (real faculties/courses from repo data),
      question-led FAQ (accordion, keyboard a11y), closing CTA band.
- [x] T1.7 Footer — `9e2733cc`: full sitemap (public routes), login ghost, register primary —
      completing the 5+5 funnel contract.
- [x] T1.8 LandingPage.tsx rewired — `9e2733cc` to WorldLanding; andrew bands retired from `/`;
      funnel test re-pinned to w2 selectors (behaviour counts preserved); vitest green.
- [ ] T1.9 Phone behaviour: sticky CTA respecting safe areas, native scroll, reveals
      never scroll-stop-gated; 280–2560 + 200 % text sweep clean.

## P2 — Illustration + pattern library (US2)

- [ ] T2.1 Flat-shape art system in `--w-shape-*` (hero compositions, dividers,
      pattern fills, spot illustrations) as React components under
      `components/illustrations/` — export names preserved for lane 3.
- [ ] T2.2 Empty-state and error-state scenes wired into public pages.
- [ ] T2.3 PlatesPage recomposed to exhibit the new system.

## P3 — Public pages on shared templates (US2)

- [ ] T3.1 `styles/world.css` + WorldPublicHeader/Footer shared grammar; PublicShell
      retired from guest routes.
- [ ] T3.2 PublicPages (about/help/contact) recomposed on Article/Hub templates.
- [ ] T3.3 campus + capabilities recomposed (Showcase/Focus templates).
- [ ] T3.4 colleges family (index/detail/leaderboard) recomposed (Hub/Detail).
- [ ] T3.5 vision + legal recomposed (Article template, legal reading surface).
- [ ] T3.6 AppDownloadPage recomposed (device preview, QR-free, store-free honesty).
- [ ] T3.7 BrandPage recomposed to document the world system.

## P4 — Auth & onboarding (US3)

- [ ] T4.1 AuthPage: calm focus layout, illustrated side panel on desktop, perfected
      form grammar (labels above, inline errors, autofill tokens, ≥16 px, focus ring).
- [ ] T4.2 RegisterPage: same grammar, multi-step kept behaviour-identical.
- [ ] T4.3 onboarding components polish (in-lane files only).

## P5 — Edge pages (US4)

- [ ] T5.1 404/403/500/maintenance + offline: illustrated scenes, one clear action,
      way-back links preserved (home/colleges/login).

## P6 — Brand assets (US5)

- [ ] T6.1 OG/social images per page family (original, Arabic, light) via scripts/art.
- [ ] T6.2 favicons/app icon sources verified; public/ image weights (AVIF/WebP,
      srcset) audited and optimized.
- [ ] T6.3 Logo lockups documented on BrandPage.

## P7 — Convergence

- [ ] T7.1 Lighthouse + LCP/CLS/jank measurements recorded (4× throttle touch swipe).
- [ ] T7.2 Full sweep 280→2560 × light/dark × RTL × 200 % text; defects fixed.
- [ ] T7.3 Fresh-eyes review round 1 ≥ 9/10 every family; fix list applied.
- [ ] T7.4 Fresh-eyes review round 2 ≥ 9/10 every family.
- [ ] T7.5 GATE-NOTES.md + REQUESTS.md + FINAL.md (marker WORLD-LANE2-FINAL) written.
- [ ] T7.6 Converge report: Converged. One ready PR opened. STOP.
