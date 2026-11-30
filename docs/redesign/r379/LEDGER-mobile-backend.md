# r379 LEDGER — MOBILE+BACKEND (sub-agent B)
## D01 instrument — committed (checkpoint)

- Landed (wsB, uncommitted → committed in checkpoint `type(r379)`):
  - NEW `apps/mobile/src/lib/sessionDiagnostics.ts` — closed reason-code taxonomy (23
    codes), sanitiser (unknown → `session_expired_unknown`, secrets can never leak),
    refresh status/error → reason mappers, AsyncStorage-persisted bounded ring (100,
    merges pre-kill history — survives a process kill), telemetry firehose only for
    logout / kept / hydrate-anomaly.
  - NEW `apps/mobile/src/lib/sessionDiagnostics.test.ts` — 11 tests.
  - `apps/mobile/src/api/client.ts` — `RefreshOutcome` carries `reason`/`status`;
    `onSessionExpired(reason?)`; every tryRefresh outcome recorded (verified /
    no_cookie / 401 / 403 / 5xx / 429 / network / abort / bad_body); ladder
    exhaustion recorded; transient api_401 keeps session + records SESSION_KEPT.
  - `apps/mobile/src/auth/session.ts` — `clearSession(reason?)` is the ONE
    SESSION_LOGOUT record point (before purge, booleans only); explicit logout →
    `user_initiated`; hydrate emits exactly one verdict per cold start
    (restored / cookie_recovered / cookie_missing / no_session / stale_snapshot /
    storage_hang).
  - `apps/mobile/src/hooks/useSessionRecovery.ts` — retry sources tagged
    (`netinfo` / `foreground`).
- Gates at checkpoint (apps/mobile): `tsc --noEmit` PASS (0 errors) ·
  `npx jest src/lib/sessionDiagnostics.test.ts` 11/11 PASS ·
  `src/api/client` 13/13 PASS · `src/auth/session*` 13/13 PASS ·
  eslint (5 touched files) 0 errors, 1 warning (jest.mock import/first, by design).
- HANDOFF.md mirrored verbatim from main checkout (3 lead→B lines now: Expo
  project, mobile `npm audit` batch; lead→A stylelint line is mirrored only).

NEXT: Expo project + push seam (HANDOFF lead→B) — BLOCKED: no EXPO_TOKEN in
this session env (resume env lost the original brief's credentials; `npx
eas-cli whoami` → "Not logged in"); needs owner/lead to export EXPO_TOKEN
(or run `eas init` themselves). Then: backend hardening + releases prep
(see below for what remains of the brief).

## D01 finish (2026-11-30) — DONE (code + checklist)
- Pushed instrument checkpoint: commit `38baf3cf` on origin/main
  (7 files, +690/−23) — jest: sessionDiagnostics 11/11, api/client
  13/13, auth/session* 13/13; tsc 0 errors; eslint 0 errors/1 warning.
- Settings ([04] الدعم) export row «سجل الجلسة (تشخيص)» wired in
  `app/settings.tsx` (Share2 icon, busy guard, `expo-sharing` +
  `expo-file-system` `new File(Paths.cache, …).write(json)` — the same
  pattern as `app/document/[filename].tsx` + `src/api/pdf.ts`).
- `docs/redesign/r379/D01-DEVICE-CHECKLIST.md` — the owner 10-minute
  real-phone pass (6 legs, per-leg expected reason codes, pass
  criteria, privacy grep).
- Gates for the finish: tsc PASS, jest 4 suites/37 tests PASS,
  eslint settings.tsx + sessionDiagnostics.ts CLEAN.

## Mobile audit batch (HANDOFF lead→B) — DONE
- `npm audit fix --omit=dev` + sharp `^0.34.5` → `^0.35.6` (with the
  `allowScripts` key bumped `sharp@0.34.5` → `sharp@0.35.6` so its
  postinstall stays allowed; verified `require('sharp')` loads 0.35.6).
- Audit: BEFORE 27 prod vulns (24 moderate, 3 high) → AFTER 0 high,
  20 moderate on the --omit=dev view (27 moderate on the full view
  incl. dev). Residuals all need `--force`/upstream: @expo/fingerprint
  via minimatch (expo SDK-58 pin), jest + typescript-eslint chains via
  glob/minimatch. Pre-existing note: `@parcel/watcher` + `unrs-resolver`
  install scripts stay blocked by the repo `allowScripts` list.
- Gates: tsc --noEmit PASS; full jest 64 suites / 2022 tests PASS
  (19.2s). Batch = apps/mobile/package.json + package-lock.json only.

## Backend patch batch (HANDOFF lead→B) — DONE
- @types/node 26.6.6 → 26.6.11 (exact pin), pdf-parse ^1.1.1 → ^1.1.4.
  Everything else in `npm outdated` is a MAJOR (Prisma 7/8, Express 5,
  pino 10, vitest 5, argon2 minor) → out of scope per HANDOFF.
- Backend audit: PROD = 0 vulns (matches lead's measured 0).
  Full tree = 10 (2 critical, 4 high, 4 moderate), ALL in dev-only
  tooling (vitest 2.x chain → vitest 5.1.2 major; s3rver; vite) —
  no patch/minor fix exists; reported honestly, not touched.
- /status re-verified live after the batch: `"latestAppVersion":"1.0.0"`
  (D15 untouched, not re-set).
- Gates: tsc --noEmit PASS; vitest 113 files / 2319 tests PASS
  (19 skipped by design), DATABASE_URL unset.
