# Ulara Mobile — أُلارا

Native Arabic-first (RTL) mobile app for the Ulara education platform,
built with **Expo SDK 58 / React Native 0.88.2 / expo-router / TypeScript**,
wired to the live production API.

```
API   https://ulara.vercel.app/api/v1
App   ly.ulara.app · slug ulara
Push Expo project id — registered (@rh2011s-team/ulara, r379; app.config.ts carries the real default, EXPO_PUBLIC_PUSH_PROJECT_ID overrides it, and the zero placeholder disables push honestly. Remote delivery still rides the backend PUSH_ENABLED flag — dark by default, see «Honest limits»)
```

## Quick start

Use Node 22.x, minimum 22.13.0. The mobile checks were run on 22.23.5.

```bash
cd apps/mobile
npm ci                 # independent lockfile — NOT part of the root workspace
npm run start          # Expo dev server (dev-client build on device/emulator)
npm run typecheck      # tsc --noEmit (strict)
npm run lint           # expo lint
npm run contract-check # static API-parity gate vs ../../backend source
```

`.env` (all values are public config — no secrets ever live in the bundle):

```
EXPO_PUBLIC_API_BASE_URL=https://ulara.vercel.app/api/v1
```

## Design law and the audit nets

- **The mobile design law:** [`docs/DESIGN-MOBILE.md`](docs/DESIGN-MOBILE.md) — colour roles,
  type ladder and Dynamic Type behaviour, spacing/radius, motion and haptic grammar, the
  sheet and state systems, touch/focus/announcement rules, RTL craft and wide screens.
  `docs/CONTRACTS.md` tells you how to use the system; DESIGN-MOBILE tells you what it is.
- **The primitives gallery:** `app/dev-gallery.tsx` (`ulara://dev-gallery`) renders every
  primitive × state × theme. It only renders in a development build or when
  `EXPO_PUBLIC_SHOW_GALLERY=1`; in a production build it shows an honest "not available" state.
- **Nets that walk every route** (run in `npm test`):
  `src/test/render-net.test.tsx`, `authed-net`, `poisoned-net`, `a11y-labels` and —
  new in r396 — `target-size.test.tsx`, which holds every interactive node's declared box
  to the 44 dp floor. All five must stay green; a new screen is covered automatically.
- **The whole fast lane locally:** `bash scripts/fast-lane.sh` (typecheck · expo lint ·
  contract-check · tokens/icon checks · api-types drift · jest · both exports · the 8 MB
  per-platform budget).

## Where things live

| Area | Location |
|---|---|
| Routes (file-based, deep-linkable) | `app/**` — `app/(role)/**` role homes, `app/student/**`, `app/teacher/**`, `app/admin/**`, `app/quality/**`, `app/owner/**`, public pages at the root |
| Typed API layer (one file per backend family) | `src/api/*.ts` — `client.ts` is the transport (Bearer + manual `ulara_refresh` cookie replay + single-flight refresh + normalized Arabic errors) |
| Auth & institution context | `src/auth/session.ts` (Zustand + SecureStore) |
| Design system | `src/design/{tokens,fonts,theme}.tsx` + primitives in `src/components/ui/**` (FROZEN — see `docs/CONTRACTS.md`) |
| App chrome | `src/components/shell/**` (top bars, tabs, feedback sheet host) |
| Feature surfaces | `src/features/**` (ai, messages, notifications, student, teacher, governance…) |
| Hooks | `src/hooks/**` (institution scope, notifications, query helpers) |
| Format utils (RTL digits, Africa/Tripoli dates) | `src/lib/format.ts` — every user-facing number goes through `latn()/num()/pct()` |
| Icons & splash | `assets/images/**` — regenerate from the brand mark via `npm run icons` |
| Docs | `docs/feature-parity.md` (the acceptance matrix), `docs/CONTRACTS.md` (agent file ownership), `docs/push-backend-proposal.md` |

## Roles & institution context

Five platform roles (STUDENT, TEACHER, ADMIN, QUALITY, OWNER) plus academic
positions (dean, associate dean, department head). `useSession()` exposes
the active institution; **every institution-scoped TanStack Query key is
suffixed via `useInstitutionScope()`** so switching institution never serves
cross-context caches. Route groups under `app/**` mirror the web paths so
`ulara://` deep links resolve to the same destinations as web routes.

## Backend contract

- Success `{ data, meta? }` · errors `{ error: { code, message, details? } }`
- `POST /auth/login|register|select-institution` respond with
  `Set-Cookie: ulara_refresh=…` — the native client captures the value and
  replays it manually (httpOnly is a browser constraint, not a transport one).
- Access tokens are 15-min JWTs; refresh is single-flight; logout, password
  change, and reset bump `tokenVersion` → hard session clear on the client.

**Drift gate:** `npm run contract-check` statically extracts every endpoint the
app consumes and every route the backend source registers, then diffs them
(method + path, parameter-name agnostic). It caught 7 real drifts on its first
run (notifications path, theme verb, chapter mutations, a nonexistent
`GET /admin/users/:id`) — run it in CI or before any merge touching
`src/api/**` or `backend/src/http/routes/**`.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:501879db6e18df38accb8ed406b4eff43770a73ee2b0a96270895ea29fddf54e -->

## Build and verify a native release

Pushes to `main` that change mobile sources or shared assets start the Android and iOS workflows. A maintainer with workflow dispatch access can also run them manually.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:eeddd865f50da8596922202bf3681eb4f56616482047369ba95af7f4be3a6dd9 -->

