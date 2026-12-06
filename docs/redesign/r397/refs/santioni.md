# Reference Study — Santioni Spirits ("The Notturno Experience")

> Measured live on `https://santionispirits.com` via Playwright/Chromium on 2026-12-05 (1440x900, 1920x1080, 390x844, 360x740; evidence in `~/ulara-evidence/r397/refs/`).
> Purpose: study craft, mechanics, timing, and art-direction grammar. **Zero code, assets, shaders, audio, or text are reused.**

## 1. Live Technical & Network Profile (Observed)
- **Desktop (`1920x1080`):** Single entry script (`183,263` bytes), minimal HTML document (`6,392` bytes, `lang="en"`, dark ground `rgb(29, 29, 29)`), custom display font `"Charles Rosie Regular"`. Frame times steady at `p50 = 16.7ms`, `p95 = 16.8ms`.
- **Headless Mobile / Weak-GPU Behaviour (`390x844`, `360x740`):** Served a hard `"Your browser is not supported"` (`#121218`) gate with `0` interactive fallbacks (`interactiveCount: 0`).
- **Lesson for Ulara (where we beat it):** Never show an unsupported-browser wall. Serve full semantic, crawlable Arabic HTML first (<= 40 KB gz), then progressively enhance through a 3-tier ladder (`T2 WebGL2` -> `T1 2D Canvas` -> `T0 Static SVG/HTML twin`).

## 2. Mechanics & Interaction Grammar
- **Gate & Preloader:** Atmospheric opening gate with audio opt-in (muted by default until explicit user gesture) and non-bar organic preload progress.
- **Comic Panel Progression:** Irregular ink-framed panels advance via **press-and-hold** (with a radial progress ring) or pointer/scroll progression.
- **Signature Interaction:** Continuous pointer/touch drawing where dye/liquid flows along the smoothed path and triggers milestone reactions.
- **Transitions:** Iris/portal/vortex polar swirl between acts, leading to a closing gate.
- **Ulara Adaptation (RTL + Input Equivalence):**
  - Reading order and camera travel **right-to-left** (first panel on the right, advancing leftward).
  - Every `ADVANCE` supports **hold (>= 450 ms) OR tap OR Space/Enter/ArrowLeft/PageDown OR wheel/scroll OR swipe**.
  - `prefers-reduced-motion` gets the **T0 Static Twin** with equal narrative and clickable/keyboard-navigable 20-station path.

## 3. Art-Direction Grammar
- **Panel Framing:** Seeded irregular ink borders, caption boxes anchored to panel corners, Ben-Day halftone shading, and tone-driven cross-hatching.
- **Colour & Type:** Flat saturated colour fields (in Ulara: flat **crimson** `#C82924` / `#BE261E` with **paper** `#F3F1E9` and **gold** `#AE9C74` hairlines), paired with monumental condensed display typography (`Jomhuria`) and crisp editorial/UI type (`Amiri` / `IBM Plex Sans Arabic`).
- **Pacing:** ~12–25s per act, ~90–120s total, persistent skip & header «ابدأ» CTA at all times.
