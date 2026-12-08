# Lane 3 — Census (student + teacher route families, BEFORE state)

Full-resolution captures: `census/` (git-ignored — regenerate with `scripts/world/lane3-census.mjs` + `lane3-census2.mjs`; 55 route families × {390, 768, 1440} × {light, dark}).
Method: real SPA + hermetic mock transport (`tests/e2e/fixtures/{mock-transport,api-fixtures}`), intro skipped, `ar-LY`, reduced motion.

## Current identity (rejected)
Warm cream + near-black + crimson red; "sheet system" (r319): 7px frame + grain, mono-indexed section bars `[02] اليوم ─── 03`, hairline ruler gauges, square mono status chips, hatched empty cells, editorial giant mastheads. Vision review summary: "strong direction, rough finishing" — but it is NOT the world contract (no amber signal, no tactile press, hard corners, mono/bracket noise, red accents fighting purple/pink leftovers).

## Defect ledger (found in captures; verified per family)

### Cross-cutting
- **Accent chaos:** crimson red + purple + pink + black fills compete on the same screen (course detail hero banner mixes 3 accent colors).
- **Progress bars:** three different anatomies (black slab, grey+black two-tone, hairline+end-tick) — read as placeholders, not progress.
- **Mono/bracket noise:** `[01]` Latin brackets glued to RTL titles (bidi artifacts), mono codes duplicated in rows (CS-201 twice per row).
- **Sidebar (LANE 1 — REQUESTS.md):** orphaned "STU" box + stray chevron + cramped theme toggle at the bottom; red sliver on active item.
- **Status chips inconsistent:** filled vs outlined treatments for the same semantic class; square mono chips.
- **Numerals:** mixed Latin/Arabic-Indic in single strings; time ranges with mixed-direction dashes.
- **Dead space:** sparse pages (schedule: 2 items stretched over a viewport; 70–90px gaps) vs. clipped content elsewhere (courses table cut mid-row, quiz text bleeding past viewport).
- **Player:** red 2px outline around video frame reads as a validation error; keyboard chips float ungrouped; 00:00/00:01 placeholder reads broken.
- **Dark theme:** active nav pill flips to glaring white; card/page surfaces barely distinguishable; hero seam visible.
- **Mobile:** stats wrap into confusing 2×2 without dividers; filter chips ragged 2-row wrap; bottom tab labels cramped; cards clipped mid-content with no scroll affordance.

### Per-family highlights (all families captured)
- **student/dashboard**: hero lecture card dark block + confusing 0–100 ruler; semester bar reads as table (45% vs 16/16 mismatch); sidebar clutter.
- **student/courses**: stats row dead-left-space; table checkboxes unaligned; progress black slabs; code duplicated; clipped bottom row.
- **student/course-detail**: progress banner 3-color fight; stats RTL order inverted; green chip vs red-outline chip inconsistent; 90px dead band.
- **student/lecture-player**: broken playlist alignment (timestamp glued to border); floating keyboard chips; red frame outline; bracket artifact in title.
- **student/schedule**: giant sparse gaps; today block too heavy; "01" counters in inconsistent corners; tanween typo report (to verify in source).
- **student/online-exams, results, library, calendar, matrix, research, training, labs, mooc, jobs, payment, webinars, skills, gamification, downloads, university, social, map, ar, community, competitions, achievements, document**: captured at all 6 variants each (see census/ folder); common issues = old identity + the cross-cutting ledger.
- **teacher/***: KPI strip uneven baselines; lopsided two-column; orphaned CTA floating between columns; duplicated warning icons; 3 corner languages on one screen; grading/exam workspaces dense but visually noisy (hairlines + mono + red).

## After-state census
Re-captured with the same script at the end (see FINAL.md per-surface before/after and scores).
