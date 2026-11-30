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

NEXT: D01 finish — wire `exportSessionDiagnosticsJson()` into the report surface
((modals)/report.tsx or Settings [04]) + `docs/redesign/r379/D01-DEVICE-CHECKLIST.md`
(owner 10-min real-phone pass); then Expo project + push seam; mobile `npm audit`
fix batch (sharp→0.35.6) in its own commit; backend hardening (verify /status
returns LATEST_APP_VERSION=1.0.0 after any backend change); releases prep.
## D01 checkpoint (2026-11-30) — DONE
