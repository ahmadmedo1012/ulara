# frontend-atlas — applied

Scope: the premium-web recipe book, applied selectively to the landing + shell.
Method: the "how" layer — pick the recipe, tune it, keep the project's rules on top.

Findings
1. Modern CSS already in use: `animation-timeline: view()` (4 declarations), `text-wrap: balance/pretty`
   (8/5), `:has()`, `color-mix()`, `@supports` gates, logical properties throughout.
2. Modern CSS NOT yet used and recorded as a follow-up in DESIGN-ADDENDUM (not applied here because
   they would need pixel baselines): `@starting-style` (transition-based entries), `@property`
   (typed custom-property interpolation), `interpolate-size` (animate to `height: auto`),
   container queries (`container-type`).
3. Recipes that would replace the identity (shader heroes, WebGL backgrounds, custom cursors) are
   BLOCKED-BY-LAW: the paper identity + "mascot only in empty/error states" + bundle ceiling.

Status: applied as a recipe audit; 2 recorded as owner-level follow-ups, 3 as law conflicts.
