# EVIDENCE methods & harness findings — r390-A (producer)

## Local stack (this worktree)
- PostgreSQL 16.14 on 127.0.0.1:5433 (`tools/boot-pg.sh` pgdata; its `pg_ctl -o`
  invocation is broken on this box — postgres was started directly), backend
  `:4000` (`tsx watch`, `ULARA_TEST_ACCOUNTS=1`, 12 seeded test accounts),
  my own vite `:5391` (`--strictPort`, /api → :4000). Logins verified real
  (`POST /api/v1/auth/login`).
- Evidence matrix per role/page: `/tmp/r390A-matrix.sh` (reproducible from the
  command lines in each family's report).

## Why two capture tools (honest method note)
- `oil-ui/scripts/shoot.mjs` is the mandated screenshot + lint tool and is the
  primary instrument. Its automated checks (console errors, horizontal
  overflow, failed images, contrast, tiny text, tight line-height, transparent
  content, mobile-zoom inputs, modal buttons, boxes-in-boxes) are what the
  fixes below answer.
- **Harness finding (recorded, not hidden)**: in this sandbox shoot.mjs's
  coordinate clicks (`Input.dispatchMouseEvent` press/release) silently no-op
  on parts of the app-shell chrome (sidebar theme buttons, topbar drawer
  burger) — the same clicks work on the auth pages and container-level
  elements (`.theme-toggle` centre = the middle option). Trusted Playwright
  clicks always work. Consequences:
  * dark cells are shoot.mjs plain-login chains — this headless Chrome reports
    `prefers-color-scheme: dark` and authed accounts carry
    `themePreference=SYSTEM`, so a login boots DARK with no clicks needed;
  * light cells use `/tmp/r390A-capture.mjs` (Playwright, same viewports
    1440×900 / 390×844, same `html[data-theme]` flip via the app's own
    ThemeToggle, same console/overflow/image checks).
- The shoot tool's coordinate-click flakiness also produced one wrong-element
  trap: `text=الجدول` matches the «جدول المحاضرات» `<summary>` before the
  bottom-nav row — use unambiguous selectors in steps.

## Per-family evidence
- `teacher/before/` — pre-pass matrix (desktop/mobile × light/dark) +
  `report.json` lint output per cell.
- `teacher/after/` — post-pass matrix, same tool mix.
- `teacher/break/` — break stress notes (long strings, empty, errors).