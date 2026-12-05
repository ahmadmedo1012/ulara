# web-design-guidelines — applied

Scope: shared controls + document shell (`styles/base.css`, `styles/components.css`).
Method run: the bundled rule list in `references/command.md`, applied to the control layer.

Findings
1. `touch-action` was used only on drag surfaces (pdf, player, sheet). Interactive controls
   lacked `manipulation`, so the legacy double-tap-zoom delay applied to every `.btn` on
   touch. FIXED in `styles/components.css` (`.btn`).
2. Already compliant: `-webkit-tap-highlight-color: transparent` (html), `overscroll-behavior-y`
   (body) + `overscroll-behavior` in 8 sheets, `color-scheme` light/dark, `autocomplete` and
   `inputMode` on the auth inputs, `-webkit-text-size-adjust: 100%`, `text-underline-offset`.
3. No `transition: all`, no `outline: none` without a visible focus successor (r393 focus law).

Status: finding 1 implemented; 2-3 verified.
