# LICENSE-AUDIT: ownership, exposure and third-party licenses

Measured 2026-12-05 on `main`. Owner and copyright holder as recorded in the repo: Ahmad Medo (ahmadmedo1012).

## 1. What was put in place

| item | where |
|---|---|
| Proprietary, all-rights-reserved license (no copy, fork, redistribution, derivatives, reverse engineering, AI/ML training, scraping, competitive benchmarking, no implied license) | `LICENSE` |
| Notice, trade-secret and confidentiality notice, misuse reporting | `NOTICE`, `CONFIDENTIALITY.md`, `SECURITY.md` |
| `"license": "UNLICENSED"` and `"private": true` | root, frontend, backend, apps/mobile, tools (`shared/` has no package.json) |
| Third-party inventory | `THIRD_PARTY_NOTICES.md` (1,583 package versions, generated) |
| CI license gate (fails on copyleft that forces disclosure, unknown or unreviewed licenses) | `scripts/gates/license-gate.mjs` + `license-policy.json`, job "License gate (third-party)" |
| AI-crawler signals | `frontend/public/robots.txt` (32 AI/scraper agents disallowed), `ai.txt`, `.well-known/tdmrep.json`, `X-Robots-Tag: noai, noimageai` and `TDM-Reservation: 1` headers in `vercel.json` |
| Owner-only review of legal, workflow, gate and deploy files | `.github/CODEOWNERS` |

## 2. What a license can and cannot do

A license is a legal statement, not a lock. It does not stop anyone from copying
files they can already read. It does three things: it removes any argument that
copying was allowed, it makes copying a clear infringement (takedown notices,
claims against hosts and forks, damages), and it supports trade-secret claims
when the material is also kept confidential. Enforcement needs evidence (dated
copies), a copyright registration where the owner's country allows it (it
strengthens damages and standing), and a lawyer. Physical protection only comes
from not publishing: a private repository, private build artifacts and
server-side secrets. The legal text here was drafted for the owner's review and
should be checked by counsel before it is relied on.

## 3. Exposure audit (live)

| check | result |
|---|---|
| Repository visibility | **PUBLIC** (`allow_forking` true, 24 stars, 0 forks). Last 14 days: 32,253 clones, 1,889 unique cloners (CI checkouts included in the total). Full source and history are downloadable. Only making it private changes this. |
| Public GitHub Releases | `latest` (ulara.apk), `sidestore-latest` (Ulara.ipa), `builds-ledger`: binaries are downloadable by anyone while the repo is public. |
| Actions artifacts | 4,749 stored (APK/IPA builds, sweep screenshots, capture shots). On a public repo any signed-in GitHub user can download them. |
| Production source maps | none: `sourcemap: false`, no `sourceMappingURL`, `.map` URL returns 403. |
| Sensitive paths on production (`.env`, `.git/config`, `package.json`, `AGENTS.md`, `backend/src/*`, `docs/`) | all return the SPA shell, no content. |
| Home-directory paths in the built bundle | none found. |
| Secrets in history | gitleaks over 1,735 commits: 11 hits, all false positives (a password alphabet constant, test fixtures, doc text, sample tokens inside saved reference pages). CI runs gitleaks on every push; GitHub secret scanning and push protection are on. |
| Public test page | `frontend/public/r322-font-test.html` is served on production (a font test page). Harmless; remove when the owner agrees. |
| Branch protection on `main` | none. |
| Other remote branches | `app/world-class`, `web/appearance-total`, the retired-identity branch. |

## 4. Third-party license audit

1,583 package versions across both lockfiles. Allowed: MIT 1,345, ISC 62, Apache-2.0 57,
BSD-3 27, BSD-2 26, MPL-2.0 14, BlueOak 12, LGPL (reviewed) 14, others under 5 each.

- **Copyleft that could force disclosure of our code (GPL, AGPL, SSPL): none.**
- `node-forge` is `(BSD-3-Clause OR GPL-2.0)`: used under BSD-3.
- **LGPL-3.0**: `@img/sharp-*` native image libraries, optional build-time tooling of the
  Expo CLI, dynamically linked, never inside the web bundle, APK or IPA. Reviewed in the policy.
- **MPL-2.0** (`lightningcss`, `axe-core`): file-level copyleft on the library's own files,
  used unmodified as build/test tools. No obligation on our code.
- **CC-BY-4.0** (`caniuse-lite` data): attribution, in `THIRD_PARTY_NOTICES.md`.
- **SIL OFL 1.1** fonts (Baloo Bhaijaan 2, Readex Pro, Geist Mono) and Liberation fonts in pdf.js: allowed
  for embedding and use; the fonts must not be sold on their own.
- Two dev-only packages (`humanize-number`, `only`) have no license field but carry MIT text in their readme.
- **Open items for the owner**: provenance and license of `frontend/public/sounds/*.mp3`,
  `frontend/public/media/*`, `frontend/public/lectures/*` and `shared/brand/*` illustrations. The lockfile
  gate cannot see these; confirm they are owned, commissioned or licensed for commercial use.

## 5. Recommendations (need the owner's decision; none applied)

1. Make the repository private (Settings, Danger zone). Check the Actions-minutes consequence first.
2. Protect `main`: require the CI checks that matter, block force-push and deletion, require the
   owner's review for CODEOWNERS paths (`.github/`, `scripts/gates/`, `LICENSE`).
3. After going private: delete or expire old Actions artifacts (set short retention), move
   release binaries behind the site or a private download, and rotate any token ever echoed in logs.
4. Register the copyright where the owner's law allows and keep dated archives of the code and
   design (evidence for enforcement). Consult counsel for takedown and contract wording.
5. Contributors and agents: require a signed assignment or work-for-hire note before accepting
   outside work, so every file is owned by the Owner.
