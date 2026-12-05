# ULARA r397 — Evidence & Decision Ledger (`LEDGER.md`)

> Rule: Never commit secrets, tokens, DB credentials, or large binaries (screenshots/videos/traces live in `~/ulara-evidence/r397/`).

## Base State
- **Base branch:** `origin/main`
- **Base commit:** `aeb444ddd4f4ff6e6e9d4672b493d2ed572ba42f` (`2026-12-05 21:30:37 +0200` — `fix(capture): calendar size flow waits on the tab bar...`)
- **Integration branch:** `design/r397-integration`
- **Worktrees:** `/home/rh2011/wt/r397-integration` (C:5397), `/home/rh2011/wt/r397-A` (A:5398), `/home/rh2011/wt/r397-B` (B:5399)

## P0 Baseline Gate Run (`aeb444dd`)
- `npm run lint`: PASS (exit 0)
- `npm run typecheck`: PASS (exit 0; backend + frontend + tests)
- `npm test`: PASS — 135 passed | 1 skipped (136 files), 2486 passed | 19 skipped (2505 tests)
- `npm run build -w frontend` + `node scripts/check-bundle-size.mjs`: PASS — Total 850.6 KB gz (ceiling 878 KB), Entry 46.9 KB gz (ceiling 92 KB), pdf 93.5 KB gz (ceiling 110 KB)
- `npm run tokens:check`: PASS (10 triads, 43 semantic seats, both themes)
- `bash scripts/check-icons.sh`: PASS
- `bash scripts/check-colors.sh --strict`: PASS (26 inline allow comments)
- `bash scripts/check-raw-css.sh --strict`: PASS (0 violations; 38 documented spacing allows)
- `bash scripts/check-motion-tokens.sh`: PASS
- `bash scripts/check-csp-hash.sh`: PASS
- `node scripts/verify-parity-export.mjs`: PASS (201/201)
- `bash scripts/gates/size-gate.sh`: PASS (`docs/` tracked total = 99,752 KB <= 102,400 KB) — headroom ~2.6 MiB!
- `bash scripts/gates/stylelint-gate.sh`: PASS (`stylelintErrors: 0`, `stylelintWarnings: 87`, `files: 69`, `importantDeclarations: 62`, `rawZIndex: 53`, `rawHex: 24`)
- `bash scripts/brand/logo-gate.sh`: PASS
- `node docs/redesign/r376/copy-lint.mjs`: PASS (399 files, 0 violations, 0 warnings)

## Available Tools & Skills Discovered
- Playwright browsers installed in `~/.cache/ms-playwright`: `chromium-1255`, `firefox-1572`, `webkit-2388`, `ffmpeg-1013`
- Repo skills in `.agents/skills/`: `ui-ux-pro-max`, `impeccable`, `frontend-design`, `better-accessibility`, `better-colors`, `better-interface`, `better-layout`, `better-motion`, `better-typography`, `better-ui`, `better-writing`, `oil-motion-effect`, `oil-ui`, `expo-native-ui`, `expo-overview`, `expo-ui`, `expo-web-to-native`, `react-native-best-practices`, `react-native-skills`, `ulara-repo-ops`, `ulara-integrate`
- Note: `spec-kit` CLI (`specify`) and `impeccable` standalone binary are not invoked as external CLIs; their structured spec-kit artifacts (`constitution.md`, `specify.md`, `plan.md`, `tasks.md`) and `impeccable` / `ui-ux-pro-max` audit methods are executed directly.

## Part 2.1 Authorizations Used
*(Record every ceiling/CSP/baseline/dependency/test change here with measured reason)*
- *(None yet at P0)*
