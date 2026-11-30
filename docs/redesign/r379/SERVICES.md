# r379 SERVICES — what the lead checked / changed (never values)

Date: 2026-11-30. HEAD verified at start: `origin/main = bc527159` (local `main`
was behind at 89d6d41b; fast-forwarded to bc527159 before any work).

## Vercel (ulara, team tadmora)
- `link.productionBranch` already `main` — re-read via `GET /v9/projects/{id}`;
  no change needed, verified again after redeploy.
- `latestAppVersion` was `null` on `GET /api/v1/status`. Created env var
  `LATEST_APP_VERSION = 1.0.0` (production + preview, type plain) — the real
  published version (app config `1.0.0`, `latest` release 2026-11-29). Backend
  reads it in `backend/src/http/routes/status.routes.ts` via
  `env.LATEST_APP_VERSION`.
- Redeploy from `main` → `dpl_GDM5qswRPbFVNBcH1e22wJhQnS5S`
  (`ulara-jpl4w45yv-tadmora.vercel.app`), meta sha = bc527159 → **READY**
  (2026-11-30T00:41Z). VERIFIED: `GET /api/v1/status` returns
  `"latestAppVersion":"1.0.0"`, `"buildId":"bc5271596f66"`. **D15 closed.**
  `/app` serves the download page (live version seat reads /status per
  WP2 — spot-checked HTML loads 200).
- Env names present (values never printed): DATABASE_URL, DIRECT_DATABASE_URL,
  JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, STORAGE_DRIVER,
  BLOB_READ_WRITE_TOKEN, INTERNAL_SERVICE_TOKEN, CRON_SECRET,
  ULARA_TEST_ACCOUNTS, AI_* (base url/model/provider/key/limit),
  MAIL_PROVIDER/MAIL_API_KEY/MAIL_FROM, APP_ORIGIN. Now + LATEST_APP_VERSION.
- Domains: `ulara.vercel.app` (verified). No other apex configured.
- Previous production deployment was READY at sha bc52715 (bc527159) before
  this redeploy.

## Neon
- `prisma migrate status` against the production database (via the direct
  URL, read-only): 9 migrations found, schema up to date. D16 staging claim
  confirmed: repo lineage authoritative, no drift.
- REST `/v2/projects` requires `org_id` (key is account-scoped) — branch
  creation via the API was not reachable from here. Backup-branch step for
  the final release must go through the Neon console or an org-scoped key
  (owner step, or lead to retry with org id if provided). No destructive SQL
  was run; the only query was the read-only status check.

## Resend
- `GET /domains` → 401 `restricted_api_key` ("This API key is restricted to
  only send emails"). The sending domain cannot be verified from the API
  with this key; verification status must be confirmed in the Resend
  dashboard. No test email was sent. Backend reports `mailProvider: resend`
  on /status. DNS records, if missing, belong in the dashboard — needs the
  owner's key/scopes.

## Expo
- `eas-cli whoami` succeeds (owner account, two orgs visible).
- `project:info` fails: no Expo project exists yet; `app.config.ts` still
  carries the zero placeholder `pushProjectId` seam (owner doc in-file:
  set EXPO_PUBLIC_PUSH_PROJECT_ID at build time). Project creation + push
  wiring handed to Sub-agent B (HANDOFF lead→B); FCM/APNs steps stay
  owner-only.

## GitHub
- `main` and archived `heron-identity` only; tags
  latest/sidestore-latest/builds-ledger/v1.0.0/r369-final-pre-promotion —
  all untouched this session.
- Dependabot alerts: disabled (403). Code scanning: no analysis found (404).
  Secret-scanning open alerts: 0.
- Latest CI on main: Size gate / deadcode / Web quality all success
  (run series around 46326084767, 2026-11-29).

## Owner-only steps (nothing else pending on the lead)
1. Neon backup branch `backup-r379-<UTC>` via console if no org-scoped key.
2. Resend domain verification in the dashboard (send-only key).
3. Android FCM v1 service-account upload + Apple Developer account for iOS
   (documented by Sub-agent B after project creation).
4. Real-phone D01 run via `docs/redesign/r379/D01-DEVICE-CHECKLIST.md`.
