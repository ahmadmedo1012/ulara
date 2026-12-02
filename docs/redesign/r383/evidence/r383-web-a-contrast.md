# r383-web-a — CONTRAST (effective post-composite, /auth + /auth/register)

- **Head**: `8c0f3e11` + a11y-baseline doc commit (worktree `/home/rh2011/wt/r383-web-a`)
- **Method**: Playwright `getComputedStyle` + WCAG relative-luminance. "Effective
  post-composite" = the element's resolved `color` composited down the ancestor chain of
  resolved `background-color` values until an opaque backdrop (element→card→page→body).
  Var()/color-mix() are browser-resolved by `getComputedStyle`, so the numbers are the
  painted values, not the source tokens. Large-text definition: fs ≥ 24px, or fs ≥ 18.66px
  and fw ≥ 700. Thresholds: **4.5 body / 3.0 large (AA)**.
- **Matrix**: 2 pages × 2 viewports (390×844, 1440×900) × 2 themes (light, dark) × 5 pairs
  = **40 measurements**. `/auth/register` step 2 is reached by clicking the first role
  card (the form fields — labels — exist only in the form step); the role-card pairs are
  measured on step 1. Raw JSON: `/tmp/r383-web-a-probe/contrast.json` (probe script
  described below; self-contained, boots its own vite on :5183).
- **Result: 40/40 PASS. No palette changes made.** Global minimum across the matrix:
  **5.66:1** (`.form-label` light) — above the 4.5:1 AA floor with headroom.

## Table (ratio per page × viewport × theme; thr = 3 for the large title, 4.5 otherwise)

| pair (selector) | /auth 390 light | /auth 390 dark | /auth 1440 light | /auth 1440 dark | /register 390 light | /register 390 dark | /register 1440 light | /register 1440 dark |
|---|---|---|---|---|---|---|---|---|
| title h1 large (`.auth-form-title`) | 16.56 | 14.6 | 16.56 | 14.6 | 16.56 | 14.6 | 16.56 | 14.6 |
| form-sub (`.auth-form-sub`) | 5.81 | 10.72 | 5.81 | 10.72 | 5.81 | 10.72 | 5.81 | 10.72 |
| form-label (`.form-label`) | 5.66 | 7.61 | 5.66 | 7.61 | 5.66¹ | 7.61¹ | 5.66¹ | 7.61¹ |
| input value text (`.auth-input`) | 16.56 | 14.6 | 16.56 | 14.6 | —² | —² | —² | —² |
| role-card title (`.role-card-title`) | —² | —² | —² | —² | 16.56 | 14.6 | 16.56 | 14.6 |
| register/prompt link (`.auth-register-link`) | 16.56 | 13.89 | 16.56 | 13.89 | 16.56 | 13.89 | 16.56 | 13.89 |

¹ measured on the register form step (step 2, after the role click) — same component classes as /auth.
² step-dependent: `.auth-input` exists only after the role is chosen (its light/dark
ratios were measured on /auth — identical component: 16.56 / 14.6); `.role-card-title`
exists only on step 1 (measured on /auth/register).

### Effective colors (representative)

- light: title/input/link `rgb(30,26,60)` on `rgb(255,255,255)`; sub `rgb(110,100,85)`;
  label `rgb(111,102,86)`.
- dark: title/input `rgb(247,241,230)`, sub `rgb(211,206,228)`, label `rgb(179,173,201)`,
  link `rgb(239,233,255)` on `rgb(30,27,61)`.

No gradient/image backdrop was hit by any pair's ancestor chain (the auth card and page
backdrops are opaque solid colors in both themes) — no ⚠caveat rows.

- **Verdict**: every measured pair holds AA in both themes and both viewports; the
  thinnest pair (light `.form-label`, 5.66) has +1.16 over AA. No defect proven; no code
  change. No palette touched.

## Repro

```
# probe: /tmp/r383-web-a-probe/contrast.mjs (Playwright + getComputedStyle + WCAG luminance)
node /tmp/r383-web-a-probe/contrast.mjs   # boots vite :5183, writes /tmp/r383-web-a-probe/contrast.json
```
