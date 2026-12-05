# B1 gap table, recheck after slices 1 to 7 and the onboarding pass

| gap (from B1) | status | what remains |
|---|---|---|
| theme default system | closed (S2) | none |
| touch 48 dp | closed (S1) + calendar overflow fixed (S6) | device confirm at 320 dp via the capture rig |
| Arabic leading floor | closed (S3), onboarding title override removed | none |
| web/mobile token parity | closed (S2 test, light+dark palette + radius) | spacing ladder and motion tokens are not compared (small, ~1 h) |
| haptics grammar | destructive heavy closed (S4) | default OFF is an owner decision; pull-to-refresh arming has no RN hook |
| reduced motion | verified, law added (S7) | none |
| skeleton-first, empty/error states | verified, no defect | none |
| onboarding a11y | closed (this slice): step counter, header, live region, skip 48 dp, font-scale leading, stale copy | rendered check on device (capture spec) |
| tablet navigation rail | closed in code (S5) | device check, landscape only |
| master-detail on tablets | OPEN | router-level layout split for 3 list-detail pairs (courses/[offeringId], messages, calendar day sheet); ~2 days incl. tests; needs emulator capture to verify |
| single "continue" action on home | already present (the student dashboard "next step" hero) | none |
| Duolingo-style single path / mastery visual | OPEN, product decision | a path view over matrix/skills data; needs data model review, not a styling change |
| dynamic color (Material You, Todoist) | OPEN, optional | Android-only palette seed from system; conflicts with the one-accent brand rule, owner decision |
| onboarding length / personalization | OPEN, optional | a goal question step; needs API for storing it (additive DB) |
