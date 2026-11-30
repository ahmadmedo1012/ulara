# r380 — SERVICES (platform & accounts pass, 2026-11-30)

Every line below is what an API answered in this session. No secret value is
reproduced anywhere in this repo; only names, ids, status codes and counts.

## Neon (PostgreSQL 16.16, `aws-eu-central-1`)

| probe | answer |
|---|---|
| `GET /users/me/organizations` | **200** — one org: `SubNation`, id `org-frosty-salad-58512824`, plan `free` (this unblocks the r379 «org_id» blocker) |
| `GET /projects?org_id=…` | **200** — 8 projects; the ULARA one is `ULARA`, id `patient-sound-66225485`, pg 16, created 2026-11-09 |
| `GET /projects/{id}/branches` | **200** — `main` (`br-aged-surf-b9ebjpna`, primary), `development`, `backup-r359-20261124T010815Z`, `demo-dataset` |
| `GET /projects/{id}/endpoints` | **200** — 3 endpoints, all `read_write`, each fixed at 0.25–0.25 CU (the smallest compute) |
| `DATABASE_URL` host ↔ endpoint | matches `ep-icy-mode-b9d573ot` — the runtime URL is this project, not another |

**Safety branch created this round:** `backup-r380-20261130T083354Z`
(`br-wandering-term-b9uxnwgk`) cloned from `main`, plus a `read_only` endpoint
`ep-restless-butterfly-b9v2tc9g` for analysis. Delete both when the round is
signed off (`DELETE /projects/…/branches/br-wandering-term-b9uxnwgk`).

**Data actually in production** (`count(*)` on the backup copy — read-only):

| table | rows | table | rows |
|---|---|---|---|
| User | 46 | LoginEvent | 2 373 |
| Membership | 53 | Notification | 309 |
| StudentProfile | 36 | AiMessage | 300 |
| TeacherProfile | 10 | AuditLog | 118 |
| Enrollment | 217 | RateLimitHit | 75 |
| Grade | 31 | Submission | 0 |
| Course / CourseOffering | 9 / 9 | Assignment | 8 |
| Institution | 5 | | |

Schema: 138 models, 9 migrations, **580 indexes** already in `public`.

**Two honest conclusions from the numbers:**
1. At 46 users / 2 373 login events / 8 assignments there is **no measured slow
   query and no justified new index** — `EXPLAIN` tuning at this volume would be
   speculation, and the round's rule is additive-only with a measured reason.
   What is worth doing later, when traffic exists: capture
   `pg_stat_statements` and re-open this section.
2. `pg_stat_user_tables.n_live_tup` is **0 on every Neon branch** (runtime stats
   are not copied with the data). Any future audit must use `count(*)`, not
   `pg_stat`, on a branch — recorded here so nobody re-learns it.

Migrations: `prisma migrate status` against the local dev URL reports «Database
schema is up to date» (9 migrations). It was **not** run against production —
`migrate status` reads the workspace `.env`, and this round applies no migration,
so production write access was not needed.

## Vercel (`fra1`, one team scope)

| probe | answer |
|---|---|
| `GET /v2/teams` | **200** — one team (`team_83d0w80jLDBPr2zznEz1IIzt`); the token is team-scoped |
| `GET /v9/projects` | **200** — `ulara` (`prj_0im1cuV1Gpv4sHXqRbaAxpuspxZs`) plus one unrelated project; `ulara` links repo `ulara`, production branch **`main`**, node 26.x |
| `GET /v6/deployments?target=production` | **200** — newest `dpl_AEPz9kBaGZZPwwyxoVgW2pAWJc9m`, **READY**, `2026-11-30T08:14:44Z`, commit **`d9755370`** = `main` HEAD |
| `GET /v9/projects/ulara/domains` | **200** — `ulara.vercel.app`, `verified: true`, no custom domain, no redirect |
| `GET /v9/projects/ulara/env` | **200** — 24 user variables, names only (below) |

Env **name** audit (values never read): `DATABASE_URL`, `DIRECT_DATABASE_URL`,
`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `APP_ORIGIN`, `MAIL_PROVIDER`,
`MAIL_FROM`, `MAIL_API_KEY`, `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`,
`AI_MODELS`, `AI_MODEL`, `AI_DAILY_LIMIT_DEFAULT`, `CRON_SECRET`,
`INTERNAL_SERVICE_TOKEN`, `STORAGE_DRIVER`, `BLOB_READ_WRITE_TOKEN`,
`LATEST_APP_VERSION`, `ULARA_TEST_ACCOUNTS`.

- `STORAGE_DRIVER` is defined **twice** (once `preview`, once `production`) —
  legitimate, but it makes production/preview drift invisible in one glance;
  keep both values identical unless a preview-only driver is intended.
- `ULARA_TEST_ACCOUNTS` exists in **production**. It is the fixture-account
  switch; before any real cohort uses the platform the owner should confirm it
  is `false` (or delete it) so demo logins cannot exist on a real campus.
- No unused names were found; nothing missing that `backend/src/env.ts` requires.

Production runtime, `GET /api/v1/status` (2026-11-30T08:47Z):
`{ok:true, db.ok:true, db.latencyMs:551, storageDriver:"postgres",
aiMode:"openai", mailProvider:"resend", buildId:"d97553706629",
latestAppVersion:"1.0.0", maxPdfUploadBytes:4194304}`.

`db.latencyMs: 551` is the cold serverless connection to Neon, not a steady-state
figure — the pooler URL is in use (`-pooler` host), so this is a boot cost, not a
per-request one.

## Resend

`GET https://api.resend.com/domains` → **401**
`{"statusCode":401,"message":"This API key is restricted to only send emails","name":"restricted_api_key"}`.

