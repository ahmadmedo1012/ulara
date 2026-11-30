# r379 TOOLING inventory (lead, 2026-11-30)
- Available locally: gh, osv-scanner, gitleaks, trivy, semgrep, adb, ffmpeg, convert(ImageMagick), node_modules/.bin: playwright, vitest, tsc, eslint, vite
- Missing: lighthouse, pa11y, jscpd(gated via npx pinned in CI), knip, madge, depcheck, npm-check-updates, k6, maestro
- Action: install dev-only where useful; never ship as product dep unless justified.
