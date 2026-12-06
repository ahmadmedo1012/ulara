# ULARA r397 — Handoff, Risks & Authorizations (`HANDOFF.md`)

## Critical Safety Finding (P0)
- **DATABASE_URL Host Isolation Check (§10.4):** The connection string provided at boot resolves to host `ep-icy-mode-b9d573ot-pooler.c-7.eu-central-1.aws.neon.tech` (endpoint `ep-icy-mode-b9d573ot`). Querying Neon project metadata (`patient-sound-66225485`, `ULARA`) shows `ep-icy-mode-b9d573ot` is bound to branch `br-aged-surf-b9ebjpna` (`name: "main"`, `primary: true`, `default: true`).
- **Action taken:** Per §10.4 and §2.2 ("No writes to production"), `DATABASE_URL` was immediately stripped from `~/.ulara-agent.env`, zero DB commands (migrate/seed/SQL) will be executed against `ep-icy-mode-b9d573ot`, and all local testing/sweeps use the repo's hermetic mock transport (`installMockApi` / `seedSession`) and `development` / isolated environments only. No schema changes are in scope for r397.

## Environment Notes
- Local Node runtime is `v26.13.1` (package `engines` declares `>=20 <25`; `npm ci`, `tsc`, `vitest`, `vite build`, and all design gates succeed on Node 26.13.1 with `EBADENGINE` warnings only).
- `docs/` tracked size at base `aeb444dd` is `99,752 KB` against a `102,400 KB` (100 MiB) ceiling in `scripts/gates/size-gate.sh` (~2.6 MiB headroom). All screenshots, traces, videos, and Lighthouse JSON live strictly outside git in `~/ulara-evidence/r397/`.

## Authorizations Log (§2.1)
1. **Identity & Tokens (`shared/design-tokens.json`, `tokens.css`, `unified-parity.css`, `verify-parity-export.mjs`):** Re-keyed whole product to القرمزي والحبر والورق (light `#F3F1E9` / `#121212` / `#C82924` / `#AE9C74`; night `#121212` ground, surfaces `#1D1D1D`→`#2C2C2E`), radius `14/20`, motion `--ease-ink` `cubic-bezier(0.2, 0.7, 0.1, 1)` `120/200/320/480/720/1200ms`. Synced parity export + pins (201/201 pass). *(Historical note: P2-IDENTITY first landed under the working name "Ink & Lapis" (`#F6F0E4`/`#0E1020`/`#1E3FD0`); the palette re-key to the crimson/paper canon and the rename to «القرمزي والحبر والورق» both completed on this branch — the $doc seats at `design-tokens.json` are the source of truth.)*
2. **OFL Self-Hosted Fonts (`frontend/public/fonts/`, `fonts.css`, `index.html`, `assets.test.ts`):** Replaced Baloo Bhaijaan 2 / Readex Pro (18 faces) with Jomhuria + Reem Kufi + Amiri + IBM Plex Sans Arabic + Geist Mono (22 faces, all SIL OFL 1.1). Updated `index.html` preloads (`ibm-plex-sans-arabic-400` + `reem-kufi-700`, 51 KB total <= 120 KB) and `theme-color` metas (`#F6F0E4` / `#0B0D1A`), synced CSP hashes in `backend/src/app.ts` and `vercel.json`, and updated `assets.test.ts` face-count/preload assertions.

## P4–P8 Execution Notes (this branch, remote agent session)
- **D8 decisions taken** (all keep gates green): (1) canon docs beyond the brief's list (DESIGN.md title+palette block, spec/constitution identity hexes, spec/specify) were aligned to the shipped palette — "code beats docs"; (2) P4.2 found no measured defect in scope → documented, no rewrite; (3) chartTheme FALLBACK stays (pinned byte-for-byte by chartTheme.test.tsx — E2E/contract law); stale dormant royal seats logged as F-007 (owner decision); (4) P4.5's F-001 fix went to world.css selected-seat label (world.css is Lead-owned, @layer overrides, token-only).
- **Environment blockers:** no GPU (T2 chapter e2e skipped — the brief's own trap list), full-matrix sweep was still running at delivery (launched: `SWEEP_BASE_URL=http://127.0.0.1:5397 PW_CHROME_CHANNEL=bundled node docs/redesign/r376/sweep.mjs --matrix=full --out=~/ulara-evidence/r397/sweep-full.json`); mobile jest runner hit a SIGKILL under parallel memory pressure while all 2150 tests themselves passed.
- **Remaining for a follow-up session:** P2 density (target ≤ 118) needs the full-matrix number + the fonts(14)→bounced(78)→crowded(302) order; Lighthouse quartet; F-006/F-007 owner decisions; P4-BRAND-MAIL-MOB assets (manifest/OG) were out of this brief's scope.

## Cross-Lane Requests
*(Agents A and B log any requests for Lead/shared-file edits here.)*
