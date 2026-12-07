# r397 — the near-perfect matching program («مطابقة شبه كاملة للمرجع»)

> Owner: lead · status: ACTIVE · the playbook for the matching phase.
> Grounding: `refs/santioni.md` (the measured reference study), `frontend-atlas`
> (motion personality, hero orchestration, scroll choreography, transitions,
> micro-interaction tuning table), `taste-skill` (one section per screen, equal
> edges, a hero entrance and 1–2 dealt moments per page, real-browser finish
> gate), `ui-ux-pro-max` (hierarchy/states/contrast review pass),
> `impeccable` (critique loop). ZERO assets/text/shaders reused — craft and
> grammar only, as `refs/santioni.md` mandates.

## 1 · The five matching surfaces (measured, one lane each)

| # | surface | reference grammar (measured) | our seat | the near-perfect bar |
|---|---|---|---|---|
| M1 | **Pacing & hold** | ~12–25s per act, ~90–120s total; press-and-hold with a radial progress ring; every ADVANCE = hold≥450ms OR tap OR key OR wheel OR swipe | `engine/*` intents, `LiveTierMonitor`, the hold ring | act timing within ±20% of the reference profile; the ring's fill curve matches a 450ms hold feel; skip always visible |
| M2 | **Panel framing** | seeded irregular ink borders, caption boxes anchored to panel corners, Ben-Day halftone shading, tone-driven cross-hatching | `art/BeatPlate.tsx` SCENES/TEXTURES | every one of the 24 plates carries an irregular (seeded, stable) ink frame; captions seat at a panel corner; halftone + hatch present per tone |
| M3 | **Colour & type** | flat saturated fields (crimson/paper/gold), monumental condensed display (Jomhuria), crisp editorial (Amiri/Plex) | tokens.css, the five print families | zero off-family colour anywhere (led by the wave-5 dark re-seat); type ladder on rungs; letter-spacing 0 Arabic |
| M4 | **Transitions** | iris/portal/vortex polar swirl between acts, closing gate | `.exp-vortex-portal`, route ink-wipe | act boundaries read as one continuous print journey — the vortex only on the DOOR beat (23) per the wave-2 close; every other act seam is a wipe/crossfade on the paper |
| M5 | **Gate & preloader** | atmospheric opening gate, audio opt-in (muted default), non-bar organic preload | act 0, the header toggle | the gate reads as a printed cover: wordmark + one engraved frame + «ابدأ»; audio opt-in is explicit and quiet by default |

## 2 · The pairs harness (the measuring instrument)

`scripts/art/fidelity/capture-chapters.mjs` already walks 24 chapters × 2 tiers.
Matching adds: per-chapter SIDE-BY-SIDE pairs (our frame | the reference
grammar card) saved to `~/ulara-evidence/r397/matching/` and a lead-read
delta matrix in this file's §4. The reference captures live in
`refs/*.webp`; where the reference interior was unreachable (mobile gate),
the grammar card is drawn from `refs/santioni.md` §3's recorded values.

## 3 · Lane plan (two agents per wave, one surface pair each)

- **Wave 8 (dispatch now):**
  - **M-lane-1 (M1+M5)**: pacing/hold/gate — engine timing + act-0 cover.
  - **M-lane-2 (M2+M4)**: plate framing pass + act-transition seams.
- **Wave 9**: M3 full audit (the wave-5 lane continues on remaining sheets)
  + the taste-skill finish gate (one-section-per-screen + equal edges on the
  landing and the experience frame) + impeccable critique loop.
- Every lane: real-browser verification (the atlas rule: not watched = not
  done), the capture harness + stylelint baseline exact (0/53/24), full unit
  battery green, one build each, explicit-path commits, honest LEDGER rows.

## 4 · Delta matrix (lead-read, updated per lane report)

(per-lane rows appended as waves land — measured facts only)
