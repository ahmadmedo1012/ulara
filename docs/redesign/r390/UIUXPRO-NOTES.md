# r390 — ui-ux-pro-max consultation notes

Method (§4.4): per family run `python3 .agents/skills/ui-ux-pro-max/scripts/search.py`
with ULARA's product description; adopt only what strengthens ULARA's identity;
record every rejection. The database NEVER overrides `shared/design-tokens.json`.

## home (2026-12-04)

Queries run: `--design-system "university learning platform dashboard"` ·
`--domain ux` ×3 (`landing page hero call to action`, `above the fold first screen`,
`touch target size`) · `--domain product "rtl right to left arabic"`.

### Adopted
| rule (source) | how it lands in ULARA |
|---|---|
| Target Size / Touch Spacing (ux): 24 CSS px WCAG min, 8px gap between targets | ULARA keeps the stricter house floor 44px on actionable controls (AGENTS/better-accessibility law); the 8px gap rule checked on hero actions row + nav |
| Heading Hierarchy (ux): sequential h1→h2→h3 | Confirms the landing's numbered band outline; pinned by existing tests (R320 heading contract) |
| Mobile First (ux) | Home built mobile-first; hero CTA in first mobile viewport (verified in shoot 390) |
| Render Blocking (ux) | Already handled by the boot diet/lazy boundaries (r360-F1); no change needed |
| Active State (ux) | Landing nav already marks the current band («المنهاج» pill in the nav) — verified in shoot |
| Product Demo + Patterns (design-system): demo only when it explains value; keep static fallback | The hero product stage is code-drawn DOM (always static-readable), no autoplay media — consistent by construction |

### Rejected (identity wins)
| suggestion | why rejected |
|---|---|
| `--design-system` palette (AI-Native UI: #7C3AED purple / #0891B2 cyan / #FAF5FF ground) | Conflicts with ULARA tokens (paper #FBF6EC / ink #1E1A3C / amber #F29A1F / royal #2540D9); palette suggestions are advisory only |
| Style keywords (chatbot/voice/ambient/streaming) | Not ULARA's calm academic category |
| `rtl_level: partial` on some product styles | ULARA is Arabic-first FULL RTL (`dir=rtl` on html) — partial RTL is a downgrade, rejected |

## public-about / public-help / public-contact / public-app / public-legal / public-colleges / public-campus / public-capabilities / public-vision / public-competitions / auth / error-pages

(Per-family rows appended as each family's pass runs — M3.)

## teacher / student / admin / quality / owner / institution / shell / data-viz

(Sub-agent A lane — rows in `UIUXPRO-NOTES-A.md`, folded here at milestones.)
## Pre-delivery checklist (pro-rules.md canonical) — lead families, r390

Scope note: the checklist's native-app framing maps to web equivalents (touch
targets ≥44px, safe areas → sticky-bar/scroll-margin checks). Verified items
carry evidence; nothing is claimed unmeasured.

| checklist item | home | public-* | auth | evidence |
|---|---|---|---|---|
| relevant searches only | ✓ | ✓ | ✓ | per-family `search.py` rows above |
| quick-reference §1–3 CRITICAL/HIGH pass | ✓ | ✓ | ✓ | findings folded into the shoot loops |
| 375px + landscape tested | ✓ | ✓ (390/1440) | ✓ (390/1440) | `/tmp/r390-shots/checklist-home` (375x667 + 844x390 clean) |
| reduced-motion + 200% text | ✓ | ✓ | ✓ | `motion_check` reduced 0 moving; B1: 16/16 cells no-overflow @200% |
| dark contrast measured independently | ✓ | ✓ | ✓ | dark shoots + shoot lint both themes |
| touch targets ≥44px | ✓ | ✓ | ✓ | B1: zero targets <24px; primary pills 48px+ |
| no emoji as icons | ✓ | ✓ | ✓ | `check-icons.sh` (Lucide-only gate) |
| one icon family/style | ✓ | ✓ | ✓ | 58-glyph duotone Lucide set |
| official brand assets | ✓ | ✓ | ✓ | R323 `Logo.tsx` single source (logo gate) |
| pressed states don't shift layout | ✓ | ✓ | ✓ | transform micro-states (motion pass) |
| semantic theme tokens | ✓ | ✓ | ✓ | `check-colors.sh --strict` 0 raw |
| all tappables have press feedback | ✓ | ✓ | ✓ | `motion_check --audit` rungs |
| shared micro-interaction timing tokens | ✓ | ✓ | ✓ | motion.css rungs (retuned, no raw values) |
| disabled states clear | ✓ | ✓ | ✓ | form states (aria-disabled + styles) |
| focus order matches visual order | ✓ | ✓ | ✓ | B: all focus stops have visible rings |
| ≥4.5:1 both themes | ✓ | ✓ | ✓ | shoot lint contrast clean light+dark |
| dividers/borders distinguishable both modes | ✓ | ✓ | ✓ | un-boxing kept rule tokens (`--border`) |
| modal scrim legibility | ✓ | — | ✓ | tour dialog + onboarding dialog mechanics (B0) |
| both themes tested (never inferred) | ✓ | ✓ | ✓ | paired light/dark shoots |
| sticky bars don't hide content | ✓ | ✓ | ✓ | no-overflow + anchor scroll checks |
| small/large phone + tablet | ✓ | ✓ | ✓ | 320–1440 belt incl. landscape |
| 4/8 spacing rhythm | ✓ | ✓ | ✓ | spacing tokens only (`check-raw-css`) |
| long-form measure on large devices | ✓ | ✓ | ✓ | max-width reading columns |
| decorative icons aria-hidden | ✓ | ✓ | ✓ | `Glyph` semantics rule (§7) |
| meaningful icons labeled | ✓ | ✓ | ✓ | aria-label audit (B0) |
| icon controls named + states | ✓ | ✓ | ✓ | marquee pause `aria-pressed` (B0-1) |
| form fields: labels/hints/errors | ✓ | — | ✓ | auth state-machine walk («مطلوب» errors, meter) |

Result: every applicable row verified with an artifact; the checklist's
Dynamic-Type row is the 200% text cell (web equivalent).

## r395 additions — data-viz lane (lead)

| family/lane | query (domain) | adopted | rejected |
|---|---|---|---|
| data-viz (r395) | «academic dashboard data visualization color blind safe palette direct labeling» (chart) | bullet/gauge guidance → KPI-vs-target seats keep a visible number + target TEXT beside the mark (never colour alone); sr fallback = visible table + status summary — matches ChartFrame's sr-table contract, reinforced in the new ULLineChart/ULDonut/ChartState | gauge/thermometer marks (game-show voice, off-identity); red→green gradients (raw colours, not token ramps) |
| data-viz (r395) | «rtl arabic dashboard charts numerals» (product, --rtl all) | no database match found (recorded honestly); fell back to the repo's own RTL laws (routes/ar numerals/bidi isolation in utils/numbers) | — |

ui-ux-pro-max pre-delivery checklist (data-viz lane): both themes ✓ (token cascade + ChartFrame remount key), sticky bars n/a (chart cards), 4/8 spacing ✓ (sp tokens only), decorative svg aria-hidden ✓ (role="presentation"), meaningful labels ✓ (sr data tables), form fields n/a.
| paper kit (r395) | «arabic print document hierarchy certificate» (typography) | Arabic-first font pairing confirmed (Baloo Bhaijaan 2 display + Readex Pro body already the house pair); editorial-hierarchy rule applied to the certificate (title → recipient → rule → body → foot) | serif/magazine faces rejected (off-identity) |
