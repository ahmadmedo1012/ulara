# r385 TOOLING — Open Design + skills audit (L7 checks this every round)

Install path: `/home/rh2011/apps/open-design` (local install, SHA `77b8eb889cf8a27a50d3325029d1b3bee5da0910`). No clone, no copy into the tree, no dependency. Rules are applied, not copied.

## Read (in full, before lane work)

| File | Lane | Status |
|---|---|---|
| `craft/rtl-and-bidi.md` | L1, L2–L5, L6, L7 | read in full (base dir/lang, logical properties, mirrors/non-mirrors, bidi isolates, Arabic `letter-spacing: 0`, body 14–18px/1.5–1.75, forms in RTL, common-mistakes lint list) |
| `craft/state-coverage.md` | L1, L2–L5, L6, L7 | read in full (five required states, form states, empty/error composition, loading thresholds, ARIA/focus, common mistakes) |
| `craft/accessibility-baseline.md` | L1, L2–L5, L6, L7 | read in full (WCAG 2.2 AA floor, 4.5:1/3:1 gates, 24px AA / 44px AAA targets, focus-visible, labels, keyboard/landmarks/heading rules, ARIA discipline) |
| `craft/animation-discipline.md` | L1, L6, L7 | read in full (animate-when rule, 150ms default, duration table, curve vs spring, reduced-motion, repeated/ambient caps) |
| `craft/typography.md` (Arabic parts) | L1, L2–L5 | read in full; Arabic parts applied; waivers below |
| `craft/color.md` | L1 | read in full; waivers below |
| `craft/anti-ai-slop.md` | L1, L2–L5 | read in full; waivers below |
| `design-systems/README.md` | L1 | read (format reference for `DESIGN.md` only: prose + semantic tokens compiled from `shared/design-tokens.json`; no bundled system/brand imported) |
| `skills/review-animations/SKILL.md` + `STANDARDS.md` | L6, L7 | read in full (ten non-negotiables, escalation triggers, remedial hierarchy, findings-table + Block/Approve verdict) |
| `skills/impeccable-design-polish/SKILL.md` | L2–L5 | read (Audit → Critique → Polish → Harden; inspect real page first; few decisive fixes) |
| `skills/web-design-guidelines/SKILL.md` + `references/guidelines.md` | L7 | read (pinned snapshot; output `file:line` findings over `frontend/src`) |
| `design-templates/critique/SKILL.md` | L7 | read (5-dimension rubric philosophy/hierarchy/detail/functionality/innovation, per page at 390 + 1440) |

## Applied (bake into tokens/primitives first, then compose pages from them)

- Scale discipline, line-height, line length, fallback chains, purpose-named tokens, contrast gates, focus-visible, 24px AA target, logical properties, motion tokens, five states on data-accepting primitives — applied via L1 primitives; census in `detect.mjs` clusters computed styles against token steps.
- Materials axis (`materials.mts`, swept by `detect.mjs`): every computed corner must sit on the `--r-*` ladder, and every computed shadow must equal a `--shadow-*`/`--elev-*` token resolved **in that element's own cascade** (scoped overrides included; a custom property's computed value is token text, so it is resolved through a probe). Percent circles and inset-only rings are sanctioned primitives, counted not flagged. Measured: 2242 rounded / 0 off-ladder, 452 shadowed / 0 not token-fed, 28 cells at 390+1440, light+dark.
- `detect.mjs` checkable classes: physical `left/right` in new CSS (allow-list: chart axes, physical icons, status clock), `letter-spacing` on Arabic runs, italics on Arabic, bare `<bdi>` around phone/IBAN without `dir="ltr"`, `unicode-bidi` misuse, `transition: all`, non-transform/opacity animation, missing reduced-motion, >500ms non-cross-screen motion, 24px target floor, one `h1`/no skipped levels — applied as source-lint + sweep detectors (same P0–P3 ranking).
- Voice/identity: no emoji as icons, no invented metrics, no filler copy, no rounded-card-with-left-border, no two-stop hero gradient, Arabic line-height floor `max(dsLh, 1.35×fs)` per repo convention.

## WAIVED (identity wins — the only waivers allowed)

- `typography.md`: Latin letter-spacing table (all-caps/positive/negative tracking) never on Arabic (always 0); px-range type-scale + three-weight 400/510/590 (ULARA tokens + Baloo Bhaijaan 2/Readex Pro decide); CJK overrides irrelevant. Still applied: max 2 typefaces, fallback chains, line length, Arabic body 14–18px with 1.5–1.75.
- `color.md`: one-accent cap (indigo ink + amber signal is the identity), `#0f0f0f/#fafafa/#111` neutrals (warm-paper tokens decide), indigo-as-slop warning (indigo ink intended; raw-hex gates still apply, tokens only). Still applied: contrast gates, purpose naming, no decorative gradients unless an identity token defines it.
- `anti-ai-slop.md`: indigo hex list, 1.6–1.8px monoline SVG (58-glyph duotone wins), serif-display rule, 80/20 soul, Hero→Features→Pricing variation, `data-od-id`/`.ph-img`. Still applied: no emoji icons, no invented metrics, no filler, no left-border cards, no two-stop hero gradient.
- `impeccable-design-polish`: oversized-cards / generic-3-card removals never change 22px radii, pill buttons or card system; paired skills out of scope.
- `web-design-guidelines`: Title Case headings, curly quotes, `…` placeholder style, first/second-person copy, `&` for “and”, `autocomplete="off"` on non-auth, any `overflow-x-hidden` fix (banned by round safety) — Arabic copy follows copy-lint. Still applied: labels, keyboard, focus, forms, safe areas, `Intl.*`, `dvh`, `touch-action`, `color-scheme`.
- `review-animations`/`animation-discipline`: sub-300ms UI budget waived only for preloader, page transitions, desktop pinned scenes, with measured duration + reason recorded at the site; never waived: reduced-motion, transform/opacity-only, no `transition: all`, no `scale(0)`.

L7 verdict: every rule above is either applied (evidence: lane commits + `detect.mjs` census) or waived from the allowed list. An unrecorded rule is a P1 filed to the lane owner.
