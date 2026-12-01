# r380 — Push: measured state and the owner's remaining steps

The server half was code-complete at r359 A4; this round verified it against a
mocked Expo API and one deliberately invalid token, and corrected stale
documentation that still described the project id as a zero placeholder.

| piece | state | evidence |
|---|---|---|
| Server fan-out (`fanOutPush`) | complete | `backend/src/modules/notifications/push.ts`; **10/10** tests `backend/tests/modules/r380-push-fanout.test.ts` |
| Registration / dedupe / unregister | complete | `POST/GET/DELETE /me/push-devices` (upsert by `expoToken`; the latest registrant re-owns the row); pinned by `backend/tests/modules/r326-client-errors-push.test.ts` |
| Invalid-token pruning | complete at BOTH moments | ticket `DeviceNotRegistered` prunes on sight; a receipt `DeviceNotRegistered` prunes in `checkPendingReceipts` |
| Receipt polling | complete | in-process ops ticker every **5 min** (`scheduler.ts:249`); serverless twin in `GET /api/v1/jobs/daily`; 24 h PENDING window; 30 d receipt retention |
| Category preferences (mute by type) | complete | `GET/PUT /me/notification-preferences` + `resolvePreferences`; a muted category produces no Expo traffic while the inbox row stays |
| Quiet **hours** (clock window) | **NOT implemented** | no schema field and no UI — see NEXT |
| Deep-link payload | complete | message `data: { link, type }`; client `safeDeepLink` routes only in-app paths; mobile `push.test.tsx` pins it |
| `PUSH_ENABLED` default | **`false`** (`backend/src/env.ts:154`) | nothing is sent until the owner flips it |
| Expo project id | **real** (r379): `c2576eda-ad39-456e-824d-168a8312b211`, project `@rh2011s-team/ulara` | `apps/mobile/app.config.ts` default; override with `EXPO_PUBLIC_PUSH_PROJECT_ID` (not `PUSH_PROJECT_ID` — the r380 `SERVICES.md` first pass has this name stale) |
| Registered devices in the production copy | **3** `PushDevice` rows, 0 duplicate tokens, 0 stale >180 d | `evidence/data-integrity.md` (cloned branch) |

## Verified error shape (one deliberately invalid token, never a real one)

```
POST https://exp.host/--/api/v2/push/send
{"to":"ExponentPushToken[r380-invalid-token-probe]","title":"probe","body":"probe"}
→ HTTP 200
{"data":{"status":"error",
         "message":"\"ExponentPushToken[r380-invalid-token-probe]\" is not a valid Expo push token",
         "details":{"error":"DeviceNotRegistered","expoPushToken":"…"}}}
```

An invalid token is reported **inside a 200**, with
`details.error = DeviceNotRegistered` — exactly the branch that prunes the
device row. Receipt/ticket inspection, not the HTTP status, is the delivery
truth.

## Owner steps (in order; no EAS build/submit/update is needed or run here)

### 1. Expo project — already exists, nothing to create

The project `@rh2011s-team/ulara` and its id are already wired as the
`app.config.ts` default (r379). Only act here if the project moves: set
`EXPO_PUBLIC_PUSH_PROJECT_ID` in the build environment, rebuild the binary.

### 2. Android — FCM v1 service account (required for Android delivery)

1. Firebase console → the Android app's project → **Project settings →
   Service accounts → Generate new private key** → download the JSON once.
2. Expo dashboard → the `ulara` project → **Credentials → Android → FCM V1
   service account key** → **Upload** the JSON.
3. Do **not** commit the JSON and do not put it in a Vercel variable — Expo
   stores it server-side. This upload is the one credential step that cannot be
   verified from this sandbox.

### 3. iOS — APNs (only once the Apple Developer account exists)

1. Apple Developer → **Certificates, Identifiers & Profiles → Keys** → create
   a key with **Apple Push Notifications service (APNs)** → download the `.p8`
   once, note the **Key ID** and **Team ID**.
2. Expo dashboard → project → **Credentials → iOS → Push Notifications key** →
   upload the `.p8`, enter Key ID + Team ID.
3. Until the Apple account exists, iOS push does not deliver; the in-app inbox
   stays the surface of record. No code change is needed.

### 4. Flip the server switches (Vercel → Project → Settings → Environment Variables)

| name | value | why |
|---|---|---|
| `PUSH_ENABLED` | `true` | the master gate; the default is `false` |
| `EXPO_ACCESS_TOKEN` | an Expo access token | authenticates sends + receipt reads. Optional: without it the server uses Expo's rate-limited anonymous path, fine for a pilot, not for a cohort |

Redeploy after saving. Also confirm `ULARA_TEST_ACCOUNTS_PRODUCTION_DEMO` is
**not** set (see `SERVICES.md`, honest-gap list) — demo tokens must never ride a
production push.

### 5. Smoke check (owner, after deploy)

1. Install a build with the real project id; sign in; grant notifications from
   settings → «تفعيل الإشعارات» (never cold at first open).
2. `GET /api/v1/me/push-devices` → one row, masked token.
3. Trigger a real bell (e.g. grade a submission) → the phone receives it and the
   tap opens the deep link.
4. `GET /api/v1/jobs/daily` with `CRON_SECRET` → `receipts.ran: true`; a few
   minutes later the next run reports `checked > 0`. That is the delivery trail
   settling.
5. Watch for `push: pruned dead device tokens` — uninstalled devices disappear.

## NEXT (not owner-blocked, not done this round)

- **Quiet hours** (a clock window such as 22:00–07:00 Africa/Tripoli): needs an
  additive schema pair on `UserNotificationPreference` (`quietStartMinute`,
  `quietEndMinute`), a pure `inQuietHours(now, prefs, tz)` helper, the fan-out
  gate, and settings UI. Category mutes already cover “don't buzz me for this
  kind”; a clock window is a separate product decision.
- **Real-device receipt confirmation**: requires the owner's FCM/APNs keys; the
  server path is tested against a mocked Expo API and the live error shape above.
- **Doc drift**: `docs/redesign/r380/SERVICES.md` (lead lane) says the Expo
  accounts own no project and that `PUSH_PROJECT_ID` is unset — its own round-2
  section supersedes that; flagged in `LEDGER-backend.md` rather than edited
  outside this lane.
