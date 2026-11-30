# r382 — TOOLING inventory (measured 2026-11-30, lead host)

Deterministic tools over reasoning. Versions measured with `--version` on this host.

| tool | version/path | use |
|---|---|---|
| node / npm | v26.13.1 / 12.2.3 | all builds/tests |
| git | 2.56.1 | worktrees, ff push |
| gh | /usr/bin/gh | runs, artifacts, APIs |
| playwright | 1.65.1; browsers cached: chromium-1255, firefox-1572, webkit-2388 | e2e, probes, sweeps |
| @lhci/cli | 0.16.1 (npx) | Lighthouse CI |
| google-chrome | /usr/bin/google-chrome | local Lighthouse cross-check |
| osv-scanner | 2.7.1 (~/.local/bin) | supply chain |
| semgrep | 1.187.0 | static analysis |
| gitleaks | 8.30.1 | secret scan |
| adb | ~/android-sdk/platform-tools | emulator |
| maestro | ~/.maestro/bin | android-smoke flows |
| DeepAI browser (preview_*) | available=false on first probe; `preview_open` to initialise | Vercel/Resend/Neon/Expo/GitHub dashboards |
| deepai-code orchestration | canRunChildTask=true (codex/claudeAgent/deepai) | exactly 2 lane sub-agents |

Not present: k6, autocannon (load harness is `scripts/loadtest/run.mjs`), lhci binary (via npx), eas (forbidden by repo rule).

Lanes: A (web) → `/home/rh2011/wt/r382-web` branch `wip/r382-web`; B (backend+mobile+data) → `/home/rh2011/wt/r382-backend` branch `wip/r382-backend`; lead stays on `main` in the main checkout. Lane agents commit locally and report SHAs; the lead rebases and ff-pushes to `main` (main-only per r382 brief, no PRs, no force-push).
