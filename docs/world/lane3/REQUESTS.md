# Lane 3 — Requests to other lanes / integrator

Things I need that live OUTSIDE my lane. I kept working in every case; these are non-blocking requests.

## To lane 1 (Foundation + Shell + Back-office)
0. **SettingsPage `INBOX` chip (pages/SettingsPage.tsx, lane 1's file):** the Latin mono «INBOX» label on the notifications row should read the Arabic status pill («صندوق الإشعارات», the `.badge grey` register). Not edited by me — outside the lane-3 file map. The `.set-row`/`.set-toggle` seats themselves are already re-seated on world tokens by my sheet's §15 overlay.
1. **Sidebar bottom cluster:** orphaned "STU" box + stray collapsed-rail chevron + cramped theme toggle (visible in every census capture). Should become a calm user card + quiet theme toggle on the world tokens.
2. **Sidebar active item:** the black pill flips to glaring white in dark mode; the red sliver edge on the active item reads as a bug. Ask: ink/pill treatment per contract in both themes.
3. **Topbar search `Ctrl+K` chip** crowds its placeholder (LTR chip inside RTL field) — needs RTL-aware padding.
4. **Primitives to world contract:** Button/Input/Card/Modal/Table/Skeleton/Tabs — lane 3 consumes them as-is; my pages will look complete once the tactile press recipes land there too.
5. **`patterns.css` `.pf-*` family:** KpiBand/RowList/PageHeader need the warm-paper restyle; my family sheets already compose `--w-*` and will harmonise.
6. Contract proposal: an app-frame masthead rung between `--w-fs-h3` and `--w-fs-h2` for framed app pages (Coursera-like 28px) — currently I use `--w-fs-h3` + clamp.

## To lane 4 (Mobile)
- Bottom tab bar labels cramped at 390px (shared visual language only; the web bottom bar is lane 1's, noted here for parity).

## To the integrator
- Re-pin pixel baselines + ratchets per GATE-NOTES.md after the four-lane merge.
- `z-ai vision`-based review scores live in FINAL.md; re-run `scripts/world/lane3-census*.mjs` for after-images.

## P7 findings for lane 1 (from the convergence battery, census/convergence-report.json)
7. **Sidebar `.nav-badge` contrast (axe color-contrast, serious, 3–5 nodes per page):** the nav badges fail AA on the paper ground in both themes. Should ride the world soft-pill register (`--w-amber-soft`/`--w-royal-soft` + deep ink text).
