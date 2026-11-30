# r382 — SECURITY (lead re-run, 2026-11-30)

Raw log: `evidence/security/security-raw.log`, gitleaks JSON in `/tmp/gl.json` (session scratch, not committed).

## Instrument results (measured this session)

| tool | scope | result |
|---|---|---|
| `npm audit` root (full) | package-lock.json | 2 critical, 4 high, 4 moderate, 0 low — **identical set to r380**: vitest 2.x chain (`tinypool` 9.5, `@vitest/mocker`, `vitest` 9.8) + vite 5.4.21 (dev) + s3rver → busboy/dicer/fast-xml-parser (local storage emulator only). Fix path stays **vite 8.4.0 + vitest 5.1.2** (majors) |
| `npm audit --omit=dev` / apps/mobile | both trees | root prod 0; mobile 27 moderate 0 high/critical (Jest 30 / typescript-eslint chains, build tooling) |
| `osv-scanner 2.7.1` | both lockfiles | same set as npm audit (vitest/tinypool/vite/esbuild dev; dicer/fast-xml-parser via s3rver) — nothing new on a runtime path |
| `semgrep 1.187.0` (p/javascript, p/typescript, p/nodejs) | backend/src + frontend/src + apps/mobile/src | **no findings printed** (quiet mode; matches r380's 0 findings/749 files) |
| `gitleaks 8.30.1` | 1028 commits, 7.14 GB | 1586 hits, triaged: **no real credential**. Classes: (1) local harness state `.mimosa/` (~360, 0 tracked files — local scan also sweeps untracked worktree files); (2) archived reference HTML JWT-shaped blobs in `docs/redesign/r350/reference/` (known FP); (3) test fixtures + password alphabet (`bulk-import.ts:208`, known FP) + `copy-lint.mjs:124` CSS token (known FP); (4) doc entropy hits (r369 PLAN/LEDGER). Only ONE hit in runtime `src/` (the password alphabet). CI "Secrets (gitleaks)" job is the record and was green on c2736469 |
| Production headers (`curl -sI https://ulara.vercel.app/`) | live, 2026-11-30T18:52Z | CSP present incl. `frame-ancestors 'self'` + `form-action 'self'` (r381), `Permissions-Policy` present, HSTS 1y + includeSubDomains, `X-Frame-Options: SAMEORIGIN`, `referrer-policy: no-referrer`. `/status`: `db.ok: true`, `buildId: c2736469`, `latestAppVersion: "1.0.0"` |

## CSP decision (ADR note, brief L4)

`style-src 'unsafe-inline'` **remains**, deliberately: the app renders hundreds of React inline `style={}` props, so removing it without a full style migration would break rendering. A nonce/style migration is a multi-file refactor (all 437 source style-prop matches) with regression risk across every sheet — not compatible with "implement only if all gates stay green and it is not risky". Recorded as the standing decision; revisit in a dedicated style-migration round with the sweep belt proving each step. `Permissions-Policy` + `frame-ancestors`/`form-action` stay live, pinned by `deploy-ops.test.ts`.

## Security posture notes

- Dev-toolchain advisories (vite/vitest) are developer-machine exposure only; the production bundle (Vercel static + Express handler) carries none — same triage as r380, unchanged since.
- `s3rver` advisories (busboy/dicer/fast-xml-parser) are upstream-unfixed (s3rver 2.2.9 latest); local storage emulator only; production driver is `postgres`.
- No new secret entered the tree this round (zero-trace + gitleaks CI green on every push).
