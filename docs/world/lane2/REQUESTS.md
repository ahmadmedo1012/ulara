# Lane 2 — REQUESTS to lane 1 / the integrator

1. **Root unification**: the world contract's rem ladder assumes a 16px root;
   the app's fluid root (0.5787vw) belongs to in-app surfaces. Lane 2 re-anchors
   its own pages via `html:has(.w2-root) { font-size: 16px }`. Proposal: lane 1
   decides ONE anchor strategy at integration (either scope fluid root to app
   surfaces only, or re-express the contract in the fluid root).
2. **OG meta**: a new original OG image ships at `public/og/ulara-og-world-1200x630.png`
   (also copied over `public/brand/ulara-og.jpg`). `index.html`'s og:image tag
   already points at `/brand/ulara-og.jpg`, so it now serves the world art —
   per-family OG variants need the shared head (lane 1).
3. **SurfaceShowcase seats** (`components/campus/**`, lane 3): contrast + internal
   header wrapping need their attention (census finding, kept out of my lane).
4. **Theme store persistence** uses JSON-format localStorage (`ulara-theme`);
   documentation/tests should use `JSON.stringify({state:{mode:'dark'},version:0})`.
5. **Plates gallery**: a dedicated world-plates page (exhibiting the 16 new state
   pieces + shape grammar) is integration-time polish; current /__plates keeps
   the r359 architectural set.
6. **`colleges` null-element crash** (`setAttribute` of null) exists on main;
   visible in the baseline census — the colleges surface's own effect needs a
   lane-1/3 fix or lands with the P3 re-skin verification.
