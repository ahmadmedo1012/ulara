# Haptic rules audit (measured on 301eab8d)

Call sites outside src/haptics.ts, tests excluded, 51 files:
| call | sites |
|---|---|
| selection | 96 |
| impact light | 17 (+ every Button press) |
| impact medium | 1 |
| impact heavy | 0 before, now every danger Button |
| notify success | 23 |
| notify error | 29 |
| notify warning | 4 |

Findings
1. The grammar (DESIGN-MOBILE section 7) says a destructive confirm is heavy. No call site did it. Fixed in `Button`: `kind="danger"` commits with `impact("heavy")`, all other kinds `light`. Test in pressables.test.tsx. Danger buttons: 4 sites plus the destructive ConfirmSheet confirm.
2. Default is OFF (r375 decision: the user turns it on in settings). This conflicts with benchmark apps, where haptics are on by default and silent mode is honoured by the OS. It is a product decision, not changed here: owner to choose.
3. Pull-to-refresh arming (`impact("medium")` in the grammar) has no call site; RefreshControl exposes no arm event in RN, so it stays unwired.
4. Gates held: kill-switch, 60 ms global floor, per-kind cooldown, web no-op (src/haptics.test.ts).
