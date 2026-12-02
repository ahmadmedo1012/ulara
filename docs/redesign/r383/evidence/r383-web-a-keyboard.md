# r383-web-a — KEYBOARD (first 5 tab stops, /auth + /student/dashboard)

- **Head**: `8c0f3e11` + 3 evidence commits (worktree `/home/rh2011/wt/r383-web-a`)
- **Instrument**: one-off Playwright probe — real `page.keyboard.press('Tab')` ×5,
  per stop records `document.activeElement` selector, `matches(':focus-visible')`,
  computed `outline` (width/style/color) and `box-shadow`. STUDENT dashboard seeded via
  the e2e fixture corpus (`installMockApi` + `seedSession(STUDENT_USER)`); /auth guest.
  Viewport 1280×800, own vite :5185. Matrix: 2 routes × 2 themes × 5 stops = **20 stops**.
  Raw JSON: `/tmp/r383-web-a-probe/keyboard.json` · probe: `/tmp/r383-web-a-probe/keyboard.mts`
  (repro: `cd frontend && npx tsx /tmp/r383-web-a-probe/keyboard.mts`).

## Stop table (selector · :focus-visible · outline)

| stop | /auth light | /auth dark | /student/dash light | /student/dash dark |
|---|---|---|---|---|
| 1 | `a.skip-link.w369-skip` · fv · 3px solid rgb(30,26,60) + shadow | `a.skip-link.w369-skip` · fv · 3px solid rgb(239,233,255) + shadow | `a.skip-link` · fv · 3px solid rgb(30,26,60) + shadow | `a.skip-link` · fv · 3px solid rgb(239,233,255) + shadow |
| 2 | `a.w369-brand` · fv · 3px solid rgb(30,26,60) | `a.w369-brand` · fv · 3px solid rgb(239,233,255) | `button.sidebar-collapse-btn` · fv · 3px solid rgb(30,26,60) | `button.sidebar-collapse-btn` · fv · 3px solid rgb(239,233,255) |
| 3 | `a.p369-nav-link` · fv · 3px solid rgb(30,26,60) | `a.p369-nav-link` · fv · 3px solid rgb(239,233,255) | `a.nav-item.on` · fv · 3px solid rgb(30,26,60) | `a.nav-item.on` · fv · 3px solid rgb(239,233,255) |
| 4 | `a.p369-nav-link` · fv · 3px solid rgb(30,26,60) | `a.p369-nav-link` · fv · 3px solid rgb(239,233,255) | `a.nav-item` · fv · 3px solid rgb(30,26,60) | `a.nav-item` · fv · 3px solid rgb(239,233,255) |
| 5 | `a.p369-nav-link` · fv · 3px solid rgb(30,26,60) | `a.p369-nav-link` · fv · 3px solid rgb(239,233,255) | `a.nav-item` · fv · 3px solid rgb(30,26,60) | `a.nav-item` · fv · 3px solid rgb(239,233,255) |

## Findings

- **`:focus-visible` matched on 20/20 stops.**
- **Visible focus ring on 20/20 stops**: computed outline is always `3px solid` in the
  theme's ink color (light `rgb(30,26,60)` on white, dark `rgb(239,233,255)` on dark) —
  the `:focus-visible` block of `frontend/src/styles/components.css` (and the forced-colors
  `Highlight` twin) painting as written. Stop 1 additionally sets a box-shadow (the
  skip-link's chip).
- **Invisible-focus flags: 0 / 20** — no selector, no screenshot triggered (the probe
  saves one per flag; `/tmp/r383-web-a-probe/kb/` holds only the route-final shots).
- Note (recorded, not a defect): on /auth the first 5 tab stops walk the skip-link →
  brand → top w369 nav links before reaching the form card — honest tab order, the form
  fields sit later in DOM order.
- Verdict: no defect proven by this step; no code change.
