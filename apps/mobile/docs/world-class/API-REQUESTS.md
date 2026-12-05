# API-REQUESTS — endpoints the app needs that do not exist yet

Law: a screen that needs a nonexistent endpoint is logged here and keeps its honest state (no fake data). The agent never adds backend endpoints.

| # | Date | Screen(s) | Needed endpoint | Current honest state | Status |
|---|------|-----------|-----------------|----------------------|--------|
| 1 | 2026-12-06 | institution/facilities | server-side `?facilityId=` filter consumption (work-orders/incidents expose it since r363) | client-side filter with honest labelling; documented follow-up on main | open (small UI lift, no backend change needed) |
| 2 | 2026-12-06 | auth OTP (if used) | SMS template meeting the ≤140-byte + 11-char-hash retriever contract | current auth flows unchanged (frozen); contract noted in BENCHMARK-2 §3 | open (backend/owner item if OTP ships) |
| 3 | 2026-12-06 | notifications (A12-02) | the push payload should carry `channelId` per kind (`alerts-urgent` / `alerts-academic` / `alerts-general`) so Android routes each class to its OS-tunable channel | the app registers the three kind channels + the default bell (`src/lib/push.tsx`); payloads without a channelId land on the default seat — honest, but per-kind tuning needs the server mapping (backend lane, untouched) | open (backend item) |
| 4 | 2026-12-06 | exam runner (A10-06) | none — exam silence is a CLIENT law (haptics/sound removed from the runner); recorded so the silence is not mistaken for a missing endpoint | runner silent by source + net | closed (client law) |
