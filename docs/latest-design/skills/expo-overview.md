# expo-overview — applied

Scope: the mobile workspace as an Expo/EAS project (`apps/mobile/package.json`, `app.config.ts`).
Method: the skill's router — confirm Expo, detect SDK, classify the goal, route to the leaf skill.

Findings
1. Confirmed Expo: `expo ~58.1.0`, `react-native 0.88.1`, `expo-router` file routes; android/ is
   committed → prebuilt/bare path (the skill's "committed ios/ or android/" rule).
2. Goal routed: "UI craft/audit" → `expo-native-ui` + `expo-ui` (+ `expo-web-to-native` for the
   idiom map); not `eas-*` (no build/submit goal), not `expo-upgrade` (SDK pinned).
3. Shared setup rule "install via agent CLI, not raw npm" — no install requested by these audits;
   any future install still lands on the frozen lockfile, recorded in `expo-ui.md` finding 1.
4. AGENTS.md has no `<!-- BEGIN EXPO AGENT CLI MANAGED BLOCK -->`; the skill only *suggests*
   `agents:setup` (it writes outside the repo) — recorded as an owner-run step, never executed.
5. Docs rule: SDK-pinned URLs apply; no `latest` docs consulted for this audit.

Status: routing complete; 1–2 verified with package/app-config reads; 3–5 recorded. No code change
needed (the router itself is the method — it placed the other five B5 skills on real surfaces).
