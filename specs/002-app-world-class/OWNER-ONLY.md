# OWNER-ONLY — items reserved for Ahmed (cannot be done by the agent)

Written before `/speckit-tasks` per the constitution addendum (A4). The agent does all preparation possible for each item; the item never appears as an open task in `tasks.md`.

| # | Item | Why owner-only | Preparation already done / possible on branch |
|---|------|----------------|-----------------------------------------------|
| 1 | Real-phone session test (auth/session refresh/offline queue/SecureStore) | Needs a physical device + owner judgement; behaviour frozen by law | Untouched code paths; soak workflow exists (`mobile-soak.yml`) for emulator-side proof; capture rig exercises the login journey on emulators with a login-event evidence gate |
| 2 | Google Play / Apple Developer accounts, store submission | Legal + billing identity | Store-readiness docs, screenshot sets generated as CI artifacts (Arabic, light/dark, phone + tablet), permissions/privacy-manifest audit produced — no submission performed |
| 3 | FCM v1 key + APNs key + `PUSH_ENABLED=true` push delivery config | Secrets only the owner can create (feature-parity §1 marks 🔗) | Client + backend push paths already wired on main; documented in feature-parity; nothing to change in app code |
| 4 | Android release signing identity / 4 `ANDROID_*` secrets | Never modified by law (A1) | Release lane untouched; QA lane proves the pipeline |
| 5 | EAS account / OTA policy | EAS permanently retired for this app (`docs/mobile.md`) | None needed |
| 6 | Approving and merging the PR | Merge order is the owner's | Draft PR opened early; marked ready when finished; never merged by the agent |
| 7 | Rotating the GitHub PAT shared in chat | Token hygiene | (Owner action outside the repo — rotate after the task closes) |
