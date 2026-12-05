# ULARA r397 — Handoff, Risks & Authorizations (`HANDOFF.md`)

## Critical Safety Finding (P0)
- **DATABASE_URL Host Isolation Check (§10.4):** The connection string provided at boot resolves to host `ep-icy-mode-b9d573ot-pooler.c-7.eu-central-1.aws.neon.tech` (endpoint `ep-icy-mode-b9d573ot`). Querying Neon project metadata (`patient-sound-66225485`, `ULARA`) shows `ep-icy-mode-b9d573ot` is bound to branch `br-aged-surf-b9ebjpna` (`name: "main"`, `primary: true`, `default: true`).
- **Action taken:** Per §10.4 and §2.2 ("No writes to production"), `DATABASE_URL` was immediately stripped from `~/.ulara-agent.env`, zero DB commands (migrate/seed/SQL) will be executed against `ep-icy-mode-b9d573ot`, and all local testing/sweeps use the repo's hermetic mock transport (`installMockApi` / `seedSession`) and `development` / isolated environments only. No schema changes are in scope for r397.

## Environment Notes
- Local Node runtime is `v26.13.1` (package `engines` declares `>=20 <25`; `npm ci`, `tsc`, `vitest`, `vite build`, and all design gates succeed on Node 26.13.1 with `EBADENGINE` warnings only).
- `docs/` tracked size at base `aeb444dd` is `99,752 KB` against a `102,400 KB` (100 MiB) ceiling in `scripts/gates/size-gate.sh` (~2.6 MiB headroom). All screenshots, traces, videos, and Lighthouse JSON live strictly outside git in `~/ulara-evidence/r397/`.

## Authorizations Log (§2.1)
*(Entries added here as each §2.1 authorization is exercised.)*

## Cross-Lane Requests
*(Agents A and B log any requests for Lead/shared-file edits here.)*
