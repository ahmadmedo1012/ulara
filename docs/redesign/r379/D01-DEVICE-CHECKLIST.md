# r379 D01 — DEVICE CHECKLIST (owner real-phone pass, ~10 minutes)

The D01 fix is done in code (after-first-unlock storage + patient
re-read; r362 transient/definitive refresh classification). What is
NOT yet proven: a real phone staying logged in after the app is left,
force-quit, and flaky network. This checklist is that proof. The
instrument is in the build: every logout / kept / hydrate outcome is
recorded with a closed reason code (privacy-safe: codes, statuses,
booleans — never tokens, emails or ids).

**Export surface:** Settings ([04] الدعم) → «سجل الجلسة (تشخيص)» →
OS share sheet. Send each JSON to the owner with the leg number.

## Before you start
- [ ] Fresh build on the phone (contains the diagnostics instrument).
- [ ] Any test account you can log back into. Note the device model,
      Android/iOS version, and app version (`1.0.0`).
- [ ] Machine reachable: production (`ulara.vercel.app`) or a known
      staging base — note which.

## Legs (export after EACH leg)
| Leg | Action | Expected in the export |
|---|---|---|
| 1 — login | Fresh install → log in. | `hydrate_no_session` (first boot), nothing else. |
| 2 — background | Home button, wait ~3 min, reopen. | Session intact. At most `refresh_verified`. NO logout. |
| 3 — process killed | Swipe the app away (force-quit), relaunch. | `hydrate_restored` (or `hydrate_cookie_recovered`). Same account, no login prompt. |
| 4 — flaky network | Airplane ON → background ~2 min → foreground → airplane OFF → foreground again. | `logout_prevented` with `refresh_transient_network` (+ `SESSION_KEPT` in the OWNER inbox); after reconnect `refresh_verified`. Never a return to login. |
| 5 — explicit logout | Settings → تسجيل الخروج → relaunch. | `logout` with `user_initiated`, then `hydrate_no_session` on relaunch. |
| 6 — (optional) long sleep | Leave overnight / 24h+, relaunch. | Either `hydrate_restored` or, if the refresh token expired server-side, `logout` with `refresh_definitive_401` — never a silent mystery logout (`session_expired_unknown`). |

## Pass criteria
- [ ] Legs 2–4: **no return to the login screen**. If it happens,
      the export says exactly why (reason code) — fill in:
      leg #, expected code, actual code.
- [ ] Every export JSON: grep for `@` and long token-like strings —
      must find **nothing** (codes/booleans only).
- [ ] `SESSION_KEPT` appears in the OWNER inbox after leg 4.

## Reason codes (decoder)
| Code | Meaning |
|---|---|
| `user_initiated` | The user explicitly logged out. |
| `refresh_definitive_401/403` | Server refused the refresh token (real expiry). |
| `refresh_no_cookie` | No refresh cookie stored (real expiry). |
| `refresh_ladder_definitive` / `refresh_recovery_definitive` | Refusal arrived via the retry ladder / foreground recovery. |
| `session_expired_unknown` | Legacy callers only — should NEVER appear in current builds. |
| `refresh_transient_network/abort/5xx/429/bad_body/other` | Could not answer — session KEPT (logout_prevented). |
| `refresh_ladder_exhausted` | Retry ladder done, session still kept, awaiting foreground/regain. |
| `refresh_ladder_step` | One entry per retry-ladder step (telemetry; informational only). |
| `hydrate_restored` | Cold start restored profile + cookie. |
| `hydrate_cookie_recovered` | Cold start's patient read recovered the cookie. |
| `hydrate_cookie_missing` | Profile present but no cookie — anomaly (telemetry). |
| `hydrate_no_session` | Guest boot (expected: fresh install / after logout). |
| `hydrate_storage_hang` / `hydrate_stale_snapshot` | Storage hung / fresh session won over a stale snapshot. |
| `refresh_verified` | A refresh succeeded (session re-verified). |

Record the phone model + OS + app version + base URL with the
exports. A leg that fails with a known code is still a PASS for the
instrument (the mystery is solved); only `session_expired_unknown`
or an unexplained return-to-login is a FAIL.
