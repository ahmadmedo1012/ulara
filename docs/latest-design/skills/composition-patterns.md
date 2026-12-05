# composition-patterns — applied

Scope: component composition (`components/primitives`, `overlays`, `landing`).
Method: the skill's compound-component + "state lives with the owner" rules.

Findings
1. Compound components exist where a family shares state (`StatStrip`/`LedgerRow`, the sheet family),
   with context rather than prop drilling.
2. Overlays own their open/close state contract and expose a single `onClose`; callers never
   re-implement focus/escape.
3. `Pill` renders a `<span>` when it has no `onClick` — a primitive that refuses to lie, which is the
   skill's "the component enforces the semantics" rule.

Status: applied as a review; no change.
