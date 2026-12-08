# Lane 3 — Gate notes (for the integrator)

Gates/baselines/tests my work MOVES and why. The integrator re-pins after merging the four lanes.

| Gate / baseline / test | Why it moves |
|---|---|
| Pixel baselines (`tests/audit/**`, `AUDIT_BASELINE` PNGs + JSON) | every lane-3 surface is intentionally re-skinned; all before-images are stale. Regenerate with `npm run audit:capture:mock`. NOT edited by me (lane 1 owns the files). |
| `check-colors` raw-CSS ratchet | world.css uses `--w-*` contract values directly (they are the new token source of truth); raw-value allow-comments documented inline like existing precedent. |
| stylelint ratchets on `styles/student/**`, `styles/teacher/**` | rewritten sheets drop old conventions (e.g. `radius 0` r313 ladder rules) in favour of `--w-r-*`. |
| type-gate rem allow-comments | the new type scale uses contract rem rungs (`--w-fs-*` vars) — fewer raw rems, existing comments removed where obsolete. |
| Unit tests asserting old-look specifics in MY files | rewritten in place (same describe blocks, new expected classes/values) — listed per commit; none deleted silently. |
| css-coverage gate | new classes added; coverage of student/teacher sheets re-measured. |
| Bundle size ceilings | student.css + world.css grow the main chunk slightly; sheet is additive CSS only (no JS deps). |

Nothing outside lane 3 is edited. `DESIGN.md`, `CHANGELOG.md`, lockfiles, OpenAPI, workflows, `.specify/`, pixel PNGs: untouched.
