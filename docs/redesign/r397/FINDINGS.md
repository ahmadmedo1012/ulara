# ULARA r397 — Findings Registry (`FINDINGS.md`)

> Columns: `ID` | `Severity` (P0–P3) | `Place` | `Evidence` | `Status`
> Lane audits land in `audit-lane-a.md` / `audit-lane-b.md` and are consolidated here on merge.

| ID | Severity | Place | Summary | Evidence | Status |
|---|---|---|---|---|---|
| F-000 | P1 | Identity / `tokens.css` vs `manifest.webmanifest` | Pre-r397 codebase carries split visual identity (`#F2F1EC`/`#282828`/`#2540D9` vs `#FBF6EC`/`#14122B`/`#F29A1F`), both replaced by القرمزي والحبر والورق | `shared/design-tokens.json`, `tokens.css` | fixed (tokens/fonts landed; brand/manifest in P4) |
| F-001 | P1 | `/__design` (16 cells) | `target-24`: interactive button `تحديث` measures `20x26` (< 24px WCAG 2.5.8 floor) | `sweep-full.json` | open (P4 `/__design` rebuild) |
| F-002 | P1 | `/student/lectures/:lectureId` (6 cells) | `axe` `label-content-name-mismatch` (1) | `sweep-full.json` | open (P4 student rollout) |
| F-003 | P1 | `/settings` (8 cells) | `axe` `label-content-name-mismatch` (8) | `sweep-full.json` | open (P4 student/shared rollout) |
| F-004 | P1 | `/legal/cookies` (1 cell) | `cls = 0.113 > 0.1` | `sweep-full.json` | open (P4 public/legal rollout) |
| F-005 | P2 | App-wide (302 crowded, 78 bounced, 14 fonts) | Baseline `sweep-full.json` P2 density & font readiness findings | `sweep-full.json` | open |
| F-006 | P2 | Identity / dark accent text seats | Measured in the rebuilt `CONTRAST.md`: night crimson `--accent-ink #E54842` as text on dark cards/sunken/tint reads 4.28:1 / 3.90:1 / 3.83:1 — AA-large only, under the 4.5 normal-text floor; light crimson on sunken `#EAE6DA` = 4.43:1 (AA-large only). Small coloured text must route through the neutral seats until the owner re-keys the night crimson | `docs/redesign/r397/CONTRAST.md`, `tokens.css` | open (owner decision — global token value, out of P4.1 scope) |
| F-007 | P2 | Identity / dormant pre-crimson seats | Measured live (Playwright computed-style probe, light+dark on `/`): every VISIBLE seat follows the canon (`--accent #C82924`, `--info/--c-royal-ink #135D94`, `--chart-1 #C82924`, danger/success/gold all canon) — the generated sheets win the cascade. But dormant stale values survive: the whole `--role-accent` table (`#2540D9`/`#8AA0FF`, tokens.css §R359) for authed roles, `unified-parity.css` `--c-royal-ink #2540D9` fallback, the tokens.css print-fallback block `#2540D9` (its own comment says "sync VALUES … when the palette moves again"), and `chartTheme.ts` FALLBACK (`#2540D9`, pinned by `chartTheme.test.tsx` contract — JSDOM-only, never rendered). Syncing them is a global token change → owner decision | `tokens.css`, `unified-parity.css`, `lib/chartTheme.ts` | open (owner decision; live surfaces measured clean) |
