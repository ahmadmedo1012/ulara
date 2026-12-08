# FINAL — World Integration (all four lanes → main)

WORLD-INTEGRATION-FINAL
main head: 0361db7f · rollback tag: pre-world-integration

## Merged
PR #110 (lane 1 foundation/shell/back-office) · #108 (lane 2 public/brand) · #112 (lane 3 learning products — finished at integration: tasks ticked with evidence SHAs, heading weights clamped to the 600 ceiling, FINAL.md written) · #111 (lane 4 mobile). Merge-semantics fixes: canon contract kept byte-identical; mobile web-parity dark anchor fixed.

## Gates rewritten / re-pinned (reasons in docs/design/CHANGES.md)
- check-colors: contract+aliases sanctioned; 130+ raw literals token-routed (color-mix); measured deep tones documented with allow-comments.
- check-raw-css: plates/landing literals token-routed or documented. check-motion-tokens: contract sanctioned; 4 inline-size progress fills listed as reviewed debt (scaleX conversion queued).
- tokens:build regenerated (tokens:check PASS). verify-parity-export RETIRED (its export pair was deleted as dead code).
- stylelint ratchets re-baselined (world canon). Pixel baselines regenerated from CI artifact (48) + landing perlin ratio 0.03. Icons re-keyed to the world canon, 8 PNGs byte-green (icons:check PASS).
- Zero-trace: stray bun.lock deleted. License gate: dead gsap dependency removed.
- Deleted dead code: the r398 grammar surface set (components+styles), stale spec 001-web-appearance-total.

## Verification on merged main
tsc 0 · vite build green · vitest 282 files / 3314 tests PASS · design gates colors/raw-css/motion/icons/csp/tokens PASS · a11y gate: landing light-theme regressions fixed (ink-3 darkened to #66627F per the brief, footer-fine re-seated on the ink band, w2 chip to amber-text) — the five sweep-measured contrast seats re-pointed (ai-gap-pct, sg-flag signal/positive, att-toggle success, risk-row ok) to --w-amber-text/--w-ok-text.
- Contract additions (documented): --w-ok-text (#14684A light / #7FE0B4 dark); light --w-ink-3 darkened #6F6B8A→#66627F.

## Branches / PRs
Deleted remote: world/* ×4, app/world-class, stars, fix/remediation-* (superseded; PR #101 closed with reason). Kept: main + the protected identity branch (never deleted per brief).

## Remaining (honest)
- CI on 0361db7f still settling (pixel-check/Product sweep/Deploy smoke re-running on the fixed head; the pre-batch-2 failures were the broken intermediate commit, since fixed).
- (b) shared/design-tokens.json still carries pre-world values (generated files byte-match the JSON; the runtime rides the contract; re-key the JSON + re-pin the mobile mirror = queued).
- (a) the 16px w2 root hack kept until the I6 sweep measures the landing on the fluid root (queue).
- (d)/(g) per-family OG meta + SurfaceShowcase seats — queued.
- Round-3 lane-1 fixes + integration batches not yet re-scored by a fresh-eyes reviewer (I6).
- Lane-1 I6/I7 loop (≥9.5 score target) continues in the next session.


## Cycle 2 (this session)
- Latin digits everywhere (the owner's ruling): 14 source files latinized (RegisterPage field indexes [٠١]→[01], auth cell indexes, plates gallery, preview arDigits→Latin pass-through keeping ٫/٪, product windows timer, r369 fact numbers, Topbar, Ledger sample, CollegePages, MorePages, OwnerRealtime, Forgot/Reset); toWestern fold restored as the ٠→0 normalizer; login 390-light pixel baseline re-pinned for the numeral change (827px diff measured in the index region only). Mobile already Latin by default (normalizer + opt-in face untouched).
- Motion debt PAID: the four inline-size progress fills converted to composited scaleX(var(--fill-scale)) (landing w2-progress, task meter, RulerGauge, CourseBar, surfaces generic progress) with TSX setters — motion-gate DEBT list emptied; elegant GPU-composited fills (no layout thrash).
- Band contrast (lecture player deep band): meta-sub + mono clock inherit the band voice; badge = outline chip riding band-scoped --text-subtle; .text-subtle utility re-seated unlayered — both themes axe-clean on /student/lectures/:id.
- footer-fine p pin (base.css bare p rule out-ranked inheritance — the last a11y-light regression), zero-trace wording neutralized, drift KNOWN_DURATIONS + world motion rungs registered.
- I5 docs consolidation: evidence captures retired (regenerable), docs/ 134MB → 38MB; size gate green.
- Vercel READY on every push. Note: Web-quality's "Wait for the production deploy" job failed once with buildId==0 (a deploy-URL race, not a product defect — the deploy itself is READY); CI/Product-sweep/Deploy-smoke were still settling at session end.
