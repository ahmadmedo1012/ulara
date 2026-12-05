# VERSIONING — build numbers scheme (the monotonic law)

**Status**: law (A1-06) · **Arithmetic lives in ONE place**: `apps/mobile/scripts/version-code.cjs` (required by `app.config.ts` at prebuild time; policy in `src/lib/app-version.ts`).

## Android versionCode

```
versionCode = CHANNEL_BASE[channel] + github.run_number
```

| Channel | Base | Env in CI | Used by |
|---|---|---|---|
| `release` | 1,000,000 | `ULARA_BUILD_CHANNEL=release` | `android-apk.yml` release lane (main-only; untouched) |
| `qa` | 2,000,000 | `ULARA_BUILD_CHANNEL=qa` | `android-apk.yml` QA lane |
| `devclient` | 3,000,000 | `ULARA_BUILD_CHANNEL=devclient` | `mobile.yml` native-build lane |

- `run_number` never repeats inside a workflow → a channel's builds are strictly increasing (monotonic).
- Disjoint bases keep lanes from outranking each other: a QA/dev-client binary can never claim to be newer than a release build of the same run (the `/status` update policy compares codes — `src/lib/app-version.ts`).
- No run number (bare clone, local `expo run:android`) → `versionCode = 1`; a developer can always prebuild offline.
- Non-positive/non-integer run numbers throw at config time — a build that cannot prove its ordering fails loudly, never ships a duplicate code.
- Android's ceiling is 2,147,483,647; at 1 run/minute the `release` channel reaches it in ~4,000 years. Not a practical risk.

## iOS CFBundleVersion

- `CFBundleShortVersionString` = app semver; `CFBundleVersion` = the build number injected from the run (`github.run_number`), monotonic per workflow. Verified on every IPA build by the SideStore workflow's PlistBuddy readout (printed in the job summary).
- The unsigned IPA is never published from a branch dispatch; the rolling `sidestore-latest` release updates only from main pushes (untouched law).

## Proof (nets)

- `apps/mobile/src/lib/version-code.test.ts` — arithmetic + channel-bases law.
- `apps/mobile/src/lib/app-version.test.ts` — `/status` policy half.
- `apps/mobile/src/test/ci-law.test.ts` — **doc/impl parity**: the bases documented HERE must equal `CHANNEL_BASE` in `scripts/version-code.cjs`, and the QA/IPA budget gates documented in `REPRODUCIBILITY.md` must appear verbatim in the workflows (single source of truth on both sides).
