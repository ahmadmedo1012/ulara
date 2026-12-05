# r396 — HANDOFF

## 1. API NEEDS

**None.** Every screen touched in this round reads the existing contract;
`npm run contract-check` reports 0 drift against `backend/src/http/routes/**`
(253 routes). No screen was built against an endpoint that does not exist.

## 2. Native fingerprint changes

**None.** `app.config.ts` is untouched — no plugin, permission, icon, bundle
id, versionCode rule or scheme change. The only new route is a JS file
(`app/dev-gallery.tsx`), which does not alter the native graph. A new native
build is therefore **not** queued by this branch; the JS ships through the
normal binary/OTA path.

## 3. Dependencies

**None added** (see `DEPS.md`). `package.json` and `package-lock.json` are
byte-identical to `origin/main`.

## 4. Workflow / CI routing needs

Nothing changed, but the standing fact is worth restating for the integrator:
`mobile.yml`'s fast lane triggers on pushes to `main`, on `pull_request`
touching `apps/mobile/**`, `shared/**`, and on manual dispatch — **not** on a
push to this branch. The branch therefore ran the whole ladder locally
(`apps/mobile/scripts/fast-lane.sh` + `scripts/brand/zero-trace.sh` +
`scripts/deadcode/check.sh`) and the PR is the lane's trigger.

**Measured routing fact:** a pull-request event produced **no** `mobile.yml`
run for this PR even though the PR touches `apps/mobile/**` (the workflow's
`pull_request` paths filter should match; no `pull_request` run exists in the
repository after 2026-12-04). The lane was therefore dispatched explicitly on
the branch ref — run 47470261468, lane `fast`, **PASS** on head `709d0338`.
Whoever owns `.github/workflows/**` should check why the PR lane did not fire
for this branch; nothing was changed here.

No workflow file was edited. If the owner wants branch pushes to run the
mobile lane, that is a `mobile.yml` change and belongs to the integrator.

## 5. Conflicts found between docs and measured reality

| where | said | measured / canon | action |
|---|---|---|---|
| `apps/mobile/docs/CONTRACTS.md` rule 12 | "The r369 radius ladder. **No shadows.** No gradients." | The web canon (`DESIGN.md`, `frontend/src/styles/tokens/tokens.css` `--shadow-*`) and the shipped `Card` both use one soft shadow tier; r369's identity is "22px cards on the soft shadow". The "no shadows" clause was stale. | **Re-keyed**: radius ladder + the single canon shadow tier are law; gradients stay banned. Recorded in `DESIGN-MOBILE.md` §1. |
| `apps/mobile/src/design/semantic.ts` docblock | "Elevation WITHOUT shadows — cards rise by a surface step + a hairline frame" + `SHADOW_KEYS` described as forbidden | same as above | The exported `SHADOW_KEYS` constant is **kept** (it is what the no-ad-hoc-shadow rule checks); its comment now says the card tier is the one licensed shadow, not that no shadow may exist. |
| `docs/mobile.md` §1/§3 | already corrected in r371 (cream/indigo/amber canon) | still correct | the identity was; its elevation sentence still said «بلا ظلال» → re-keyed in the same change (this section's first row) |
| `scripts/deadcode/check.sh` on `origin/main` | 9 counts at baseline | **1 regressed**: `jscpd.duplicateBlocks 242 → 244`. Measured on a clean `origin/main` worktree (`frontend/src`, the pinned `jscpd.json`, the pinned jscpd 5.4.2): **origin/main alone reports 244 clones**. This branch touches no `frontend/**` file, so the regression predates it; paying it down is frontend-seat work. | Not repaired here (out of seat). The PR's `deadcode-ratchet` check will be red **for the same reason it is red on main**; the evidence is above so the integrator can decide (re-pin after a real pay-down, or fix the two clones). |
| `scripts/brand/zero-trace.sh` on `origin/main` | PASS expected | **FAIL**: two prior-round docs (`docs/redesign/r390/HANDOFF.md`, `docs/redesign/r391/BRANCH-DISPOSITION.md`) each carried the retired branch name once, in prose | The gate is repo-wide law (deletion, never whitelisting). Each occurrence was replaced with the neutral word `retired` — **one token per file, nothing else changed** — because the zero-trace job runs on every PR and a red gate there is not a mobile-owned exemption. Flagged here so the r390/r391 owners know their prose was re-keyed, not rewritten. |

## 6. Residual risks the reviewer should know

1. **No device evidence this round.** There is no `adb`/`emulator` in this
   environment, so no cold-start, jank, p95 frame, APK-size or VoiceOver claim
   is made. `PERF.md` §4 lists the exact instruments. If a reviewer needs those
   numbers before merge, they must be produced on `android-apk.yml` /
   `mobile-capture-r366.yml` artefacts.
2. **The `target-size` net reads declared boxes, not laid-out boxes.** jest has
   no layout engine. It catches a screen that *pins* a control below 44 dp; it
   cannot catch a row that collapses because of a long string. That is still the
   right instrument for the class it covers, and it is stated as such in the
   test's docblock.
3. **`target-size` alone does not exit jest cleanly** — the same known wart
   r371 logged for `authed-net` (open handle in the student dashboard cases).
   The full suite exits normally; `--forceExit` was deliberately not added.
4. **`app/dev-gallery.tsx` is enumerated by the route nets** (like every other
   route). It renders its full specimen sheet under jest (`__DEV__` is true
   there) and the honest notice in a production export (`__DEV__` false). No
   data, no network, nothing personal.
