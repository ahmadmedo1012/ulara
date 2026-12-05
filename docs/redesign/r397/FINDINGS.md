# ULARA r397 — Findings Registry (`FINDINGS.md`)

> Columns: `ID` | `Severity` (P0–P3) | `Place` | `Evidence` | `Status`
> Lane audits land in `audit-lane-a.md` / `audit-lane-b.md` and are consolidated here on merge.

| ID | Severity | Place | Summary | Evidence | Status |
|---|---|---|---|---|---|
| F-000 | P1 | Identity / `tokens.css` vs `manifest.webmanifest` | Pre-r397 codebase carries split visual identity (`#F2F1EC`/`#282828`/`#2540D9` vs `#FBF6EC`/`#14122B`/`#F29A1F`), both replaced by Ink & Lapis | `shared/design-tokens.json`, `tokens.css` | fixed (tokens/fonts landed; brand/manifest in P4) |
| F-001 | P1 | `/__design` (16 cells) | `target-24`: interactive button `تحديث` measures `20x26` (< 24px WCAG 2.5.8 floor) | `sweep-full.json` | open (P4 `/__design` rebuild) |
| F-002 | P1 | `/student/lectures/:lectureId` (6 cells) | `axe` `label-content-name-mismatch` (1) | `sweep-full.json` | open (P4 student rollout) |
| F-003 | P1 | `/settings` (8 cells) | `axe` `label-content-name-mismatch` (8) | `sweep-full.json` | open (P4 student/shared rollout) |
| F-004 | P1 | `/legal/cookies` (1 cell) | `cls = 0.113 > 0.1` | `sweep-full.json` | open (P4 public/legal rollout) |
| F-005 | P2 | App-wide (302 crowded, 78 bounced, 14 fonts) | Baseline `sweep-full.json` P2 density & font readiness findings | `sweep-full.json` | open |
