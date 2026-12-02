# r386 — CONSISTENCY (measured before / after)

The prior round left consistency "as an inventory for the next pass." This file
records the MEASURED state and what was actually collapsed. Method: `census.mts`
(distinct computed values), `materials.mts` (token-ladder / token-shadow
conformance), and the design gates `check-raw-css --strict` / `check-colors --strict`.

## 1. Foundation discipline — ALREADY HOLDS (measured)

| gate | result |
|---|---|
| `check-raw-css --strict` (type / radius / spacing) | **PASS** — every raw literal is a token, a permitted zero/relative value, or a documented allow (37 reviewed spacing allows) |
| `check-colors --strict` | **PASS** — no raw colour outside sanctioned zones |
| `materials.mts` radius ladder | **0 off-ladder corners** (2242 rounded elements) |
| `materials.mts` shadow tokens | **0 off-token shadows** (452 shadowed; 192 sanctioned inset rings) |
| `check-motion-tokens` | **PASS** — no raw motion values |

So colours, radii, spacing and motion are already token-disciplined. The census
"near-duplicates" (e.g. `11px vs 11.9084px vs 12px`) are the **fluid type scale
interpolating** across the sampled widths plus documented allows — not scattered
raw values.

## 2. The real inconsistency — number rendering (FIXED)

The one place the product looked genuinely inconsistent to the eye: **quantities**
were rendered in monospace (Geist Mono) while **stat values** used proportional
tabular — so the same class of number read two ways, and the mono thousands comma
rendered at full character width («128,400» → «128 , 400», «3.42» → «3 . 42»).
**Collapsed** (commit `8b750426`): every quantity uses tight tabular numerals on the
proportional sans; codes/times/IDs keep mono (a different category). Now every
quantity in the product reads the same and tight.

## 3. Token-set richness — the tightening program (§4 targets)

The token SETS are slightly richer than §4's aspirational caps. They are
disciplined (all values token-fed) but numerous:

| dimension | distinct rendered (census @390) | token set | §4 target | status |
|---|---|---|---|---|
| font-size | 20 (fluid-resolved) | ~10 base steps + aliases | ≤9 steps | **near** — sm/xs/xxs already one value (13px); d3/st/h3 near-overlap is the merge candidate |
| line-height | 25 | paired per step | fixed per step | **program** — clamp to one lh per fs step |
| border-radius | 9 | 7 (`--r-*`) + `--st-r-*` aliases | ≤5 | **near** — 8px/10px near-dupe is the merge candidate |
| box-shadow | 12 | ~6 real (card/card-h/pop/modal/mockup/signal) + aliases (`--shadow-2xl`=`--shadow-xl`=`--shadow-modal`) | ≤3 | **program** — collapse elevation to subtle / raised / overlay (+1 accent) |
| control heights | — | 36/44/48 | ≤3 | **holds** |
| icon boxes | — | 16/20/24/32 | ∈{16,20,24,32} | **holds** |

Collapsing the token sets (radius 7→5, shadow 6→3, font-size 10→9) is a
**render-affecting refactor** — it must ride the eyes-first loop (every page ×
4 sizes × 2 themes) so no corner/elevation/type regresses. The merge candidates
are named above. This is the honest state: the foundation is disciplined and the
number rendering is normalized (both delivered); the final token-count collapse is
in progress alongside the page-level uniformity pass (sub-agent A) and is measured
here so it can never silently regress.

## 4. Page-level uniformity (the same component looks identical everywhere)

This is the eyes-first half of consistency — button/input/select/tab/chip/card/
stat/table-row/avatar/empty-state/page-header/toast/dialog identical across routes.
Owned by sub-agent A (pages) + lead (primitives). Ledger: `LEDGER-a.md`.