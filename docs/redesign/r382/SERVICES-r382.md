# r382 — SERVICES pass (lead, 2026-11-30)

What was probed with which credential, and what only the owner can do. **No pasted token was used**: the brief marks chat-pasted tokens compromised; this session's environment holds none of these (verified by env name scan), and the DeepAI preview browser has no signed-in session (Vercel redirected to `/login`, snapshot-verified). GitHub was verified via `gh` (the env's own auth).

## Verified this session (no owner needed)

| service | probe | answer |
|---|---|---|
| Production | `GET https://ulara.vercel.app/api/v1/status` (18:52Z) | `ok:true, db.ok:true, buildId:c2736469, latestAppVersion:"1.0.0", mailProvider:"resend", storageDriver:"postgres"` |
| Production headers | `curl -sI https://ulara.vercel.app/` | CSP (frame-ancestors + form-action self), Permissions-Policy, HSTS, XFO SAMEORIGIN, no-referrer — all live |
| GitHub repo | `gh api repos/ahmadmedo1012/ulara` | public, default branch `main`; branch protection **absent** (404); rulesets **0** |
| GitHub alerts | dependabot alerts API → **403 "Dependabot alerts are disabled"**; code scanning → **404 "no analysis found"** (CodeQL never ran) | triage: nothing to triage; settings are OFF (owner step below) |
| Neon | no credential in env; browser session absent | not probed this round. r380 values stand (project `patient-sound-66225485`, backup branch `backup-r380-20261130T083354Z` still to delete on sign-off) |
| Resend | no credential; browser session absent | not probed. r380: key is send-only (401 restricted) |
| Vercel | browser → `/login` (no session); no token in env | not probed. r380: Production Branch `main`, `ULARA_TEST_ACCOUNTS` present in production env names, `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO` absent |
| Expo/Firebase/Apple | no credential; browser session absent | not probed. r380: projectId `c2576eda-ad39-456e-824d-168a8312b211` wired as `extra.eas.projectId` + `pushProjectId` default |

## Code-side re-verification (ULARA_TEST_ACCOUNTS)

`backend/src/modules/auth/test-accounts.ts` `testAccountsRuntimePolicy()`: in production the OWNER fixture is refused categorically; demo-institution accounts require the separate explicit `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO=1`. The flag alone cannot recreate the owner fixture in production. Deleting the production env var requires the Vercel dashboard (owner step) — it was NOT deleted this round because no working credential path exists.

## Owner-only steps (exact)

1. **Vercel**: Dashboard → Project `ulara` → Settings → Environment Variables → delete production `ULARA_TEST_ACCOUNTS`; confirm `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO` is unset; re-check Production Branch = `main`; Logs → filter Error, last 24 h (API has no log read; dashboard only).
2. **Resend**: Dashboard → Domains → check the sending domain is **Verified**. If not, add the SPF (`TXT`), DKIM (`TXT`/`CNAME`) and DMARC (`TXT`) records the dashboard prints, at the DNS registrar, then single test send to your own address and read the delivery event.
3. **Neon**: confirm backup branch `backup-r380-20261130T083354Z` (+ read-only endpoint) still exists as the restore point; delete both only after sign-off. `pg_stat_statements` install: Neon does not allow it as a user extension on this plan — log, don't force.
4. **GitHub**: Settings → Security → enable **Dependabot alerts**; Code scanning → set up **CodeQL default setup**; Settings → Branches → protect `main` (require the CI job names; keep block-force-push on, `enforce_admins: false` so you keep an escape hatch).
5. **Expo/Firebase/Apple**: Expo dashboard → project `ulara` (`c2576eda-ad39-456e-824d-168a8312b211`) → Push notifications → the module is code-complete; real delivery needs FCM v1 service account (Firebase Console → Project settings → Service accounts → generate JSON) uploaded to Expo, plus APNs credentials if the Apple Developer account exists. Do not run EAS build/submit/update — the repo ships via GitHub Actions only.
