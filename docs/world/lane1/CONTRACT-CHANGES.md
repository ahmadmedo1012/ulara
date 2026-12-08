# Lane 1 — Contract Changes (additive only)

## r401 integration (Sub-agent A, e2e-a11y track)

- **Addition (both theme blocks): `--w-ink-on-amber: #1E1A3C`** — the
  theme-stable readable ink ON the amber fill. Reason: `--accent-fg` /
  `--text-on-accent` re-keyed to `var(--w-ink)` flip per theme, so the
  dark theme resolved `#F5EFE2` on amber ≈ **1.74:1** (invisible accent
  buttons / selected pills / tag pins). The amber fill is near-identical
  in both themes, so its text ink is ONE constant: light ink `#1E1A3C`
  on light amber `#F29A1F` = **7.57:1**, on dark amber `#F5A93A` =
  **8.35:1**. Aliases re-pointed: `--accent-fg`, `--accent-hover-fg`,
  `--text-on-accent` → `var(--w-ink-on-amber)`.
- Everything else unchanged; aliases cover the legacy surface.
