# shadcn-theming-components — applied

Scope: component composition + variants (primitives, overlays).
Method run: shadcn's composition principles (a primitive owns behaviour, a caller owns
arrangement; variants are data attributes, never boolean soup).

Findings
1. `Button` takes `variant`/`size`/`loading` and maps to class names — the same "variant, not
   fork" contract. No `cva` needed without Tailwind.
2. Overlays (sheet/modal) own focus, escape and scroll-lock in `components/overlays`, callers
   never re-implement them — the skill's composition rule.
3. `Pill` refuses to render a fake control when `onClick` is absent (`primitives/index.tsx`),
   which is the skill's accessibility guard done in the primitive.

Status: satisfied by evidence; no lawful change.
