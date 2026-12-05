# r396 — DEPENDENCIES

**None added. None removed. None upgraded.**

`apps/mobile/package.json` and `package-lock.json` are untouched in this round:
`git diff --stat origin/main -- apps/mobile/package.json apps/mobile/package-lock.json`
is empty on the branch head.

## Evaluated and declined

| candidate | why it was considered | why it was declined |
|---|---|---|
| `@expo/ui` | the installed Expo skills recommend it as the default sheet / picker / switch layer, and it would give genuinely native SwiftUI/Compose controls | It is a **native module**: adding it changes the native fingerprint, which queues a native build and a store review outside this round's authority. It would also duplicate the existing `@gorhom/bottom-sheet` engine that r341's emulator forensics stabilised (root provider, portal coordinates, Android gesture interaction) — a swap needs its own round with device evidence. Recorded in `PROPOSALS.md` with its risk. |
| `@shopify/flash-list` upgrade | list performance | already on 2.3.3; no measured reason to move |
| any icon set | — | the Lucide-only rule is a contract and the icon gate enforces it |

## Tooling that ran without being installed into the app

- `npx jest`, `npx tsc`, `npx expo export` — all from the existing lockfile.
- No EAS command was run (EAS Build is retired for this repo).
- No Android/iOS toolchain was installed: this environment has no `adb`/`emulator`.

## Native fingerprint impact of this round

**None from dependencies.** No `app.config.ts` native field changed (plugins,
permissions, icons, bundle ids, version codes, scheme are all untouched). The
new `app/dev-gallery.tsx` is a JS route file — no native graph.
