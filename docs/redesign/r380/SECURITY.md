# r380 — SECURITY & supply chain

Instrument: `npm audit` (registry advisories) on all four trees, plus a header /
CSP review of production. No secret value appears here.

## `npm audit` — measured, 2026-11-30

| tree | critical | high | moderate | low | total |
|---|---|---|---|---|---|
| root (workspaces: frontend + backend) | **2** | **4** | 4 | 0 | 10 |
| frontend only | 2 | 1 | 3 | 0 | 6 |
| backend only | 2 | 4 | 4 | 0 | 10 |
| `apps/mobile` | 0 | 0 | 27 | 0 | 27 |

### The one real cluster: the test/build toolchain

Both criticals and one high are `vitest 2.x` (`tinypool` prototype pollution →
RCE in worker options; vitest UI arbitrary file read / path traversal via
`@vitest/mocker`) and one high is `vite 5.4.21` (7 advisories: dev-server path
traversal in optimized-deps `.map` handling, `server.fs.deny` bypass on Windows,
launch-editor NTLMv2 hash disclosure / `escapeCmdArgs` `%` escaping / editor-CLI
flag injection). `npm audit fix` reports the only fix path as **vite 8.4.0** and
**vitest 5.1.2** — both majors.

**Triage:** these are `devDependencies`. They are not in the production bundle
and cannot be reached from `ulara.vercel.app`, which serves static assets and
the Express handler only. The exposure is a developer machine running
`vite`/`vitest` against untrusted content or a hostile LAN — real, but not user
facing. The correct fix is a dedicated toolchain round (plugin-react ≥5, then
vite 8 + vitest 5 with the full 3 091 + 2 337 suites and the Playwright belts),
which is why the r380 dependency pass deferred it and recorded it as the top
next item in `DEPENDENCIES.md` rather than half-adopting it.

### The other four highs

`s3rver` → `busboy`/`dicer`/`fast-xml-parser` (crash in `HeaderParser`, XML
entity handling). `s3rver` is the local S3 emulator used by storage tests; the
production storage driver is `postgres` (status endpoint) with `BLOB_READ_WRITE`
for blobs, so it never runs in production. Fix requires `s3rver` 2.2.9, which is
already the latest; the advisories are upstream and unfixed. **Documented, not
actionable** — revisit if the storage tests ever move to a real S3 endpoint.

### Mobile: 27 moderate, 0 high/critical

All through Jest 30 / `@typescript-eslint` / `@expo/fingerprint` chains
(`fixAvailable` on 10 of them). No production-path package. Recorded, not fixed
this round (touches the mobile lockfile and needs a device pass).

## `gitleaks`

`ci.yml` runs `gitleaks/gitleaks-action` on every push with full history
(`fetch-depth: 0`). The `d9755370` push was green, so the secret scan over the
whole history passed at HEAD. No `gitleaks` binary is installed locally, so no
second run was made — the CI job is the record.

`osv-scanner`, `semgrep`, `trivy`: **not installed, not run.** No claim is made
about them.

## Production headers (`curl -sI https://ulara.vercel.app/`)

```
content-security-policy: default-src 'self'; script-src 'self' 'sha256-saJY…' 'sha256-zPiD…';
  style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self';
  connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-src 'self'
strict-transport-security: max-age=31536000; includeSubDomains
x-frame-options: SAMEORIGIN
referrer-policy: no-referrer
cache-control: public, max-age=0, must-revalidate
content-type: text/html; charset=utf-8
```

Read: `object-src 'none'`, `base-uri 'self'`, hashed `script-src` (no
`unsafe-inline` for scripts), HSTS with preload-length max-age, framing blocked,
referrer suppressed. This is a stronger posture than the median production SPA.

**The only Lighthouse note** is best-practices 96 on `/auth`, driven by the
DevTools «Content security policy» issue that suggests adding
`'unsafe-inline'` to `script-src` for browsers that do not support
nonces/hashes. **Deliberately not done:** it would weaken a real defence to
satisfy a legacy-browser compatibility hint. Recorded here so the 96 is
explained rather than chased.

## Access review

- Team token is Vercel-team-scoped and cannot read other teams' projects (only one team
  returned).
- Neon key is organisation-scoped and lists 8 projects; production writes were
  not performed. Analysis ran on a throwaway branch with a **read-only**
  endpoint.
- No secret was written to the repository, a commit, a ledger or a log excerpt.
  Session credentials lived in `/tmp/ulara-r380.env` (mode 600) and are not part
  of the tree.
