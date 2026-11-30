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

## Supply-chain tooling pass (30 Nov, measured)

| tool | scope | result |
|---|---|---|
| `gitleaks 8.21.2` | full history, 870 commits | 9 hits, all triaged as false positives: test fixtures (`RESEND_WEBHOOK_SECRET` mock in r359 tests, sigv4 test constants, `bulk-import.ts` password alphabet), a CSS class token in `copy-lint.mjs`, a ledger line, and two JWT-shaped blobs inside archived reference HTML. No real credential found. |
| `osv-scanner 1.9.2` | `package-lock.json` + `apps/mobile/package-lock.json` | root: vitest 2.1.9 / tinypool 1.1.1 / vite 5.4.21 / esbuild 0.21.5 (dev toolchain), s3rver → busboy → dicer 0.3.0 + fast-xml-parser 3.21.1 (local storage emulator only); mobile: glob and minimatch moderates (build tooling). Same set as the npm audit triage above, nothing new on a runtime path. |
| `semgrep` (p/javascript, p/typescript, p/nodejs) | `backend/src`, `frontend/src`, `apps/mobile/src`, 749 files | 0 findings; 6 parse errors on TypeScript `abstract?:` keys in `apps/mobile/src/api/*.ts` (parser limitation, not a finding). |
| workflow permissions | 13 workflows | 12 declare `permissions:`; `mobile-soak.yml` had none — now `contents: read`. |
| pinned actions | 13 workflows | every `uses:` is a 40-char SHA. |
| response headers | `https://ulara.vercel.app/` | CSP, HSTS (1y, includeSubDomains), `nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, COOP `same-origin` present; **`Permissions-Policy` absent**. |

`Permissions-Policy` added in `vercel.json` (r380 follow-up, by the lead's instruction). Grep of `frontend/src` shows the app uses only clipboard write, fullscreen and picture-in-picture, all on its own origin; camera, microphone, geolocation, payment, usb, bluetooth, serial, hid, midi and display-capture are denied. Pinned by `backend/tests/modules/deploy-ops.test.ts`. Dependabot alerts and CodeQL stay owner decisions.
