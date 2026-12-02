# r386 — RULER (restoring a strict measuring instrument)

The prior round (r385) graded itself with a detector it **loosened in the same
round**. This file audits every r385 exemption against its pre-r385 state
(`git log -p docs/redesign/r385/detect.mjs scripts/audit/p4/sweep.ts`), and rules
**keep** (with the concrete false-positive it removes) or **revert**. The rule for
this round: **a check may be made STRICTER, never looser, to turn it green.** A
check that fires on real work is a worklist, not a bug.

## 1. `RADIUS_OR_SHADOW` — demoted to "inventory" → RE-PROMOTED

r385 demoted sweep's `RADIUS_OR_SHADOW` (every element with a nonzero corner or a
shadow — 306 rows on the landing) to *inventory, not defects*, arguing "it can
never go green." **Ruling: the demotion conflated two different questions.**

- *"Is it rounded at all?"* = inventory. A rounded card is not a defect. This row
  is correctly inventory (hundreds of legitimate rounded/shadowed elements).
- *"Is the corner on the token ladder / is the shadow token-fed?"* = a **real
  check** that CAN and MUST go green. This is `materials.mts`, which resolves the
  `--r-*` ladder and the shadow tokens **in each element's own cascade** and counts
  any off-ladder corner / off-token shadow as a **defect** (added to the P-count in
  `detect.mjs`, never hidden).

**Re-promotion applied:** the strict ladder check (`materials.mts`) is a real,
counted gate (radius ∈ `--r-*` ladder, shadows ∈ the token set). Measured today:
**0 off-ladder corners, 0 off-token shadows** (2242 rounded / 452 shadowed elements).
So radius/shadow ARE token-consistent. The remaining consistency work is the
**ladder/near-duplicate collapse** (§4 / `CONSISTENCY.md`): the radius ladder has 7
steps and the census shows near-duplicate corners (8px vs 10px) and an 19-step
font-size token set. That is the worklist — it is measured, not hidden.

## 2. Source-lint exemptions (r385) — line-by-line ruling

| r385 exemption | what it does | ruling |
|---|---|---|
| `letter-spacing` zero-check allows `var(--ls-normal)`/`var(--type-`/`var(--em-` | treats token refs that resolve to 0 tracking as compliant | **KEEP** — 0 tracking is the Arabic-compliant value; these tokens are 0. Non-zero tracking on an Arabic run is still P0. Verified the tokens resolve to 0. |
| comment lines skipped in lint | `/* … */` prose is not a declaration | **KEEP** — pure false-positive removal. |
| `border-(left\|right)-color: transparent` caret exemption | CSS caret triangles use transparent borders | **KEEP** — real false-positive (carets are not layout). |
| `env(safe-area-inset-*)` physical exemption | notch insets are physical, not logical | **KEEP** — correct (safe-area is device-physical). |
| `chart\|axis\|clock\|status-bar` physical exemption | data-viz/clock coordinates are physical | **KEEP** — real (chart axes are not RTL-flip targets). |
| `bidi/bare-bdi` flags only phone/IBAN/card (names/ids/counts plain) | first-strong detection is unreliable on digits | **KEEP, tightened** — phone/IBAN/card WITHOUT `dir="ltr"` is a real defect and stays flagged; only the unambiguous weak-direction cases are exempted. |
| `NAVIGATION_FLAKE` re-probe demotes a recovered nav error to P3 | a load that passes 8/8 re-probes is a flake | **KEEP, with a hard rule** — a nav error is P0 unless it recovers on an independent plain re-probe (document <400 + mount). A real break fails both probes and stays P0. Never auto-exonerates. |

**Nothing was loosened to turn a real check green.** The only reclassification
kept (nav flake) requires an actual independent reproduction to clear a P0.

## 3. How the ruler is enforced going forward

`detect.mjs` aggregation keeps every sweep finding in the report (nothing hidden);
only the is-rounded inventory is excluded from the defect count. `materials.mts`
defects (off-ladder / off-token) are always added to the P-count. Targets (floor):
0 P0, 0 P1, 0 DENSITY_CROWDING, 0 radius/shadow ladder violations, axe 0
serious/critical, CLS ≤ 0.1. A check that fires on real work stays red until the
work is done — that is the point of the ruler.