# expo-web-to-native — applied

Scope: the native app as the strangler target of the web product (`apps/mobile/app`, `src/api`).
Method: the skill's false-friends idiom audit (repo is already native; the mapping is the review).
Note: the full migration loop (DOM shell → strangle) is N/A — `apps/mobile` is a native Expo Router
app, not a webview; the skill's own "no repo to migrate" branch applies.

Findings
1. DOM idioms absent: `rg '\bwindow\.|\bdocument\.'` → only prose comments; `className/onClick` → 0.
2. `localStorage`: only a comment in `src/lib/tokenStorage.ts`; the code uses AsyncStorage
   (secure-store on device) — the skill's storage false-friend handled.
3. Raw relative `fetch`: 0 (the `fetch(` hits are `refetch()`); the API layer uses the shared client
   with `EXPO_PUBLIC`/cookie capture — the web data-layer swap handled.
4. CSS units (`vh/vw/rem`) → only a generated-token comment; RN styles are numeric — handled.
5. Navigation: expo-router screens, native stack + tabs; no `next/link`/React-Router carry-over.
6. Verify-by-running rule: no device/emulator in this session (the repo drives it via `mobile.yml`
   capture matrix) — static audit only; recorded, never claimed as runtime parity.

Status: 1–5 verified by grep evidence; 6 declared as not run. No code change (project already native).
