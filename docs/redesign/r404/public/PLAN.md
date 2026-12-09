# r404 — THE PUBLIC FACE (scope: public) — wave plan

Judge = pixels. Every wave must clear the visual-delta gate (≥15% structural change, hero ≥35%)
on 1440×900 **and** 390×844, light + dark, via `scripts/art/r404/`.

| # | Wave | Screens | The visible target (what a person notices in 5 s) |
|---|------|---------|---------------------------------------------------|
| W1 | Landing hero reborn | `/` | Full-viewport illustrated university world: giant sky layers (sun arc, hills, dotted orbit) with pointer+scroll parallax; four floating product cards (mastery ring «٢٠ محطة», lecture card, schedule chip, result notification) with ambient float; Jomhuria monumental headline with self-drawing amber underline; bigger magnetic CTAs; count-up stat strip; frosted header. |
| W2 | Pinned storytelling | `/` (journey band) | Three sticky chapters (طالب/أستاذ/مؤسسة): a cluttered, tilted composition relaxes into a clean one as you scroll; each chapter carries a real product skin (المسار/المصفوفة/الواجبات) — verified in-code. Role tabs swap via view-transition. |
| W3 | Features, demo, FAQ, footer | `/` | Bento grid with cursor spotlight + micro-demos; 4-step clickable product tour; animated-height FAQ with plus→minus; mega footer with giant wordmark + magnetic back-to-top. |
| W4 | Public pages family | about/help/contact/app/universities/vision/competitions/capabilities/campus/colleges/legal×6 | Editorial template: monumental page hero (big numeral + title + art), sticky scroll-spy TOC, FAQ search with highlight, floating-label contact form with success animation, phone mock on /app, cross-page view transitions. |
| W5 | Auth family | /auth, register, forgot, reset | Split layout with animated world panel; animated focus rings, password strength meter, loading→check morph on submit; demo-accounts popover fixed for 390 fold; flawless 360–430. |
| W6 | System pages + brand | 403/404/500/maintenance, favicon, OG/PWA, Resend templates | Illustrated error scenes with one accent cluster + two CTAs; SVG favicon + maskable icons + theme-color; OG/Twitter 1200×630 generated from SVG scenes; email templates re-skinned (600px tables, rtl, bulletproof buttons). |
| W7 | Finish | everything above | Dark parity sweep, 360→1920 captures, reduced-motion twins, LCP/CLS on `/`, 2× detail pass, fix the 10 weakest screens. |

## Tools (built, step 0)
`scripts/art/r404/shoot.mjs` · `visual-delta.mjs` · `visual-smoke.mjs` · `motion-strip.mjs`
Baselines: `/home/z/my-project/art/r404/before` (25 screens × 1440/390 × light/dark = 100 PNG).

## Contracts that pin the landing (must survive every wave)
- `tests/unit/landing-funnel.test.tsx`: exactly 5 `ROUTES.authRegister` + 5 `ROUTES.auth` across
  LandingPage/WorldPublicHeader/WorldPublicFooter/Hero/Journey/Institutions/Faq.
- `tests/e2e/guest-landing.e2e.ts`: `h1.w2-hero-title` aria-label «جامعتك كلّها في مسارٍ واحد.», two
  `.w2-hero-line` (first «جامعتك», last «مسار»), `.w2-lede` contains «في نظامٍ واحد هادئ»,
  `footer.w2-footer`, `.w2-wordmark`.
- Truthful copy only: fixture numbers stay labelled «بيانات تجريبية»; «٢٠ محطة إتقان» is real
  (TasteUI's 20 stations). No invented partners/numbers.
