# Foundation: Research & Clarification (self-answered)

## Component Inventory (verified in code)

**Primitives** (`frontend/src/components/primitives/`): Form.tsx (Button/Input/FormField, variants: default/primary/accent/gold/ghost/outline/danger/success × sm/md/lg), index.tsx (Card, MetricCard, Pill, StatStrip, Sparkline, ProgressRing, LedgerPanel, LedgerRow, PageHeader, States), Num.tsx, PageGlyph.tsx, Ledger.tsx.
**Layout**: AppShell, Sidebar, Topbar, BottomNav, GlobalSearch, NotificationDropdown, ThemeToggle, SheetFrame, ScrollSpine, ServerWakePill, scrollEngine.ts, useScrollRestoration.
**Overlays**: Modal, Sheet, Toast, Tooltip, Popover, Dropdown, CommandPalette, NotificationPanel, Lightbox, Splash, RouteProgress, RouteMark, SlowServerCard + focus-trap/anchor utils.
**Patterns**: PageFrame, PageHeader, SectionHeader, FilterBar, RowList, StatLine, TodayList, SplitView, Sheet, indicators, ArtPageHero, DimensionLine, RegCross, RulerStrip.
**Charts**: `components/charts/` + `styles/charts/ul-chart.css` + `lib/chartTheme.ts`.
**Back-office pages**: pages/admin (AdminPages, AdminGovernancePages, AdminExtraPages, TablePaginationFooter), pages/quality (QualityPages), pages/owner (14 files), pages/institutional (16 files + scaffold).

## CSS Architecture Decision

The constitution stays: `@layer reset, tokens, base, layout, components, pages, utilities` (+ legacy `overrides` capstone). NEW lane-1 sheet `styles/world/` directory:
- `world/theme.css` — base document + focus ring + selection + scrollbars on contract tokens (base layer).
- `world/controls.css` — buttons/inputs/chips/toggles/segmented/tabs (components layer).
- `world/surfaces.css` — cards/rows/badges/avatars/tooltips/skeletons/toasts/dialogs/sheets/accordions/progress/pagination (components layer).
- `world/shell.css` — topbar/sidebar/bottom-nav/command palette (layout layer).
- `world/data.css` — charts/tables/stat tiles/filters (components layer).
- `world/backoffice.css` — page composition families (pages layer).
- `world/design-page.css` — /__design showcase (pages layer).
Imported from a single `styles/world/index.css` chained in main.tsx AFTER polish.css (the current last word), so the world layer is the capstone. The superseded patch-sheets (unified-parity.css, shared-design-system.css, shared/ds-*.css, shared/r359-grammar.css) stay ON DISK (deleting them would break unlayered cascade expectations lanes 2/3 rely on) but the world layer overrides their seats; dead rules get pruned only inside files lane 1 owns outright. — REVISED: unified-parity.css and shared-design-system.css ARE lane-1 owned; they are deleted and their surviving recipes folded into world/*.

## Approach Decisions

1. **Alias-first**: world-aliases.css re-keys all legacy tokens (done, committed).
2. **Capstone layer**: new rules live in `styles/world/*` (declared in the pages/utilities band + unlayered where they must beat everything). Specificity: match old selectors exactly and win by later position; never !important except where old sheets used it.
3. **Primitives restyle via CSS only** — no TSX API changes (props/exports/class names frozen).
4. **Charts**: ul-chart.css rewritten on contract palette; chartTheme.ts re-keyed to contract values (JS-side constants).
5. **Back-office pages**: composition utilities (.w-page, .w-head, .w-stat-grid, .w-list) + per-family page CSS; page TSX edits limited to className composition where needed for structure (no behaviour).

## Risks & Edge Cases

- Old sheets' `!important` (scrollbar rules) — world layer mirrors the same importance where required.
- `--a-*` andrew tokens (lane 2 surface): aliases point `--a-*` at contract poles too? NO — lane 2 owns andrew/*; only the generic ladder is aliased. `--a-*` stays untouched.
- Dark theme: contract uses `[data-theme="dark"]` on `:root` — matches ThemeToggle.
- Tests asserting old colours: rewrite in lane-1-owned files; record in GATE-NOTES.md.

## What Must Be True (gates from the brief)

Build green every push; behaviour tests green; no secrets; no backend edits; legal (original work only); stay inside lane files; contract file byte-identical; PR ready at the end; final message Arabic.
