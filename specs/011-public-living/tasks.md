# Tasks — 011-public-living (lane 2, LIFE round) — CONVERGED

Format `[ID] [P?] [Story] Description`. Tick with commit SHA; done = verified.
Status: **0 unchecked · Converged**.

## P0 — Base
- [x] T0.1 LIFE CONTRACT v1 byte-for-byte (programmatic extraction): `tokens/life-contract.css`,
      `lib/life/life.ts`, `lib/life/useLife.ts`; imports wired after world-contract in
      `landing.css`, `world-pages.css`, `auth/world-auth.css`, `illustrations.css`. — `2944497e`
- [x] T0.2 CENSUS.md (motion census + pinned-grammar boundaries). — `2944497e`
- [x] T0.3 Spec Kit: spec/clarify/plan/checklist/tasks. — `2944497e`

## P1 — Landing scroll story (US1)
- [x] T1.1 Reveal engine on springs; stagger rides `--life-stagger`; grammar preserved. — `e1ba83dd`
- [x] T1.2 Hero kinetic headline (word-level, Intl.Segmenter, aria-safe) + magnetic CTA
      (fine pointers) + text-wrap balance (round-2 fix `099b7804`). — `e1ba83dd`
- [x] T1.3 Hero art depth layers (3 × desynced drift 26/19/14s) + pointer parallax
      ≤ `--life-parallax-near`, IO/visibility gated `data-life-on`, RM static. — `e1ba83dd`
- [x] T1.4 Product windows LIVE: term ring (45%), course fill 62% + lecture play, exam
      timer breathe, pending grade count-up + lively stamp, admin toast loop; count-ups on
      fixture numbers only; hand-off v2 = shell holds, blocks stagger (`099b7804`). — `e1ba83dd`
- [x] T1.5 Hand-offs: seams enter by the one reveal rule; journey ribbon draw; FAQ accordion
      + icon on springs; sticky CTA snappy; skip-arrow 3 bobs then rests. — `e1ba83dd`

## P2 — Illustrations with life (US2)
- [x] T2.1 data-life hooks over all 16 mk-ill pieces (1–3 parts each), verbs keyed
      `[data-mk-ill][data-life]`, kit IO gate in Illustration.tsx, RM = finished pose. — `df106757`
- [x] T2.2 Empty-state scenes lean toward their CTA on hover/focus-within (direction-aware). — `df106757`

## P3 — Living patterns (US3)
- [x] T3.1 /plates «الأنماط الحية»: cursor-reactive dot field (ONE CSS custom-property
      mask), drift divider (draw-once + breathe), seamless-ground sample — specs printed;
      cold-load reflow killed (inline-size seat + OG width/height). — `3272b80e`, `87f86336`

## P4 — Brand + app page (US4)
- [x] T4.1 BrandPage motion exhibit: three springs race live via the WAAPI engine + ambient
      band + magnetic CTA + inline token docs. — `3272b80e`
- [x] T4.2 AppDownloadPage phone mockup playing the real student flow (pure HTML/CSS,
      looped, RM static dashboard); section bars renumbered 1..8. — `3272b80e`

## P5 — Auth + register calm life (US5)
- [x] T5.1 AuthPage: card arrival, label wake, ring bloom, ONE gentle nudge, rising errors,
      demo rows stagger; keyboard/autocomplete contracts untouched. — `9a3e3aa3`
- [x] T5.2 RegisterPage: directional step slides (`data-dir`), step dots snappy. — `9a3e3aa3`
- [x] T5.3 Forgot/Reset inherit the form life (shared auth-input/submit/summary seats). — `9a3e3aa3`

## P6 — Content pages (US6)
- [x] T6.1 PublicShell arms the reveal engine (late-mount safe); p369 pending→in re-curved
      to the gentle spring; PageHead below-fold reveals; about/help/contact + vision +
      colleges guest CTA seats. — `9a3e3aa3`, `b0218967`

## P7 — Edge pages (US7)
- [x] T7.1 404/403/500/maintenance: sheet arrives once, scene children stagger, art leans
      toward the CTA (styles/brand/edge-life.css; import-path fix `9d7f6058`). — `b0218967`

## P8 — Performance, review, convergence (US8)
- [x] T8.1 Budgets: landing added JS **+1.7 KB gz** (≪25 KB); CSS **+2.9 KB gz** eager /
      +1.3 KB auth chunk / +1.0 KB brand chunk; CLS risk measured & killed (plates
      910→1200px cold reflow → stable); full suite **3314/3314**; build green; gates PASS.
      — `87f86336`
- [x] T8.2 MOTION-NOTES.md + DECISIONS.md + SKILLS-USED.md + GATE-NOTES.md + REQUESTS.md. — this commit
- [x] T8.3 LIFE.md: all three tiers per surface (legal = response-only, because). — this commit
- [x] T8.4 Fresh-eyes review: 5 rounds, final gate **all dimensions ≥9/10** (last 8.5
      cleared by t=0 capture; round-1 "dark" defect disproven with measured #141126). — this commit
- [x] T8.5 FINAL.md + PR opened; converge. — this commit
