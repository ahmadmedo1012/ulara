# tests/quality — 2026-12-11 DeepAI web-experience overhaul (r415)

Independent suites added by the DeepAI lead lane; they do not replace the
existing audit/e2e/pixel trees and never touch their baselines.

| dir | owner | what it holds |
|---|---|---|
| `shared/` | lead | `perf-measure.mjs` lab probe (LCP / CLS / long tasks / INP proxy / JS weight) + evidence JSON |
| `visual/` | subagent A | visual regression suites + screenshot evidence |
| `ux/` | subagent B | interaction, keyboard, a11y (WCAG 2.2 AA) and journey suites |

## Running

```bash
cd frontend

# vitest-collected suites (tests/quality/**/*.test.{ts,tsx} are picked up
# by the default vitest include pattern tests/**/*.{test,spec}.{ts,tsx}):
TZ=UTC npx vitest run tests/quality

# lab performance probe against a built app served by `vite preview`
npm run build            # frontend-only build; no DB needed
npx vite preview --port 5390 --strictPort &
node tests/quality/shared/perf-measure.mjs http://localhost:5390 / /auth /nope
```

Playwright-browser-based suites inside `visual/`/`ux/` follow the repo's
existing Playwright conventions (`frontend/tests/e2e/**` style) and run with
the project's installed Playwright (browsers in `~/.cache/ms-playwright`).
Pixel baselines are NOT regenerated here — the authorized CI workflow owns
them.

## Ground rules (from AGENTS.md)

- Tokens only; no raw colors/radii/spacing/motion outside the token sheets.
- Never weaken an existing test, ceiling or ratchet.
- E2E and contract tests are law — reconcile markup, never the test.
