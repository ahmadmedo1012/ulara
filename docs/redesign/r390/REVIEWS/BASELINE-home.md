# BASELINE review — Home `/` (round 0, pre-r390 state)

Reviewer: sub-agent B (independent, no production history). Method: `.agents/skills/
oil-ui/references/reviewer-manual.md` §1 «全新界面与改版评审» (scored) + `better-interface`
/ `better-accessibility` (WCAG 2.2 AA). Judged only on pixels, DOM and behaviour of the
worktree build at `http://localhost:5392/` (vite `--strictPort`, backend :4001, isolated
PG 5439 — pre-r390 tree at `13a7717d`).

Evidence crops: `docs/redesign/r390/EVIDENCE/B-round0/` (file names cited per finding).
Instrument runs (shoot.mjs readability lint + Playwright probe) measured every numeric
claim below; nothing is self-reported.

## Quick checklist (tick order = fix order)

- [问题 1] `/` all sizes/all themes — features marquee `w369-marquee-track` loops forever (6 s cycle) with no pause/stop control → add a pause control or make the strip static (WCAG 2.2.2, Level A).
- [问题 2] `/` sections 02/04 demo cards — `span.w369-chip.w369-chip-amber` renders 14 px text at **4.00:1** («اليوم», «الإتقان الموثَّق») → ≥4.5:1 (WCAG 1.4.3).
- [问题 3] `/` hero + mockup cards — 6 multi-line blocks at line-height **1.26** (e.g. `p.w369-lead`, «يُسلّم الواجب أو يُكمل…») → project floor `max(dsLh, 1.35×fs)` (AGENTS §6).
- [问题 4] `/` scroll pill «القسم N من 6» — label lags the numbered bands (screen shows band «02» while label says «القسم 1»; DOM flips 1→2 only at scrollY≈7000) → label, dots and the visible band number agree at every scroll position.
- [问题 5] `/` whole page — 8 demo-disclaimer strings («نموذج توضيحي» ×6, «عرض توضيحي» ×1, «نموذج تفاعلي» ×1) + box-in-box demo groups (`div.w369-today` 5 nested framed blocks, `div.w369-wallet` 3) → one honest caption per demo at most; flatten nested frames.
- [提升 1] `/` ratio chips — `b` «12 / 30» (`dir:rtl`, flips visually to «30 / 12») vs `.w369-wallet-num` (`dir:ltr`) → one bidi-safe convention (`<bdi>` + «من» phrasing) everywhere.
- [提升 2] `/` entrance — preloader splash → washed reveal: content sits at ~40 % legibility at t≈1.2 s (`home-entrance-1200ms-washed.jpg`) and settles only around 2–4 s → the reveal settles by ≈1.2 s.
- [提升 3] `/` page composition — hero/story bands share right-anchor but band 03 centres its story (`home-sec03-bars-and-centered-band.jpg`) → 2–3 vertical anchor lines total for the page.
- [提升 4] `/` motion — every band enters with the same `w369-stage-in` fade-rise → at least two bands get their own entry choreography (see 动效 below).
- [提升 5] `/` hero 2×2 feature grid — non-interactive rows dressed like links → either make them real anchors to the matching demo bands or drop the link affordance.

## 1. Three-second test & category check (done first)

Shrunk to 480 px and to the text-masked version: the screen reads as a **2026
Arabic-first SaaS-university landing page** — warm paper field, one huge Arabic display
headline with an amber hand-swash, a product phone mockup carrying real-looking academic
data. First glance lands on the headline «جامعةٌ تعمل في نظام واحد» and the dark pill
CTA «أنشئ حسابك الجامعي». Protagonist and primary action are unambiguous in 3 s. **Not**
a generic component-library default; the mockup is product-specific (not swappable to an
unrelated product without lying about the data). No veto triggered: real text is legible
at 100 % at 1440/768/390 in both themes (measured pairs: h1 15.4:1, nav 15.4:1, lead
5.4:1 — all AA), the hero visual is built, not a placeholder.

Category benchmark (B2C/B2SaaS landing): top-of-category heroes of this genre pair one
strong statement + one product artifact + one primary CTA — this hero does exactly that
with Arabic typography as the differentiator. The gaps below are in the second layer
(motion discipline, contract polish), not the skeleton.

## 2. Problems (ranked; max 5)

