# Phase 7 web foundation evidence

## Baseline

| Source | What was verified |
| --- | --- |
| `119a5562f43b86d83295336f1a1cea1949ddcd88` | Starting integration commit. Its changes from the product SHA were confined to two Teacher date tests. |
| [Production](https://ulara.vercel.app/) | Credential-free status and health checks identified healthy build `2ca7d1233b70` before and after the keyboard run. |
| [Earlier hosted browser shard](https://github.com/ahmadmedo1012/ulara/actions/runs/50686616729/job/156404149996) | Exact product commit on a GitHub Actions runner, with Vite **development output** and fixtures. Kept as a control, not a check of the deployed CSS/JS. |
| [Prior pixel comparator](https://github.com/ahmadmedo1012/ulara/actions/runs/50686616752/job/156404052463) | 72/72 on the product SHA. No reference edits in this lane. |
| [Prior isolated login](https://github.com/ahmadmedo1012/ulara/actions/runs/50686616695/job/156404885591) | 12/12 real fixture sign-ins on isolated infrastructure. Distinct from the mock login in the keyboard check. |

## Hosted Teacher drawer: keyboard

The fresh Playwright run loaded the actual Vercel static assets in Chrome 159
with a synthetic Teacher role and a fail-closed browser route guard. Service
workers were blocked. No real account, cookie or app API was used. All seven
cases passed on their first attempt. Three cases are the unchanged original
Teacher light/dark and inherited-visibility checks. Four observational cases
audit 24 supplemental loops: two themes, natural vs. controlled inherited
visibility, widths 768 and 390, three loops per cell.

For each loop: Enter focuses Close; Shift+Tab focuses the Tour replay; Tab
returns to Close; Escape restores the launcher. Closed controls were excluded
from the tab walk and accessibility snapshot. The drawer is inline under
`.has-shell`, not portaled. Its closed navigation has `inert` and is not merely
positioned offscreen. The open Tour control stayed visible and did not
transition `visibility`, including when its ancestors inherited `hidden` in
the controlled fixture. No product focus changes were needed.

Screenshot index (fixture data, not private product records):

| Name in separate QA evidence | Viewport | Theme/state |
| --- | --- | --- |
| `drawer-390-light-reverse-stable.png` | 390 × 844 | Light, focus on Tour after Shift+Tab |
| `drawer-390-dark-reverse-stable.png` | 390 × 844 | Dark, focus on Tour after Shift+Tab |
| `matrix-light-active-390.png` | 390 × 844 | Forced-colors baseline; checked Light radio has no separate visible mark |
| `matrix-dark-active-390.png` | 390 × 844 | Forced-colors baseline; checked Dark radio has no separate visible mark |
| `selection-light-candidate-unfocused.png` | 390 × 844 | Candidate shows checked Light underline without focus |
| `selection-dark-candidate-focused.png` | 390 × 844 | Candidate shows separate Dark underline and keyboard ring |

The replay harness, fixture requests and loaded CSS/JS paths are in the
separately retained QA bundle `p7-b-wave0-evidence.tgz` (not committed here). Stable screenshots are from a separate
geometry-gated capture after the measured keyboard cycle; no extra delay was
introduced into the tests.

## Shared-shell viewport and theme evidence

| Viewports | Themes | Result and limits |
| --- | --- | --- |
| 320×740, 360×800, 390×844, 430×932, 768×1024, 820×1180, 1024×768, 1280×800, 1440×900, 1920×1080 | Light and dark | Teacher fixture, navigation open under 921px. No document-level horizontal overflow in any of the 20 measured cells. This does not assert inner list wrapping or full route coverage. |
| 390×844 and 1280×800 | Light and dark, forced colors | Phone drawer's selected Theme radio loses its visible fill and becomes pictorially indistinguishable from unselected siblings. `aria-checked` remains correct. Check Settings separately after integration; this is a shared radio style. |

The production browser resolves the rail to Petrol in both themes, the canvas
to White (light) or Petrol (dark), and the action to Lime in both. These values
match the generated palette on disk. `--w-amber` retains its historical name,
not its old hue. It is the Lime action role; warning ink and tint stay separate.
`npm run tokens:check` passed without a generated-file change.

## Priorities for integration

1. Preserve the proven drawer keyboard and focus behavior. Never animate
   `visibility` or reintroduce `transition: all` in its interactive controls.
2. Correct the forced-colors Theme selected state. The scoped candidate uses
   the user's system `Highlight` underline, not an extra focus ring. The
   six-way browser control (before, candidate, normal; both themes) used a
   test-only stylesheet response substitution for the candidate. It verifies
   the effect and geometry but is not a candidate build or deployment. Run
   the repository build and browser gates on the final integration SHA.
3. Keep the documentation and parity assertions in sync with the shipped
   Petrol/Lime semantics. Do not rebrand or recolor existing action consumers
   to match an old token name.

This is a lane sample, not a full role, native-device, contrast or performance
claim. Settings, remaining overlays, chart states, Arabic text scaling and
reduced-motion visuals still need dedicated evidence.
