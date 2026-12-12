# Stage 2 — visual evolution ledger

Branch: `wip/stage2-recon-20261212`. Design authority: `DESIGN.md`
(world contract v1). Method per batch: live recon → measure → fix →
gates → before/after screenshots → commit → push → PR → merge.

## Batch 1 · landing words + inline link touch floor (2026-12-12)

Live recon (production, read-only, 18 captures: 3 routes × 3 widths ×
2 themes): no page overflow, no console errors on `/`, `/login`,
`/register` at 320/390/1280. Three defects measured locally:

| # | Defect | Evidence | Root cause | Fix | Verification |
|---|---|---|---|---|---|
| S2-B1-1 | Hero words render adjacent (`جامعتككلّها`); word boxes touch (251+114=365 < 529 line width at 120px Jomhuria) | Local probe + `splitWords` drops whitespace between spans | Space between inline-block word spans was lost in the split | `.w2-hero-w { padding-inline-end: 0.15em }`, last word `0` (`life.css`) | Local screenshot: two lines, visible gaps; pin test `stage2-batch1-css` |
| S2-B1-2 | `.w2-inst-fine a` («سجّل دخولك») measures 68×19px | Production + local probe | Inline text link had no touch-floor recipe | `display:inline-flex; align-items:center; min-block-size:var(--w-touch,44px); padding-block:var(--w-s1)` (`world.css`) | Local probe: 68×44 |
| S2-B1-3 | `.w2-faq-more a` («زُر مركز المساعدة»، «سجّل دخولك») measure 24px tall | Production profile + local probe | Same as B1-2 | Same recipe | Local probe: 44px |

Gates: motion-tokens OK · raw-css strict PASS · colors strict OK ·
unit `stage2-batch1-css` (4) + `landing-funnel` (17) pass.
Type-scale note: `--w-fs-display` clamp caps at 88px but the live hero
renders at 120px (fluid root × clamp) — recorded, not changed in this
batch (owner-level scale decision, see Backlog).

### Landing proof (PR #133 → main, 2026-12-12)

- PR #133 merged into `main` (merge commit `fb5773533d`). All PR
  checks passed (43 pass, 5 skipping); the one failure en route (a
  surface-drift bundle count of 852,105B on `/student/dashboard`, no
  code change behind it) was fixed by counting each resource URL
  once (`surface-inventory.spec.ts`, commit `b2cf3565`).
- Pixel check on the merge commit (`48931518277`): PASS against the
  committed baselines.
- Pixel baseline regeneration on the pinned CI renderer
  (`pixel-baseline.yml` update=true, run `48931543416`): generate +
  2 determinism passes green. All 48 regenerated files are
  byte-identical (sha256) to the committed baselines, so no baseline
  commit was needed. The word-gap pad (18.05px at 120px) lands inside
  the balanced line box (529×284 unchanged) and under the landing
  pixel tolerance (0.03), so the capture did not move; word boxes
  measured locally confirm the gaps (جامعتك 270px incl. 18px pad,
  كلّها at x=787 with 0 last-word pad).
- `main` CI after merge: pixel check green (see above); production
  `https://ulara.vercel.app/` re-checked HTTP 200 after the merge.

## Backlog (measured or observed, not yet fixed)

- **S2-BL-1 · light default vs OS dark.** `theme.store.ts` defaults
  `mode:'light'`; a first-visit dark-OS user gets light. Documented
  product choice (inline comment) — needs an owner call before change.
- **S2-BL-2 · display clamp vs fluid root.** `--w-fs-display` is
  `clamp(44px,7.5vw,88px)` but renders 120px at 1280 (root 0.5787vw
  makes 7.5vw ≈ 1.296rem ≈ 96px… measured 120.32px). The clamp ceiling
  is not the live ceiling; reconcile token intent vs fluid root.
- **S2-BL-3 · authenticated recon.** Student/teacher/admin/quality/
  owner workspaces not yet captured live (needs test accounts on the
  demo env; production stays read-only).
- **S2-BL-4 · held branches.** The held identity branch on the remote
  (592 unique commits) and `rescue/local-1210-2305{,-app,-public}`
  kept by decision, untouched; the local
  `agent/qwen4-backend-platform-20261211` keeps one docs commit whose
  file is already identical in `main` (safe to delete locally, kept
  for now).