**问题 1 — MEDIUM (a11y contract, Level A) — features marquee has no pause control.**
Route `/`, all sizes, both themes. `div.w369-marquee-track` runs `w369-marquee-rtl` at a
6 s cycle and never stops (probe: still running at t+4.5 s; no button in the band). The
strip carries real content («مقرّرات ومحاضرات · واجبات واختبارات · مصفوفة إتقان …»).
Suspected cause: the ticker band was styled without a `prefers-reduced-motion`-free
pause affordance. Acceptance: a visible pause/stop control, or the strip becomes static
under `prefers-reduced-motion` too (currently it animates in normal mode without pause,
which is the 2.2.2 failure regardless of the reduced-motion guard elsewhere).

**问题 2 — MEDIUM (contrast, WCAG 1.4.3) — amber chip text fails AA at 4.00:1.**
`span.w369-chip.w369-chip-amber` at 14 px: measured **4.00:1** («اليوم» in
`div.w369-today`; «الإتقان الموثَّق» in `div.w369-wallet`) — instrument-measured in
five of the six sweep crops (e.g. `home-sec04-certificates-ratio-chip.jpg`). One root
cause: the chip's amber-on-paper pair. Acceptance: ≥4.5:1 for the chip text at its
rendered size (darken the text or the chip surface — via a section-scoped var per
AGENTS §6, not by mutating the global token).

**问题 3 — MEDIUM (typography contract) — multi-line body at 1.26 line-height.**
Six blocks, e.g. `p.w369-lead` («المقرّرات والمحاضرات والتقييم…») and the mockup
spans («يُسلّم الواجب أو يُكمل ا…») — measured 1.26 against the project's own Arabic
floor `max(dsLh, 1.35×fs)`. Visible as cramped Arabic ascender/descender stacking in
`home-1440-light-settled.jpg` at 200 %. Acceptance: every multi-line Arabic block
measures ≥ its floor; lint category «多行正文行高过紧» reaches 0.

**问题 4 — MEDIUM (state consistency) — scroll pill label lags the band numbering.**
The fixed pill («اتبع الأقسام · القسم 1 من 6», bottom-left) still says «القسم 1» while
band «02» is on screen (`home-sec02-scroll-narrative-indicator-lag.jpg`); DOM probe:
label text is «القسم 1» through scrollY 4500 and only becomes «القسم 2» near 7000, so
the pill contradicts the big band numerals for roughly one full screen. Suspected
cause: the indicator's scroll thresholds are anchored to different section offsets than
the `w369-band` numerals. Acceptance: pill label + dots + visible band numeral agree at
every scroll offset.

**问题 5 — LOW-MEDIUM (polish/subtraction) — 8 demo disclaimers + boxed-in-boxes.**
«نموذج توضيحي» ×6, «عرض توضيحي» ×1, «نموذج تفاعلي» ×1 scattered through the demos;
`div.w369-today` frames 5 framed blocks inside one frame and `div.w369-wallet` frames 3
(instrument: «用边框分组过多» in every sweep crop). Acceptance: at most one short honest
caption per demo zone; no framed block directly inside another framed block.

## 3. Improvements (精致度 / 设计感 / 动效 — all three addressed)

**提升 1 (精致度) — ratio chips are bidi-inconsistent.** DOM: `<b>12 / 30</b>`
(`dir:rtl` → visually flips to «30 / 12», `home-sec04…` chip area), `.w369-goal-num`
(`dir:rtl`), `.w369-wallet-num` (`dir:ltr` → keeps order). Same concept, two visual
grammars; the flipping one reads as a reversed fraction to number-first readers. Fix
target: one convention (e.g. `12 من 30` or `<bdi dir="ltr">12 / 30</bdi>`) in all three.

**提升 2 (动效/first impression) — entrance settles too slowly.** The sequence is
branded preloader (`home-preloader-200ms.jpg`) → washed content reveal; at t≈1.2 s
real text is at ~40 % effective legibility (`home-entrance-1200ms-washed.jpg`),
settled only at ~2–4 s. The 3-second test barely passes on a warm cache. Target: full
legibility by ≈1.2 s after first paint (shorten the scrim fade; keep the preloader
logo beat if desired).

**提升 3 (设计感) — anchor discipline.** Hero story anchors right (x≈1345), band 02
story anchors right, band 03 centres (`home-sec03-bars-and-centered-band.jpg`), CTA
band centres again. One word per screen composition: hero=«pair», 02=«pair»,
03=«centre» — the page mixes three vertical systems. Target: 2–3 shared anchor lines
top-to-bottom.

**提升 4 (动效) — band entries are one recipe.** Probe: first entry moves 21 elements,
scroll runs 6 parallax layers in the hero and 105 elements page-wide — the scroll
narrative (demo panel advancing with the story) is genuinely category-good. But every
band's entry is the same `w369-stage-in` fade-rise. Target: at least the hero mockup
and one demo band enter differently (e.g. staggered card deal for the task list) so the
motion has a signature beyond the uniform fade. Normal-speed feel: not fully graded —
verified at discrete scroll steps and frame probes, not a full video pass.

