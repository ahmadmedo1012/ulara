# shadcn-theming — applied

Scope: token colour architecture (`tokens/tokens.css`, `shared/design-tokens.json`).
Method run: shadcn-theming's OKLCH + AA method, applied to our token file instead of a
Tailwind theme (no Tailwind in this repo, per the dependency rule).

Findings
1. OKLCH is already the mechanism for the hard cases: `--border-strong` is an OKLCH mix so
   CONTROL borders clear 3:1 in both themes (light #968A77 3.15/3.39 · dark #6A6397 3.34/3.00).
2. The skill's "one source, many themes" shape matches `shared/design-tokens.json` →
   `tokens.generated.css` with a drift gate.
3. Its `@theme` / `hsl(var(--x))` recipes are Tailwind-specific and would add a dependency the
   repo forbids — not imported.

Status: method applied; 1-2 satisfied; 3 recorded as dependency-law conflict.
