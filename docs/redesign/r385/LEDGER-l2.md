# r385 LEDGER — L2 Public site (one line per push + NEXT:)

Lane: landing/nav/footer/about/help/contact/app/legal/colleges/campus/capabilities/vision/competitions/404/auth.
Owned: `frontend/src/pages/LandingPage.tsx`, `PublicPages.tsx`, `pages/{campus,capabilities,colleges,community,competitions,legal,vision}/**`,
`AuthPage.tsx`, `RegisterPage.tsx`, `AppDownloadPage.tsx`, `NotFoundPage.tsx`, `MaintenancePage.tsx`,
`components/landing/**`, `styles/landing/**`. Preview: `vite preview --port 4174 --strictPort` (@ http://localhost:4174).
| # | push | NEXT: |
|---|---|---|
| 0 | start: worktree wip/r385-l2 @ edba29f1, mandatory craft reading done, preview built+served on 4174, detect --slice 0/0 P0/P1 (28 cells, P2 density only), sweep --full --lane PUBLIC (336 cells) running | adjudicate hero-float + stage-pill from live measurement, then fix by pattern |
| 1 | `1acf2c7c` reflow: /app file-facts rail clamped+stacked+notes wrapped (`.p369-rail/-row/-value min-inline-size:0`, `.lg-pending`→prose in rail, ≤340 stack) — the 64-hex SHA row was a 362px box painting 147px off-viewport at 280 (grid-minimum chain; sweep missed it under `.w369` clip) — verified /app 280/320/360/390/1440/1920 ×2 themes badCount 0, detect slice 0/0/0, typecheck 0, zero-trace PASS, legal+AuthPage vitest 98/98 |
| 2 | `e899b66b` overlap: hero-float anchor -14%→-8% + retire ≤900 with the stacked hero (straddle never existed stacked: 0px phone overlap + 26-30px off-viewport at 761/900; at 1024 overhang 52px vs 41px gutter; at 1440 floats measured x=32 w=195 INSIDE — brief's 1426/1648 right-crossing not reproduced both themes) — verified 280/390/761/900 hidden, 901/1024/1440/1920 x≥10 overlap 135–170px, detect slice 0/0/0, typecheck 0, zero-trace PASS, decor+cohesion vitest 26/26 | NEXT: stage pill (measured 23px stale-off the active item on cold load; transition targets transform but the property is translate) |