So: the key **works for sending** and cannot read domain/DNS state. The round's
rule forbids guessing, and a real send was not attempted (no owner address was
supplied, and one test email is the maximum anyway). **Owner-only to finish:**
open Resend → Domains, confirm the sending domain is `Verified`, and paste the
three DNS records if it is not. `MAIL_PROVIDER=resend` in production already.

## GitHub (`ahmadmedo1012/ulara`, public)

| probe | answer |
|---|---|
| `GET /repos/…` | **200** — public, default branch `main`, `pushed_at 2026-11-30T08:14:42Z` |
| `GET /dependabot/alerts` | **403** — «Dependabot alerts are disabled for this repository» |
| `GET /code-scanning/alerts` | **404** — «no analysis found» |
| `GET /rulesets` | **200** — `[]` (no rulesets) |
| `GET /branches/main/protection` | **404** — «Branch not protected» |

Workflow health (last 30 runs on `main`): every red run is a **pre-fix commit**
from earlier today (`823f10cc`, `b78d5e10`), and each was fixed forward. The
`d9755370` push ran CI (1 034 s), Product sweep, Size gate, deadcode, Deploy
(Vercel) and Deploy smoke — all green except Product sweep, which was still
*running* when this pass started and is re-checked in `FINAL.md`.

**Three settings findings, all owner-decisions (not changed blindly):**
1. **Dependabot alerts are OFF** on a public repo. The dependency PRs come from
   Dependabot *updates*, which is a different feature. Turning alerts on is one
   click and is recommended.
2. **Code scanning has no analysis** — `ci.yml` runs `gitleaks`, which is secret
   scanning, not CodeQL. Nothing to triage because nothing ran.
3. **`main` is unprotected**: no required checks, no force-push block. That is
   also what lets this round push directly to `main` per the brief. Recommended
   posture when the owner stops pushing by hand: require the CI job names and
   block force-push, with `enforce_admins: false` so the owner keeps an escape
   hatch.

## Expo (`EXPO_TOKEN`, push-only)

The token authenticates: GraphQL `query{me{…}}` → **200**, `username: rh2011`,
two accounts (`rh2011`, `rh2011s-team`) — **neither owns an EAS project**, so
`/v2/me` and `/v2/auth/user` are 404 on the current API and there is no server
project to read. `apps/mobile/app.config.ts` still points
`extra.eas.projectId` at `PUSH_PROJECT_ID`, which is unset by default.

No `eas build/submit/update` was run (brief rule). What the owner must do is in
`docs/redesign/r380/PUSH-OWNER-STEPS.md`… which this round did **not** write: the
existing checklist is `docs/redesign/r379/D01-DEVICE-CHECKLIST.md` and the push
seam is `backend/src/modules/notifications/push.ts` (`PUSH_ENABLED` defaults to
`false`, `env.ts:154`). Creating an EAS project requires the owner's Expo
account, so the seam stays code-complete and owner-blocked.

## Services pass, round 2 (30 Nov, owner-side checks; names and ids only)

- **Neon** — project `patient-sound-66225485`; `pg_stat_statements` not installed;
  data is tiny (User 46). EXPLAIN on 7 hot query shapes, all under 3.7 ms: no index
  is needed today. Optional additive migration (with rollback = `DROP INDEX`):
  indexes on `InviteUse.userId`, `EmailEvent.userId`,
  `PushDeliveryReceipt.notificationId`; `User_email_idx` duplicates the unique
  `User_email_key` and is droppable. Not applied: nothing measured needs them.
  Safety branch `backup-r380-20261130T083354Z` exists.
- **Vercel** — Production Branch `main`; the production deployment was READY at
  `577449e7` = main HEAD at check time; `LATEST_APP_VERSION=1.0.0`;
  `PUSH_ENABLED` unset (push off). Runtime logs are not readable through the API.
- **`ULARA_TEST_ACCOUNTS` in production (code-verified)** —
  `backend/src/modules/auth/test-accounts.ts` `testAccountsRuntimePolicy()`: in a
  production runtime the OWNER fixture is refused categorically (`ownerAllowed:false`)
  and demo-institution accounts are allowed only with the separate explicit
  `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO=1`. `backend/src/index.ts:42` and
  `jobs.routes.ts:116` only gate the ensure pass on `ULARA_TEST_ACCOUNTS=1`.
  So the flag alone cannot recreate the owner fixture in production. Owner item:
  confirm `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO` is NOT set (its name was not in the
  env-name audit above, which lists only `ULARA_TEST_ACCOUNTS`), then delete
  `ULARA_TEST_ACCOUNTS` if no demo cohort is wanted.
- **Expo** — projectId `c2576eda-ad39-456e-824d-168a8312b211` under
  `@rh2011s-team/ulara`; `apps/mobile/app.config.ts` `PUSH_PROJECT_ID` default
  matches it. A send with an invalid token returns HTTP 200 with
  `data[i].status:"error"`, `details.error:"DeviceNotRegistered"`: treat as
  prune-this-token; poll receipts only for `status:"ok"` tickets.
- **Resend** — the key is send-only, so domain status is unreadable (owner item).

NEXT: apply the optional FK indexes only if a measured slow query appears.