**提升 5 (精致度) — hero feature grid.** The 2×2 rows («المقررات والمحاضرات» etc.)
are non-interactive divs dressed with icons and rules; at 390 they become a 4-row list
that reads like a link farm. Target: real anchors to the corresponding demo bands, or
plain text without link dressing.

## 4. Verified-clean items (measured, no finding)

- **Overflow:** `scrollWidth == clientWidth` at 320/390/768/1440, light **and** dark,
  and at 200 % text-zoom proxy (`html{zoom:2}`) at 390/768/1440 (`home-390-zoom200-ok.jpg`).
- **Keyboard/focus:** skip-link is the first stop; 22 stops walked at 1440 and 390 —
  every stop has a visible ring; zero interactive elements below 24 px (all ≥44 px tall).
- **Reduced motion:** with `prefers-reduced-motion: reduce`, zero animations >100 ms
  remain running.
- **Forced-colors:** layout and borders survive; no invisible controls observed
  (sanity pass only).
- **Dark parity:** full — same hierarchy, cream-on-navy headline, amber retained,
  mockups re-toned (`home-1440-dark-settled.jpg`).
- **Demo widgets really work** (manual's demo clause): task rows toggle
  `aria-pressed` true↔false at fixed scroll; «أضف نقطة» advances the mastery matrix
  (40/27/34 → 47/32/39 at fixed scrollY). One click during an in-flight scroll
  choreography was swallowed (not reproducible at rest) — noted in the UX walks as
  friction, not as a defect.
- **Legal footer row:** nine links (r321 contract) + copyright — correct.
- **Onboarding/tour:** «شاهد الجولة · 0:30» opens the story panel with «أكمل القصة»/
  «إغلاق» — works.

## 5. Deviations vs ULARA identity (boundary checklist)

| # | Observation | Route/crop | Verdict |
|---|---|---|---|
| D1 | Amber used for a text link «نسيت كلمة المرور؟» (identity reserves royal `#2540D9`/`#8AA0FF` for links; amber = signal) | `/auth` (`home-register-step1-rolepicker.jpg` family) | deviation — re-colour to royal or record the amendment |
| D2 | Success-green pill «مكتمل» (teacher family) sits outside the four-signal palette (paper/indigo/amber/royal) | `/teacher/*` | deviation-candidate — if `tokens.css` defines a success token this is a brief gap, else a palette leak |
| D3 | Raw Latin strings in the Arabic UI: `span.sidebar-role-code` «FAC», `span.sg-label` «PENDING» | teacher family | deviation (voice/locale) |
| D4 | Mixed numeral systems on one screen: Arabic-Indic «٢ البيانات» stepper + Latin «[01]»/«[02]» cards + Latin-digits elsewhere | `/auth/register` | deviation (typography/consistency) |
| D5 | English placeholder `example@email.com` in an Arabic-labelled field | `/auth` | minor voice deviation |
| — | Warm paper `#FBF6EC` (measured `rgb(251,246,236)`), indigo ink `#1E1A3C` (measured `rgb(30,26,60)`), amber swash signal, 22 px-ish radii, pill CTAs, duotone Lucide icons, calm academic tone, no game vocabulary, Arabic-first RTL | `/` | **compliant** |
| — | Mascot (drop character) appears only in the empty-state clipboard art | `/teacher/assignments` | **compliant** |

## 保留 (don't sand these flat)

- The **scroll-driven demo panels** — the task list checking itself off as the story
  advances (`home-sec02-scroll-narrative-indicator-lag.jpg`) is the page's signature and
  the best thing on it.
- The **amber hand-swash under the second headline line** + heavy Baloo display pairing —
  the one visual gesture that makes the hero unmistakably this product.

## Score

**8 / 10.** Direction is unmistakable, the main flows work (CTA → register stepper,
login → role dashboard, tour panel, interactive demos), no blocking or data-loss issues,
the hero's completion level matches first-tier products of the genre, and the page keeps
its character at 480 px. Docked for: one Level-A a11y contract miss (marquee pause), one
AA contrast fail, the line-height floor breach, and the state/label inconsistencies
(问题 1–5 = the «若干中等问题» of the 8 anchor).

**To reach 9:** clear 问题 1–3 (contract items) and 问题 4–5 (consistency/subtraction),
then raise motion above recipe level (提升 2 + 4): a faster settle and at least one
band entry with its own choreography. No rework/rebuild is indicated — nothing here is
a model-default skeleton.
