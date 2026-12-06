# web-artifacts-builder — applied

Scope: N/A medium — this skill builds Claude.ai artifacts (single-file HTML bundles).
Method applied to the nearest real surface: our OG plate + print/PDF surfaces.

Findings
1. The skill's real craft rule — "one self-contained document, no external fetches, no
   layout that depends on a host shell" — maps onto our PDF tool (`styles/pdf.css`) and the
   OG plate, both self-contained and network-free at render time.
2. Its artifact scaffolding (React + Tailwind in one file) would add a second styling system
   to the repo: BLOCKED-BY-LAW (no new dependency/framework).
3. No file in the repo is an artifact bundle, so there is nothing to convert.

Status: N/A medium; principles applied and recorded, scaffolding blocked by dependency law.
