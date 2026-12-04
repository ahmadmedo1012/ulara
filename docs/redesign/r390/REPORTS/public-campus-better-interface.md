# better-interface — public campus `/campus` (r390)
## Before (measured)
1. **major · accessibility** — console: "Heading order invalid" (h1 → h3 jump: `SurfaceShowcase` seat titles were `h3` with no `h2`).
2. **moderate · UI polish** — `boxedGroups` ×3: `cs-seat` cards held 7/5/2 boxed inner blocks (cs-stat, cs-today-row, cs-search, cs-book, cs-mini-card, cs-rec).
## After (verified re-shoot `/tmp/r390-shots/pub2/campus`)
- Heading order fixed (seat titles promoted to `h2` — SurfaceShowcase is campus-only, verified).
- All six inner row classes un-boxed (spacing + tint grouping); the seat keeps its one box.
- Lint clean both widths.
