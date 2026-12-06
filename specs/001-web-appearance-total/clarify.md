# Clarify — self-answered from evidence (no owner questions)

1. **Base commit?** current origin/main `29c8f9ee` (2026-12-05). Branch pushed immediately at creation.
2. **Overlap with closed PR #100 (r394-flow)?** Verified on main: control register tokens, `--t-clean`, stop-grammar markup/CSS, r394 contract test — all present. W2/W5 phases therefore VERIFY + EXTEND on those foundations; no re-do, no re-land of the closed PR. Branch deleted upstream ⇒ nothing to merge-tree against it; recorded in the PR body.
3. **Reference study reachable?** Attempted via HTTP fetch; if unreachable in-session, fall back to the archived studies under docs/redesign/r369/r370 (00-reference-study) and say so once. The site is never named in the repo (zero-trace).
4. **pixelmatch availability?** The repo's visual suites ship pngjs/pixelmatch-class tooling in frontend node_modules (visual tests exist on main); the delta tool reuses them — no new dependency.
5. **Standing red p95 ≈50 ms vs ≤24 ms budget?** Inherited from r387/r394 measurements. Rule: never worsen; record honestly; improvement work continues in W2 but the budget is not re-pinned silently.
6. **Pixel baselines moved by visible changes?** Regenerate with the repo's own scripts on my branch; every moved file logged with reason in docs/appearance/PIXEL-IMPACT.md.
7. **docs/ size cap** — only concise md + tiny JSON tables; screenshots/JSON dumps stay in /tmp or CI artifacts.
8. **Sub-agents?** Harness supports Agent tool; used for read-only reconnaissance lanes; the producing lanes stay in-session so gates run on real code.
9. **Where do visible wins land first?** Ranked by severity × traffic: W1 loading, W2 touch scroll, W11 edge pages, W3 grounds, W6 typography — while keeping out of the hunks other lanes own (r369.css stop grammar, recipe transition registers).
10. **Arabic-first verification** — every new surface checked at 390px RTL light+dark via the census instrument before its task closes.
