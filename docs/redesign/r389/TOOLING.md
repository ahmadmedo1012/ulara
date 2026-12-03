# r389 TOOLING (name, version, purpose, command) — rolling

| tool | version | purpose | command |
|---|---|---|---|
| node/npm | >=20 | runtime | `node -v` |
| playwright | repo-pinned | screenshots, DPR 1/2/3, scroll frames | repo deps |
| sharp | repo dep | crops, contact sheets | `node -e "require('sharp')"` |
| svgo | TBD | SVG optimisation (preserve viewBox/ids) | TBD |
| culori / colorjs.io | TBD | OKLCH ramps, ΔE2000 | TBD |
| pixelmatch / odiff | TBD | pixel diffs | TBD |
| @lhci/cli | repo dep | Lighthouse budgets | repo scripts |
| axe | repo dep | a11y | repo scripts |
| stylelint | repo dep | CSS gate | `npm run lint:css -w frontend` |
