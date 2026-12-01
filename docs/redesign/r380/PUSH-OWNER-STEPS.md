# r380 — Push: owner steps (server code is complete; keys are the blocker)

Measured in this round, on this tree:

| piece | state | evidence |
|---|---|---|
| Server fan-out (`fanOutPush`) | complete | `backend/src/modules/notifications/push.ts`; 10/10 tests `backend/tests/modules/r380-push-fanout.test.ts` |
| Registration / dedupe / unregister | complete | `POST/GET/DELETE /me/push-devices` (upsert by `expoToken`, latest registrant owns the row); route contract pinned by `backend/tests/modules/r326-client-errors-push.test.ts` |
| Invalid-token pruning | complete at BOTH moments | ticket `DeviceNotRegistered` prunes on sight; receipt `DeviceNotRegistered` prunes in `checkPendingReceipts` |
| Receipt polling | complete | in-process ops ticker every **5 min** (`scheduler.ts:249`); serverless twin in `GET /api/v1/jobs/daily`; 24 h PENDING window, 30 d receipt retention |
| Category preferences (quiet by type) | complete | `GET/PUT /me/notification-preferences` + `resolvePreferences` (muted category = no Expo traffic, inbox row untouched) |
| Quiet **hours** (clock window) | **NOT implemented** | no schema field, no UI. See NEXT at the bottom. |
| Deep-link payload | complete | message `data: { link, type }`; client `safeDeepLink` only routes in-app paths (mobile `push.test.tsx` 10 pins incl. the guard) |
| `PUSH_ENABLED` default | **`false`** (`backend/src/env.ts:154`) | safe default; nothing is sent until the owner flips it |
| Expo project id | unset placeholder | `apps/mobile/app.config.ts` `extra.pushProjectId` is the zero UUID → the client honestly reports «push unavailable» |

## Verified error shape (one deliberately invalid token, never a real one)

```
POST https://exp.host/--/api/v2/push/send
{"to":"ExponentPushToken[r380-invalid-token-probe]","title":"probe","body":"probe"}
→ HTTP 200
{"data":{"status":"error",
         "message":"\"ExponentPushToken[r380-invalid-token-probe]\" is not a valid Expo push token",
         "details":{"error":"DeviceNotRegistered","expoPushToken":"…"}}}
```

So an invalid token is reported **inside a 200** (not a 4xx), with
`details.error = DeviceNotRegistered` — exactly the branch that prunes the
device row. This is why receipt/ticket inspection, not the HTTP status, is the
delivery truth.

## Owner steps (in order; no EAS build/submit/update is needed or run here)

### 1. Create the Expo push project (Expo dashboard, web UI)

1. <https://expo.dev> → sign in → **Projects** → **Create project** (the app
   already has `apps/mobile/app.config.ts`; this project only supplies the
   push credentials + project id).
2. Open the project → **Project settings** → copy **Project ID** (a UUID).
3. Put it in the mobile build config: `apps/mobile/app.config.ts` reads
   `PUSH_PROJECT_ID` from the environment (see the file header). Set it in the
   build environment used for the next binary — the zero placeholder must not
   ship.
4. **Account settings → Access tokens → Create token** → name it
   `ulara-server-push` → copy it once. This is `EXPO_ACCESS_TOKEN`.

### 2. Android — FCM v1 service account (required for Android delivery)

1. Google Cloud Console → create/select the Firebase project the app uses.
2. **Firebase console → Project settings → Service accounts → Generate new
   private key** → download the JSON.
3. Expo dashboard → your project → **Credentials → Android → FCM V1 service
   account key** → **Upload** the JSON file.
4. Do **not** commit the JSON. It never belongs in this repo or in a Vercel
   variable — Expo stores it server-side.

### 3. iOS — APNs (only once the Apple Developer account exists)

1. Apple Developer → **Certificates, Identifiers & Profiles → Keys** → create
   a key with **Apple Push Notifications service (APNs)** enabled → download
   the `.p8` once, note the **Key ID** and your **Team ID**.
2. Expo dashboard → project → **Credentials → iOS → Push Notifications key**
   → upload the `.p8`, enter Key ID + Team ID.
3. Until the Apple account exists, iOS push simply does not deliver; the app's
   in-app inbox stays the surface of record. No code change is needed.

### 4. Flip the server switches (Vercel → Project → Settings → Environment Variables)

Add/update, **Production** (and Preview only if you want preview pushes):

| name | value | why |
|---|---|---|
| `PUSH_ENABLED` | `true` | the master gate; default is `false` |
| `EXPO_ACCESS_TOKEN` | the token from step 1.4 | authenticates sends + receipt reads |

Redeploy after saving (Vercel → Deployments → Redeploy, or push a commit).
Nothing else is required: `EXPO_ACCESS_TOKEN` is optional — when absent the
server sends anonymously (Expo's rate-limited anonymous path), which is fine
for a pilot but not for a cohort.

### 5. Smoke check (owner, after deploy)

1. Install a build that has the real project id; sign in; grant notifications
   when the app asks (settings → «تفعيل الإشعارات»).
2. Confirm the row exists: `GET /api/v1/me/push-devices` with your token → one
   device, masked token.
3. Trigger a real bell (e.g. grade a submission for that student, or the
   assignment-create fan-out) and confirm the phone receives it and the tap
   opens the deep link.
4. `GET /api/v1/jobs/daily` (Bearer `CRON_SECRET`) → `receipts.ran: true` and,
   a few minutes later, `checked > 0` on the next run. That is the delivery
   trail settling.
5. Watch the logs for `push: pruned dead device tokens` — uninstalled devices
   disappear on their own.

## NEXT (not owner-blocked, not done this round)

- **Quiet hours** (a clock window, e.g. 22:00–07:00 Africa/Tripoli): not
  implemented. It needs an additive schema pair on `UserNotificationPreference`
  (`quietStartMinute`, `quietEndMinute`), a pure `inQuietHours(now, prefs, tz)`
  helper, the fan-out gate, and settings UI. Category mutes already cover the
  «don't buzz me for this kind» need; a clock window is a separate decision.
- **Real-device receipt confirmation**: requires the owner's keys; the server
  path is tested against a mocked Expo API and the live error shape above.
