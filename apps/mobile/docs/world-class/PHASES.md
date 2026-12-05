# PHASES — evidence ledger (before/after numbers, run URLs, reviews)

**Branch**: `app/world-class` · **Baseline**: `origin/main @ 29c8f9e` (2026-12-05)
Format: every phase closes with before/after capture sheets, measured numbers, reviewer score (reshaped screens), and ticked tasks (SHA + evidence). This file is the single ledger; `tasks.md` ticks point here.

## A0 — Baseline

| Instrument | Source | Baseline (pending → recorded) |
|---|---|---|
| Capture matrix (quick: pixel_5 + pixel_tablet, light/dark, font 1.0/2.0, portrait/landscape, 5 roles) | run [47545940771](https://github.com/ahmadmedo1012/ulara/actions/runs/47545940771) | sheets pending — review on arrival |
| Cold start (`cold-start-<device>.txt`, `am start -W`) | same run | pending artifact |
| QA APK bytes + sha256 + target SDK | run [47545945236](https://github.com/ahmadmedo1012/ulara/actions/runs/47545945236) | pending artifact summary |
| Unsigned IPA (iOS build proof, branch ref) | run [47545949287](https://github.com/ahmadmedo1012/ulara/actions/runs/47545949287) | pending artifact summary |
| JS bundle bytes (≤ 8 MB law) | `mobile.yml` export gate on branch push | recorded from gate output when push CI completes |
| CI minutes per workflow | run timestamps | recorded after baseline runs complete |
| List scroll frames / memory | rig scroll recording | pending artifact |

## A1 — Pipeline excellence

(before/after rows append here as tasks tick)

## A2 — First launch … A15 — Convergence

(each phase appends its table; final rollup goes to `FINAL.md`)
