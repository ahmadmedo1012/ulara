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

## Cross-Lane Requests
*(Agents A and B log any requests for Lead/shared-file edits here.)*
