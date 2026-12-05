# react-native-best-practices — applied

Scope: FPS/re-render, lists, bundle, TTI, memory in the mobile workspace.
Method: the skill's Measure → Optimize → Re-measure → Validate guardrails, applied statically where
no device is attached (the repo's device matrix runs in `mobile.yml`/`mobile-soak.yml`).

Findings
1. Lists: virtualized — FlashList 28 files; ScrollView maps are bounded (see react-native-skills #2).
   The skill's "no ScrollView for long lists" rule holds.
2. Re-renders: no speculative `useMemo`/`useCallback` edits made (guardrail: only with profiler
   evidence). One real per-row allocation was removed (`tripoliMinutes` Intl) — that is the
   "expensive work outside items" fix, not memo theatre.
3. Bundle/barrel imports: root `lucide-react-native` imports are `import type` only (2 sites); runtime
   icons import per-icon paths; no new dependency, no bundle growth (web ceiling untouched).
4. TTI: native navigation via expo-router/react-native-screens; app uses `expo-splash-screen`; no
   synchronous heavy work added. No claim of measured TTI (no device this session).
5. Memory: no listeners/timers added by this pass; the touched code is pure formatting.
6. Android 16 KB alignment / R8: native build config territory, untouched; recorded for the app-build
   track (the JSON explicitly owns mobile builds).

Status: 1–3 verified, 2’s one fix landed, 4–6 recorded without measured claims. No other code change.
