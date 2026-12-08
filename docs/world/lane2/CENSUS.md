# Lane 2 — Public pages baseline CENSUS (before the world rebuild)

Method: built SPA (`vite build` + `vite preview`), Playwright at 390/768/1440 px ×
light/dark, mock transport installed, intro skipped, slow full-scroll then re-shot
(120 shots in scratchpad `render/baseline/`), plus a vision review of the 11 key
shots (`render/vlm-census.json`). JS console + horizontal overflow recorded per shot
(`render/baseline/report.json`). This file is the distilled census; scratch evidence
stays out of the repo.

## Machine findings (all pages, both themes, all widths)
- No horizontal overflow > 1 px anywhere (good baseline hygiene to keep).
- `colleges*`: the census recorded a `setAttribute`-of-null TypeError —
  RETRACTED after three live reproductions on the rebuilt branch (empty data,
  501-error mocks, scroll walk) showed ZERO page errors; it was the census
  harness's own `data-theme` init racing the page, not a product bug.
- API 501s on unmocked endpoints surface raw `(MOCK_NOT_IMPLEMENTED)` developer
  strings on /colleges (visible to users) — error states are not designed.

## Vision review — key pages (light, 390 + 1440)
| Page | Verdict (defects found) |
|---|---|
| `/` landing | headline clipped at edge; card mockup clipped top+bottom; CTA labels duplicated/garbled (the riveted double-text stamp); toggle labels duplicated; CTAs misaligned heights; text over dune photo low-contrast; big empty band |
| `/auth` | headline glyphs collide/garbled; demo-accounts panel clipped at card bottom + rows cut mid-text; emails wrap mid-word; blank column; low-contrast link; icon misalignment |
| `/auth` 390 | headline words joined; close × overlaps text; eye icon overlaps dots; popup clipped at bottom |
| `/colleges` | hero headline clipped at top border; wireframe clipped; star overlaps frame; CTA styles inconsistent; raw MOCK_NOT_IMPLEMENTED string visible; garbled footer |
| `/campus` | headline glyph collisions + orphaned glyph fragment; gold line clipped; ~60% empty left half at 1440; stat tiles bottom-clipped at 390; stray help button |
| `/app` | blank strip below header; gold rule collides with word; bidi garbling of "iOS"/"APK"; text on ruled background noisy; lines clipped at edge |
| `/404` | stray blank strip; "@ الصفحة غير موجودة" odd pairing; two misaligned heading lines; gold word low contrast; huge empty blob |
| `/__brand` | bidi mixing garbles Latin tokens; split filename lines; diagrams clipped; coordinate labels overlapping glyph |
| `/auth` demo | modal overflow, clipping, half-visible credentials |

## Structural defects (code-level, cross-page)
1. **Type stamp defect**: the landing's `RivetedLabel` renders the label TWICE
   (stacked) — vision review reads it as duplicated/garbled text. Retired with the
   andrew surface.
2. **Display font collisions**: Jomhuria/Reem Kufi display sizes with diacritics
   render overlapping glyphs on several pages (vision-reported repeatedly) — the
   rebuild uses Reem Kufi at contract scale with generous leading, no letter-spacing,
   and long-line wrapping rules.
3. **Clipping everywhere**: cards/panels clipped at viewport and card edges
   (fixed-height mockups inside fixed-height parents).
4. **Bidi mixing**: raw Latin (iOS, APK, filenames, MOCK_NOT_IMPLEMENTED) inside
   Arabic sentences without isolation marks — needs `<bdi>`/isolation and Arabic-first
   labels.
5. **Inconsistent CTA grammar**: pill vs filled vs outline mixed on one page; heights
   differ.
6. **Empty/unbalanced regions**: 40–60% blank canvas areas at 1440 on /campus, /app.
7. **Error/empty states not designed** (raw API error strings on /colleges).
8. **Themes**: dark variants repeat the same defects (structure-driven).

## Post-rebuild expectations
Every defect class above is a named check in the final sweep (see FINAL.md): no
duplicated-text stamps, no clipped mockups, no bidi garbling, no raw error strings,
balanced compositions at all widths, one CTA grammar (tactile contract).