- [Android APK](../../.github/workflows/android-apk.yml) builds the QA artifact and publishes the signed [Android download](https://github.com/ahmadmedo1012/ulara/releases/latest/download/ulara.apk). Compare the source SHA and signing certificate in the release body before distributing the file; the rolling release name alone does not identify a build.

To verify the downloaded Android artifact, put `ulara.apk` and the matching
`SHA256SUMS.txt` from the same release in an empty directory and run:

```sh
sha256sum -c SHA256SUMS.txt
apksigner verify --verbose --print-certs ulara.apk
```

Check the certificate SHA-256 against your trusted distribution certificate.
The checksum verifies the bytes; the release body records the source commit.

<!-- /coderabbit-ai-generated:v1 -->
- [iOS SideStore](../../.github/workflows/build-ios-sidestore.yml) uploads an unsigned IPA to the workflow run.
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:ce3ecb25cebd358dcfb0dfdc8254b2e0af86aa567570b3aae455e67ae388e0a7 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:c4cd427ca5104c1d0262a4eb2ace90afee48d003f73d8fd45f5efdddb34cdc96 -->

- [Mobile](../../.github/workflows/mobile.yml) lists source gates and emulator jobs separately. To verify a device build, open the five-role emulator job and its screenshots. A skipped job produces no device evidence, even when the overall workflow is green. The signed APK and SideStore IPA have separate build receipts.

For a manual display check, open the screen with a synthetic account on a
disposable Android emulator. From `apps/mobile`, run:

```sh
bash scripts/capture-device-display.sh emulator-5554 /tmp/ulara-display-student
```

Use the serial from `adb devices` and a new directory per role. Inspect the PNG
and matching text record for the baseline, 320 dp, 200% text, 768 dp and rotation
request. The manifest requests portrait: a rotation setting alone does not prove
a landscape layout. Check the rendered image. The script restores the previous
display, font and rotation settings on exit.

<!-- /coderabbit-ai-generated:v1 -->

<!-- /coderabbit-ai-generated:v1 -->

Ship application and dependency changes in a new native build. The status response carries `minAppVersion` (required update) and `latestAppVersion` (available update). For rollback and installation requirements see [the mobile runbook](../../docs/mobile.md).

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:76ea6098dee82e8353887602aa80f308c2f0b57229f38b6dfd987d0dc6aa302c -->

### Verify the rolling iOS file against a commit

If downloading the Actions ZIP is unavailable, the iOS workflow publishes the same unsigned IPA, checksum and build metadata together in the [SideStore release](https://github.com/ahmadmedo1012/ulara/releases/tag/sidestore-latest). In an empty directory, set `EXPECTED_COMMIT` to the full SHA being accepted and run:

```sh
gh release download sidestore-latest --repo ahmadmedo1012/ulara \
  --pattern Ulara.ipa --pattern SHA256SUMS.txt --pattern build-info.json
test "$(jq -r .commit build-info.json)" = "$EXPECTED_COMMIT"
sha256sum -c SHA256SUMS.txt
unzip -tq Ulara.ipa
```

Record the Actions run and the verified source together. A rolling tag can advance before a previously started download finishes. The IPA is unsigned; checksum verification does not sign it or establish App Store distribution.

## Synchronizing with main

<!-- /coderabbit-ai-generated:v1 -->

Start from current `main`. After a backend change run `npm run typecheck`, `npm run contract-check`, and `npm run api:types` in `apps/mobile`; inspect the generated diff before publishing. Update [feature parity](docs/feature-parity.md) only for verified behavior.

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:6a1dba4fdaa1be1c6efd3ca436977b1c94ad239bd2fa0823a0099e7d1b6e82af -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:b6cf52a58e9224e1976465325400c22e4e9eebea98fc28cec747678e4a4c8c89 -->

## Device evidence

For the 200% font sample, the tool reads the device's effective setting before writing an image. A successful settings command alone is insufficient: if the emulator keeps another scale, the capture fails and restores its previous settings. For rotation, use the dimensions and measured orientation in the adjacent text file; a rotation request does not prove that the app rotated.

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:43321ad18a8bbd2da9b27888742f2d28a7c38239fe0e7e5beb862f9b31e00c1c -->

On a disposable emulator, open a role screen signed in with a synthetic account. Run `bash scripts/capture-device-display.sh emulator-5554 /tmp/ulara-display` from this directory (substitute your serial and a new directory). It records PNGs and display settings for the initial screen, 320 dp, 200% font scale, 768 dp and a rotation request, then restores the original overrides. Repeat for the screens under review. Check the images: the current manifest requests portrait, so requesting rotation does not establish landscape support. A screen capture does not establish that a five-role journey passed.

<!-- /coderabbit-ai-generated:v1 -->

## Honest limits (current)

<!-- /coderabbit-ai-generated:v1 -->

- Remote push: the client side is live (permission ask → Expo token →
  `POST /me/push-devices`; `src/lib/push.tsx`) and the backend owns the
  device model (`PushDevice`, `/me/push-devices`, fan-out module gated
  by `PUSH_ENABLED` — **dark by default**). Until the flag lights in
  the deployment, notifications ride the in-app inbox only;
  `docs/push-backend-proposal.md` keeps the rollout history.
- The AI assistant's "suggest" surfaces are the backend's own template
  simulation, disclosed in-app as «محاكاة».
- PDF review annotation parity is read/annotate via the built-in viewer;
  drawing-grade ink parity remains a web capability.
