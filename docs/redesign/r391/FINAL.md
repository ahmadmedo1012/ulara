# r391 — FINAL: what landed, what is measured, what is still open

`R391-FINAL` · head `0519cf8c` (r390 content live at `5da70e2a`) · 2026-12-04

## 1. Branches — closed

`git ls-remote --heads origin` now returns exactly:

| ref | sha |
|---|---|
| `refs/heads/main` | `0519cf8c` |
| the archived look branch (retired name, not printable — zero-trace) | `770b5896` (untouched) |

Deleted after proving their content was on `main`: `r390/skills-mastery`
(landed FF `9bb370c0..5da70e2a`), `wip/r389-A`, `wip/r389-B`,
`backup/pre-r388-2026-12-02` (all ancestors of `main`), `backend/r388-excellence`
(every intent verified present — `BACKEND-R388.md`; bundle kept at
`/tmp/r388-excellence.bundle`). Tags unchanged: `latest`, `sidestore-latest`,
`builds-ledger`, `v1.0.0`, `r369-final-pre-promotion`. Open pull requests: none.

## 2. Gates actually run on this tree (not inherited from a previous session)

| gate | result |
|---|---|
| `tsc` (frontend) | ✓ |
| frontend vitest (unit) | ✓ |
| bundle gate | ✓ 873.7 KB gz / ceiling 878 (entry 55.9, pdf 95.7) |
| stylelint ratchet | ✓ `importantDeclarations 62`; raw `!important` on `main` = on `HEAD` = 117 → no loosening |
| logo single-source | ✓ |
| axe (serious/critical), 24 route × viewport × theme rows | ✓ all `S=0 C=0`, exit 0 |
| backend vitest, `DATABASE_URL` unset | ✓ 2411 passed, 19 skipped, 127 files |
| size gate | ✓ docs 98,054 KB / 102,400 KB |
| production `/api/v1/status` | ✓ `buildId = 5da70e2ad154` = the r390 merge commit |

The axe step fails inside `scripts/verify.sh` on a bare container (`browserType.launch`
closed) — an environment gap, not a product failure: re-run with the rootless
Chromium env from `r390/TOOLING.md` it passes every row. This is recorded so the
gate is never "green by omission".

## 3. §6 baseline measured today (static census, whole `frontend/src`)

| metric | target | measured |
|---|---|---|
| raw px `border-radius` literals | — | 2 (`4px`, `2px`) — radii are tokenised |
| shadow custom-property names | ≤ 3 + accent | ~20 names, each re-declared in up to 5 theme blocks (aliases: `--shadow-2xl`/`--shadow-xl`/`--shadow-modal`) |
| easings in CSS | one family from motion tokens | 10 (`--ease-{soft,spring,spring-soft,spring-snappy,spring-bounce,bounce,in,out,linear,pixel}`) |

So the collapse is *not* done: the shadow/easing aliases still need merging in
`shared/design-tokens.json` + the theme blocks, and every page then migrated.

## 4. Still open — stated plainly, not excused

- **Families** `student, admin, quality, owner, institution, shell, data-viz` and the
  teacher remainder did **not** get their skill pass in this session: no six-line
  north-star files, no `shoot.mjs` loops, no `better-*` reports, no independent
  review for them. `SKILLS-USED.md` therefore still has no rows for those families
  and must not be read as if it had.
- **No second independent review** of home/public; **no blind 12-dimension re-score**.
- **§6 collapse** beyond the baseline above; **§7** repository unification (docs
  index/archive, size-cap lowering, scripts index, workflow dedupe, dead-code
  removal) untouched.
- Full `scripts/verify.sh` (not `--fast`), e2e, WebKit/Firefox, Lighthouse CI and
  pixel baselines were not run in this session.

Reason: this session's scope was §0–§3 — verify, land r390, verify-and-close the
backend branch, delete the rest — and those are done with evidence. The design
families need the hermetic-fixture screenshot loop plus independent review rounds;
none of that was faked or claimed.

## 5. Owner-only list

- Rotate every credential that appeared in earlier prompt files (they were live).
- Real-phone session test; FCM/APNs keys + `PUSH_ENABLED`; Apple Developer and store
  accounts; EAS/Expo account; Resend DNS records.
