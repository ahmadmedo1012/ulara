# ui-styling — applied

Scope: control styling system — `styles/components.css` (`.btn`, `.input`, `.card`).
Method run: ui-styling's "variants, not one-offs" review.

Findings
1. Buttons are one class with variants (`primary`, `ghost`, `danger`, sizes) plus a wipe
   hover grammar; the `Button` primitive wraps the same classes, so components never fork it.
2. Inputs own a single `.input` contract with the affix/spinner seats in `motion.css`.
3. Nothing in the sampled sheets re-declares a raw colour or radius — the design gates would
   reject it (`check-raw-css.sh --strict`).

Status: satisfied by evidence; one cross-cutting fix landed (`.btn { touch-action }`).
