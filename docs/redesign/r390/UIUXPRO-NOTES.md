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