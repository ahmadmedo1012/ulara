# ULARA r397 — Findings Registry (`FINDINGS.md`)

> Columns: `ID` | `Severity` (P0–P3) | `Place` | `Evidence` | `Status`
> Lane audits land in `audit-lane-a.md` / `audit-lane-b.md` and are consolidated here on merge.

| ID | Severity | Place | Summary | Evidence | Status |
|---|---|---|---|---|---|
| F-000 | P1 | Identity / `tokens.css` vs `manifest.webmanifest` | Pre-r397 codebase carries split visual identity (`#F2F1EC`/`#282828`/`#2540D9` vs `#FBF6EC`/`#14122B`/`#F29A1F`), both replaced by Ink & Lapis | `shared/design-tokens.json`, `manifest.webmanifest` | open |
