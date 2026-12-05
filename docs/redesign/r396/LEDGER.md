# r396 — LEDGER

The audit record for the whole app. One row per route in
[`LEDGER-table.md`](LEDGER-table.md) (134 routes + 13 layouts = the 147 `tsx`
files under `apps/mobile/app/**`).

## 1. Instruments used in this round

| instrument | scope | result on this head |
|---|---|---|
| `src/test/render-net.test.tsx` | every route, signed out | PASS |
| `src/test/authed-net.test.tsx` | 133 routes × {500, empty} = 266 cases, signed in, role-correct | PASS |
| `src/test/poisoned-net.test.tsx` | every route with a broken transport | PASS |
| `src/test/a11y-labels.test.tsx` | every route: every interactive node has a name | PASS (0 unnamed) |
| **`src/test/target-size.test.tsx` (new, r396)** | every route: every interactive node's declared box vs the 44 dp floor | PASS (**0 undersized**, 134 cases) |
| `src/test/navigation-stability.test.tsx` | the shell never remounts a tab | PASS |
| `src/components/ui/pressables.test.tsx` (new) | the Button touch box under Dynamic Type | PASS (3 cases) |
| `src/design/contrast.test.ts` | the palette's real pairs, both themes | PASS |
| `npx expo export` android + ios | bundle budget | 7.50 / 7.50 MB of 8.00 |
| `npm run contract-check` | every consumed endpoint exists | PASS, 0 drift, 253 routes |
| `npm run tokens:check` | generated tokens + icons + dark splash | PASS, byte-identical |

## 2. The direct changes (what this round actually altered)

| file | change | why (evidence) |
|---|---|---|
| `src/components/ui/pressables.tsx` | Button: fixed `height` → `minHeight: max(height, 44)` + vertical padding | Fixed height × font scale = clipped label at 2.0 on the app's most-used control. At scale 1.0 the resolved box is unchanged. |
| `src/components/ui/data.tsx` | `LedgerRow` floor → `scaledTouchFloor()` | The row grows with the reader's text size instead of shrinking under it; identical at 1.0. |
| `src/components/ui/states.tsx` | `ErrorState` / `OfflineState` / `OfflineBanner` → `role="alert"` + polite live region; `Skeleton` bones hidden from the a11y tree | A silent pixel swap is not a status message (WCAG 4.1.3); placeholder boxes must never be read out. |
| `src/test/target-size.test.tsx` | new route-walking touch-floor net | The brief's 44 dp claim had no instrument across the tree; now it does. |
| `src/components/ui/pressables.test.tsx` | new | Pins the Dynamic Type fix so a future "restore the 48px pill" PR fails loudly. |
| `src/components/ui/states.test.tsx` | +4 cases | Pins the announcement layer. |
| `src/test/route-harness.tsx` | new — the shared route discovery + signed-in mount (used by the label and touch-floor nets) | jscpd flagged the duplicated scaffolding when the second net landed (242 → 244 duplicate blocks); one harness is the honest fix, not a ratchet bump. |
| `src/test/a11y-labels.test.tsx` | re-keyed onto the harness (same assertions, same cases) | no coverage change |
| `app/dev-gallery.tsx` | new dev-only primitives gallery | R3's inspection surface; guarded, unlinked, honest in production. |
| `docs/CONTRACTS.md` rule 12, `src/design/semantic.ts` | shadow clause re-keyed to the web canon | The old text contradicted the shipped Card and `DESIGN.md`; see HANDOFF §5. |
| **`src/design/layout.ts`** (new) | `CONTENT_MAX_WIDTH`, `layoutClassFor`, `useLayoutClass`, `contentColumn` | The tablet cap was a raw `maxWidth: 640` in TWO files (tab row, student dashboard) and nowhere else — every other screen full-bleed-stretched on a tablet. Measured by grep: 2 occurrences, 2 different reasons, one number. |
| **`LargeTitleScreen` / `Screen` / `DataList` / sheet content** | read `contentColumn` | R7's "real large-screen layouts": 4 shells + 2 page-level scrollers (`quality/alerts`, the exam intro) now share the measure; inert below 640 so phones are pixel-identical. |
| **`app/student/(tabs)/dashboard.tsx`** | its local `maxWidth: 640` deleted | The screen was the only one carrying the number; it now inherits it. |
| **`src/test/design-law.test.ts`** (new) | 8 static rules over the real tree, each exception documented and self-expiring | The audit found 0 raw hex in screens, 2 physical-prop files, 1 shadow owner, 1 gradient, 1 console, 2 raw caps — all now pinned. Turns the docblock law into something a PR can fail. |
| **`src/design/layout.test.ts`** (new) | 7 cases: class boundaries 600/840, unmeasured frame = compact, cap is a maximum | R7 acceptance needs the thresholds to be the platform's, not arbitrary. |

## 3. Audit passes that found nothing to fix (and are therefore evidence)

- **Web-leftover sweep** (`expo-web-to-native` checklist): no intrinsic
  `<img>`/`<div>`, no `cursor`, no hover-only affordance in `app/**` or `src/**`.
- **Intl sweep**: the only `Intl` use in the app is inside `src/lib/format.ts`
  (the sanctioned, fallback-chained door). No raw `toLocale*` call anywhere.
- **`console.*`**: one `console.warn` in `src/design/theme.tsx` on a failed
  store rehydrate — a deliberate diagnostic on a failure path, not debug noise.
- **`as any`**: zero in `app/**` and `src/**` outside tests.
- **Raw hex**: the only non-token colour literal is the Card's shadow colour
  (the canon tier) — everything else resolves through `usePalette()`.
- **List performance checklist**: `DataList` rows are memoised, keys are stable,
  callbacks hoisted; images go through `expo-image` with explicit sizes.

## 4. Route table

See [`LEDGER-table.md`](LEDGER-table.md) — 134 rows, each naming its proof.
Status vocabulary: **standard** = renders the shared grammar with no divergence
found by the four nets; **migrated** = additionally changed in this round.
