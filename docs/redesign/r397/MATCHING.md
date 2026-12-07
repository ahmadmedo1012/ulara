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

## 4 · Delta matrix (lead-read, updated per lane report — measured facts only)

### Wave-8 lead survey (fresh load, dev :53198, skip flags, light mode)

Evidence: `~/ulara-evidence/r397/matching/mysite/01..09*.png` (full pass over
the landing sheets), reference live frames: `~/ulara-evidence/r397/matching/live/`.

| finding | measured seat | verdict |
|---|---|---|
| **F-land-pastels**: the whole landing document still prints the retired soft-UI grammar — pastel gradient blobs (lavender/pink hero bg, mint `w369-show` band), soft gray drop shadows on cards/pills, gold-gradient display type, colored icon chips (purple/blue/red rounded squares), purple progress bar | hero `05-hero-after-fonts.png`, show `06-show.png` | BLOCKER for «المطابقة شبه الكاملة» — the L-1 lane owns the re-seat: flat ink on paper, hard offset keylines, engraved frames, no gradients, no soft shadows |
| **F-land-fonts-flash**: with the intro/experience skipped, the first frames of the landing paint blank paper — the h1/topbar text appears only after the font swap (`05` blank at capture, `04→05` the same frame seconds later) | capture pair `04`/`05` | the hero entrance must not depend on a late font swap; L-1 to verify `font-display` behaviour on the display faces and keep the first paint inked |
| experience idle-arm works as designed: fresh load → landing first, experience layer only after the idle window (found `w369-exp-open` collapsing the document only after idle) | DOM probe, `bodyH` 19953 vs 800 | correct; no action |
| footer prints a dark starfield with a soft radial glow + gold-gradient wordmark + rounded pill chips | `09-retail.png` | same retired grammar; part of the L-1 re-seat scope |

### Lane results (appended as each lane lands)
