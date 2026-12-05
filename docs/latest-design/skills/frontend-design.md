# frontend-design — applied

Scope: whole product — type pairing, palette, layout grammar (landing + shell + role pages).
Method run: the skill's two-pass plan→review→build, applied as a critique of the shipped system.

Findings
1. Type: two families only (Baloo Bhaijaan 2 display / Readex Pro body) — the skill's
   "one or two, clearly distinct" rule holds (`styles/fonts.css`, 18 faces).
2. Faux-weight risk: `font-synthesis` was absent, so any missing cut would be synthesized —
   it smears joined Arabic letterforms instead of thickening them (the skill's "drawings,
   not stretch" principle). FIXED in `styles/base.css` html rule.
3. Palette: warm paper + indigo ink + one amber signal is a deliberate, subject-specific
   system (university, Arabic-first), not a template default. No change.
4. Motion: one orchestrated page load + dealt moments, not per-section fade-ups — matches the
   skill's "single orchestrated moment" rule (`styles/motion.css`, `lib/motion/*`).

Status: finding 2 implemented; 1/3/4 satisfied with evidence above.
