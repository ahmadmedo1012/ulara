# r395 PIXEL-IMPACT — baselines/ratchets this round moves (recorded, never edited)

The round does not edit pixel baselines, gate ratchets, or generated artefacts.
Every product-surface change that would move a pinned baseline is recorded here
with the exact file names and measured deltas so the owner can re-pin at merge.

| baseline / ratchet | touched by | measured delta | disposition |
|---|---|---|---|
| `frontend/tests/pixel/__bas__/…` none moved YET — this round's lead slices (charts index, ul-chart.css additions, paper kit, seals) are additive classes/components consumed by NO page yet | lead | 0 measured | when sub-agent A wires the paper kit / chart language into student pages, these pinned baselines are the ones to re-measure: `student-*`, `admin-dashboard-*`, `owner-activity-*` (8+ files each light/dark × 1280/390) — record the measured deltas per file here at re-pin time |
| `scripts/check-icons.sh` allowlist | lead (r395) | n/a — gate file, not a baseline; widened `components/charts/ULChart.tsx` → `components/charts/` (HANDOFF #4) | owner reviews at merge |
