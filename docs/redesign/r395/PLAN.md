# r395 — «أسطح المنتج» · Product surfaces round

Round scope: the logged-in product (student, teacher remainder, admin, quality,
owner, institution), the data-viz language, the mobile app UI, and
certificates/print/brand assets — designed to the highest standard with the
three installed skill stacks (`oil-ui`, `jakubkrehel/skills`, `ui-ux-pro-max`).

## Topology (three agents, zero collision)

| agent | branch | owns |
|---|---|---|
| backend agent (remote, «Instinct») | `main` | `backend/**`, `api/**`, Prisma, OpenAPI, `apps/mobile/src/api/**`, dependency decisions |
| flow agent (remote) | `style/r394-flow` | motion/continuity on the web: transitions, nav behaviour, section grounds, scroll-stop on public pages |
| **this round (lead + 2 sub-agents)** | `design/r395-product-surfaces` | product-surface design: web logged-in pages, charts, mobile UI, print/brand |

## Lanes

- **Sub-agent A — PRODUCER (web product)**, worktree `/home/rh2011/wt/r395-A`,
  branch `wip/r395-A`: student → teacher remainder → admin → quality → owner →
  institution, full per-family workflow (north-star → before report → recompose
  → state-machine/break → shoot evidence → skill passes → after report).
- **Sub-agent B — INDEPENDENT REVIEWER + UX WALKER**, worktree
  `/home/rh2011/wt/r395-B`, branch `wip/r395-B`: fresh per review round, never
  edits product code; writes `REVIEWS/` scores + gap lists + UX walks.
- **Lead**: mobile UI (`apps/mobile` UI lanes), data-viz language
  (`components/charts`, `styles/charts`), certificates/print/brand, cross-family
  consistency, ledgers, the PR.

## Protocol

- Sub-agents commit to their own `wip/r395-X` branch, push, and the lead
  fast-forwards `design/r395-product-surfaces` from them. Each push gets a
  ledger line with `NEXT:` in `LEDGER-<lane>.md`.
- `check-ownership.sh` runs before every push; an OFF-LIMITS path in the diff
  fails the push.
- Never touch: baselines/ratchets, `docs/api/openapi.json`,
  `apps/mobile/src/api/**`, lockfiles, `DESIGN.md`, `shared/design-tokens.json`,
  `backend/**`, `.github/workflows/**`, motion/continuity files (flow agent's),
  the shell, landing, public pages.

## Definition of done

See the brief §9 — mirrored in `FINAL.md` at round close.
