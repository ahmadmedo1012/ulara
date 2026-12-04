# r390 SKILLS-USED

One row per skill per page family: what was run, the output file, what was fixed
because of it. A row with no output is a skill that was not used.

## home `/`

| skill | what was run | output / evidence | fixed because of it |
|---|---|---|---|
| `oil-ui` (light path) | six lines written before building | `docs/redesign/r390/NORTH-STAR/home.md` | hero skeleton re-decided and justified (split kept only for the full-size product close-up); the six lines fixed the demotion order of login / tour / nav |
| `oil-ui` (`shoot.mjs`) | `shoot.mjs http://127.0.0.1:5310/ --size desktop,mobile` | `/tmp/shots-r390` (before), `/tmp/shots-r390b` + `/tmp/shots-r390c` (after) | 6 tight-leading items → 0 on both viewports; hero float cards no longer cover phone rows |
| `oil-motion-effect` | `motion_check.mjs http://127.0.0.1:5310/ --json` | `docs/redesign/r390/MOTION-COVERAGE.md` | findings listed with decisions; 6 open motion items, none hidden |
| `ui-ux-pro-max` | `--design-system`, `--domain style --rtl` | `docs/redesign/r390/UIUXPRO-NOTES.md` | confirmed the demo-fallback/reduced-motion rules; rejected the AI-native and Fluent-2 visual directions |
| `better-interface` | not yet run | — | — |
| `better-typography` / `better-colors` / `better-layout` / `better-ui` / `better-motion` / `better-accessibility` / `better-writing` | not yet run | — | — |
| `break` / `state-machine` / `variant` | not yet run | — | — |

## every other family

Not started: teacher, student, admin, quality, owner, institution, shell,
data-viz, public pages, auth. No north-star file, no baseline report, no
`shoot` run, no `motion_check`, no `better-*` report yet.
