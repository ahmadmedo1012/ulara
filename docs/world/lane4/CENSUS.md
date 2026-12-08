# Lane 4 — screen census (route groups × world-contract gap, ranked)

Method: the 147-route tree grouped by shell; every group re-keyed through the
world choke points (`design/tokens.ts` ← `@/brand/world`, `ui/text`, `ui/*`,
motion presets, art palette). Gap = what still needed group-specific work
AFTER the global re-key. Capture evidence: the r366 rig artifacts on this
branch (`mobile-capture-r366` run on `world/4-mobile-app`).

## Ranked table (highest gap first)

| # | Screen group | Routes | Re-key status after the global pass | Residual gap → action taken on this branch |
|---|---|---|---|---|
| 1 | Exam runner (`student/online-exams/[templateId]`) | 1 | full re-key via palette/type | haptic grammar violated the silent-run law → ALL haptics removed, its 5 Buttons opt out (`haptic={false}`) |
| 2 | Assignments (`student/assignments`) | 1 | full re-key | same haptic rule → selection haptic removed |
| 3 | Role chrome (`TabBar`, `SideRail`, `AppTopBar`) | 2 components | re-keyed automatically | bright amber failed the icon tier (2.2:1 on surface) → indicator dot + active icon morph moved to the deep amber `accentStrong`; unread badge keeps the bright amber FILL (ink label 7.43:1) |
| 4 | Legacy modal family (`Sheet`, `ConfirmDialog`, `OptionSheet`) | 1 file | re-keyed automatically | square top corners (a r397 leftover) → world radii (32 sheet, 22 dialog) |
| 5 | Dashboards' indicator glyphs (student/teacher KPI rings, governance ring, calendar/biometric/document icons, notifications unread dot) | ~8 call sites | re-keyed automatically | same icon-tier law → `p.accentStrong` |
| 6 | Onboarding (`onboarding.tsx`) | 1 | re-keyed; body rides the lead rung | hand-tuned BODY_LEADING 30 (pre-contract) → the world lead 19/1.7 → 32, scales with OS font size |
| 7 | Auth (`auth/*`) | 6 | full re-key (welcome grid backdrop + plan draw-in + one amber CTA) | none — verified by pins |
| 8 | Student home + tabs | 6 | full re-key (hero card, ledgers, chips, skeletons) | none observed — capture review |
| 9 | Teacher home + tabs | 6 | full re-key | none observed — capture review |
| 10 | Admin/Quality/Owner tabs | 18 | full re-key | none observed — capture review |
| 11 | Institutional workspace (`institution/**`) | 21 | full re-key | none observed — capture review |
| 12 | Public surfaces (search, settings, about, help, contact, legal, vision, colleges, competitions, training, community, campus, achievements) | ~40 | full re-key | none observed — capture review |
| 13 | First frame (`index` Boot, splash) | 2 | grounds re-keyed in app.config; dark splash regenerated | none — cold start verified by capture legs |
| 14 | Art plates (40+ empty/error/onboarding plates) | shared grammar | palette re-keyed (ink/paper/amber hairlines) | none — original grammar, only the palette moved |

## Where the evidence lands
- `mobile-capture-r366` quick matrix (pixel_5 + pixel_tablet): light/dark,
  font 1.0/2.0, portrait/landscape, all five roles + public sweep + deep links
  — artifacts `android-capture-*`, `scroll-*.mp4`, cold/warm start timings.
- `android-apk` QA lane: debug-signed APK + `apksigner` verification.
- `build-ios-sidestore`: unsigned IPA + config validation.
- The fresh-eyes review of the captured sheets is recorded in FINAL.md.
