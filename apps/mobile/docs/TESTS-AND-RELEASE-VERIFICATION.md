# Mobile test and release verification

## Reproduce source checks

Use Node 22.x (22.13.0 or newer within the 22.x series) and the independent
mobile lockfile. The mobile checks were run on Node 22.23.5. From `apps/mobile`, run
`npm ci`, then `bash scripts/fast-lane.sh`. Logs and default export artifacts
are grouped in a fresh directory printed at startup. `--tests`, `--exports`,
and `SKIP_EXPORT=1` are partial checks. A partial pass does not mean the full
lane passed. An interrupted run has no final verdict. Never use Jest
`--forceExit` to turn an open-handle timeout into a clean pass.

`node --test scripts/contract-check.test.mjs scripts/fast-lane.test.mjs`
checks the verification scripts with temporary, offline fixtures. These do not
exercise or substitute for the app's backend. The static API check validates
literal method/path pairs against router registrations, not response bodies,
permissions, session state, conditional routes, or dynamically built paths.
Its optional deployment health read does not determine the result.

The basic render net awaits each screen mount. The authenticated and failure
nets check selected application states with mocked transport and navigation.
The label and touch-floor nets inspect render output; they cannot measure real
touch geometry, focus order, or TalkBack/VoiceOver behavior. Coverage from Jest
is JavaScript coverage for the selected collection scope, not device coverage.

## Evidence levels

Record each command, full commit SHA, exit status, environment and, where
applicable, run URL, bundle bytes, test/coverage totals and errors.

| Evidence | What it demonstrates | What it does not demonstrate |
| --- | --- | --- |
| Expo Android/iOS export | Platform module resolution and bundle creation | Gradle or Xcode compilation, install, device behavior |
| Expo web viewport in a browser | Web build, CSS/layout at the recorded dimensions | Android/iOS runtime or hardware accessibility |
| Android emulator with the release-variant test APK | Installed app and native role paths run in a virtual environment | Physical-device behavior or a production signature |
| Device-only unsigned iOS IPA | Xcode device build and packaging | Simulator, signing, install or device behavior |
| Physical Android/iOS verification | On-device behavior on the recorded hardware and OS | Conditions or roles outside the recorded test |

For Android native role evidence, the existing five-role Maestro smoke flow
covers login, dashboard, three tabs, deep-link to settings and logout against
the isolated backend stack. Capture sizes separately from role journeys, and
record Android density and font scale. On iOS use the same behavior checks
with separate simulator or provisioned-device evidence. For both systems check
narrow width, normal width, large text, dark mode, and a real screen reader.
Do not infer iOS behavior from Android or browser measurements.

## Requests for the platform integrator (no workflow edits in this lane)

1. Run the Node script fixtures in the mobile source-gates job. Align hosted
   bundle budget measurement with the local exact 8,388,608-byte comparison;
   retain the same ceiling and make absent or empty chunks fail closed.
2. Use an artifacts-only native verification route for the candidate commit.
   The existing Android QA option is separate from signed release publication;
   confirm the current branch/ref and QA-only lane before dispatch. Do not
   dispatch the SideStore release workflow for this audit: its manual path can
   update the rolling IPA. Add a clearly nonpublishing iOS build/test job or
   run the checks on an authorized macOS CI runner. The coordinator PR's source
   gates alone do not prove a native build.
3. Report new Jest non-exit failures separately from passing assertions. Keep
   the full output for triage; do not add `--forceExit` or count timed-out runs
   as passed. Include per-file coverage along with the aggregate and list any
   source excluded from instrumentation.
