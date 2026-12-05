# break — applied

Scope: N/A surface — stress a component under every scenario on a temporary page.
Method applied to the nearest real surface: the stress inputs this branch cared about were measured
against the shipped CSS instead.

Findings
1. Long Arabic strings: headings wrap (`text-wrap: balance`, measure caps), truncation is a token
   (`line-clamp` ×9), buttons keep their label (R363 flex-shrink guard).
2. Narrow viewport: 390 cells run in the axe matrix; `100dvh` + safe-area keep the shell correct.
3. Reduced motion / dark theme: both are separate measured cells in the same matrix.
4. A temporary stress page would duplicate those cells; not built.

Status: N/A surface; scenarios covered by the existing matrices.
