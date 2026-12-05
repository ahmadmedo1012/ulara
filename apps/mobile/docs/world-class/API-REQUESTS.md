# API-REQUESTS — endpoints the app needs that do not exist yet

Law: a screen that needs a nonexistent endpoint is logged here and keeps its honest state (no fake data). The agent never adds backend endpoints.

| # | Date | Screen(s) | Needed endpoint | Current honest state | Status |
|---|------|-----------|-----------------|----------------------|--------|
| 1 | 2026-12-06 | institution/facilities | server-side `?facilityId=` filter consumption (work-orders/incidents expose it since r363) | client-side filter with honest labelling; documented follow-up on main | open (small UI lift, no backend change needed) |
| 2 | 2026-12-06 | auth OTP (if used) | SMS template meeting the ≤140-byte + 11-char-hash retriever contract | current auth flows unchanged (frozen); contract noted in BENCHMARK-2 §3 | open (backend/owner item if OTP ships) |
