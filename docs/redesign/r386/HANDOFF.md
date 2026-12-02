# r386 — HANDOFF (lanes, status, cross-lane requests)

Round: «zero visual tolerance» — eyes first, detectors second. Owner judged r385
as under-delivering (6 point fixes + a self-softened detector). This round fixes
what the eye sees and restores a strict ruler.

## Lanes (disjoint paths)

- **Lead (me):** `frontend/src/styles/shared/**`, `components/primitives/**`,
  `shared/design-tokens.json`, `tokens/**`, the RULER (`detect.mjs`/`sweep.ts`),
  stress fixtures, `CONSISTENCY.md`, `/__design`, `DESIGN.md`, integration, final
  verification. Commits: number fix `8b750426`, RULER+stress `1114fbaa`.
- **Sub-agent A — PAGES (web):** `frontend/src/pages/**` + page styles
  (`student,teacher,admin,owner,institutional,colleges,competitions,campus,ai,
  player,research,plates,legal,auth`). Eyes-first recompose of the 50 density
  pages + learning journeys + public site + shell. Ledger `LEDGER-a.md`.
- **Sub-agent B — MOBILE + cross-browser:** `apps/mobile/**` UI + WebKit/Firefox
  sweeps of the web. Ledger `LEDGER-b.md`.

## Status (rolling)

- [x] Number rendering normalized (quantities tight tabular, codes mono) — `8b750426`.
- [x] Strict RULER + exemption audit — `RULER.md` (`1114fbaa`).
- [x] Stress fixture set (long names / 12-digit / badges / 0-1-200 rows / bidi) — `1114fbaa`.
- [x] CONSISTENCY measured (foundation disciplined; token-collapse program named) — `CONSISTENCY.md`.
- [ ] Sub-agent A: pages eyes-first + density (in progress).
- [ ] Sub-agent B: mobile + cross-browser (in progress).
- [ ] Token-set collapse (radius 8→5, shadow 6→3, font-size 10→9) — AFTER A's pages
      stabilize (collapsing mid-pass would destabilise A's live measurements).
- [ ] `/__design` + `DESIGN.md` final scales (after the token collapse).
- [ ] Pixel baselines regenerated (one late commit).
- [ ] `FINAL.md` + Arabic report.

## Cross-lane requests (not mine to edit)

- **`.github/workflows/**`, `scripts/` gates, ceilings, baselines wiring:** request
  here; a remote agent integrates them.
- **`backend/**`:** out of scope for this visual round.

## Rules binding all lanes

`main` only, rebase before each push, never force-push, no secrets in files/logs,
never write the private reference name/domain anywhere (zero-trace). Never fake
green (no overflow:hidden / display:none / clipping / shrinking text / letter-spacing
on Arabic). Behaviour/roles/RTL/a11y binding; never edit a behaviour test to pass.