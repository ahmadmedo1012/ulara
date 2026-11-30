# r382 — PUSH OWNER STEPS (backend sub-agent B)

Status: **code-complete, delivery owner-blocked.** The server seam is
`backend/src/modules/notifications/push.ts` (fan-out + receipts + sweeps)
behind `PUSH_ENABLED` (**default `false`**, `backend/src/env.ts:154` —
flips nothing by itself, no real send has ever run). The mobile client
is `apps/mobile/src/lib/push.tsx`. No EAS was used (owner rule) and no
real send was attempted in this round.

## Verified this round (mocked Expo, no network)

- `backend/tests/modules/r382-push-fanout.test.ts` (5/5): PUSH_ENABLED=false
  is a complete no-op; with it on, a `DeviceNotRegistered` ticket prunes its
  device on sight, an ok ticket becomes a PENDING `PushDeliveryReceipt`
  (linked to the notification row), an error ticket becomes ERROR;
  non-dead ticket errors never prune; `checkPendingReceipts` polls **only
  ok tickets** (null-ticketId rows are never polled, never counted, stay
  PENDING until the 24h age-out).
- `r359-ops-core` (receipt settling + stale-device sweep horizons 180d/30d)
  and `r326-client-errors-push` (registration upsert/list/delete-own)
  still green.
- Scheduler + cron call both jobs with never-reject wrappers
  (`backend/src/scheduler.ts`, `jobs.routes.ts /jobs/daily`) — fine at
  system level even though `checkPendingReceipts` itself propagates a
  Prisma error to its caller (documented at `jobs.routes.ts`).

## Owner steps to go live (in order)

1. **Expo project.** Create/register the Expo project under the owner's
   Expo account (external console). Provider pieces (FCM v1 service-account
   / Apple APNs) live there too — their keys never enter this repo.
2. **Client project id.** Set `EXPO_PUBLIC_PUSH_PROJECT_ID` for the mobile
   build (`apps/mobile/app.config.ts` seam; until then the client reports
   «unavailable» honestly and everything degrades to the REST inbox, which
   stays the surface of record). No `eas build/submit` from any agent.
3. **Backend env (Vercel project settings).** Set `PUSH_ENABLED=true` and
   `EXPO_ACCESS_TOKEN` (expo.dev → Account → Access Tokens; the SDK sends
   anonymously + rate-limited without it). Redeploy.
4. **Prove on a device.** Install the dev build → grant permission from a
   value-shown moment → confirm the row at `GET /me/push-devices` →
   trigger a bell event (announcement / material / assignment) → delivery
   arrives; `PushDeliveryReceipt` rows settle to DELIVERED via the 5-minute
   ops ticker; dead tokens are pruned on sight, stale ones by the 180-day
   sweep.
5. **Rollback (any time, no schema touch).** Unset `PUSH_ENABLED`
   (registration endpoints stay functional; the fan-out no-ops).
   Receipt/stale housekeeping keeps running and remains harmless.
