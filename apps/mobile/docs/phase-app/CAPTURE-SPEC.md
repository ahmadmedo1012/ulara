# Capture rig: what exists and what to capture for the owner design review

## Rig that exists (checked in the repo, not proposed)
- `.github/workflows/mobile-capture-r366.yml`: builds one release APK, runs a KVM emulator matrix (`quick` = pixel_5 + pixel_tablet, `full` adds pixel_6_pro; a 320x568 small-phone leg via `wm size`), each leg with a seeded local backend, and drives the APK through `ulara://` deep links. iOS simulator leg is opt-in (`include_ios`, hits the live API).
- `apps/mobile/scripts/capture/`: `capture-combo.sh <TAG> <light|dark> <font> <portrait|landscape> <ROLES>` plus route lists. Route counts: PUBLIC 17, STUDENT 28, TEACHER 17, ADMIN 11, OWNER 26, QUALITY 8 = 107 routes, plus 3 student detail screens (course, lecture, exam template) when ids exist.
- Combos already run per device (capture-device.sh): light 1.0 portrait, dark 1.0 portrait (student, teacher, owner), font 2.0 portrait (student, teacher), landscape (student, teacher), small phone 320x568.

## Gaps in the rig for the changes of this phase
| change | why the rig does not prove it | spec to add (smallest) |
|---|---|---|
| side rail (>= 840 dp) | pixel_tablet portrait is ~800 dp = medium class, so the rail never shows; only the landscape combo (~1280 dp) reaches `expanded` | keep the existing landscape combo for pixel_tablet and add ADMIN, OWNER, QUALITY to it (rail is mounted in all 5 role layouts) |
| 48 dp targets, 320 dp overflow | the 320x568 leg runs light only and one role | add `calendar` and `onboarding` (route list names: calendar, onboarding via tour) at 320 and 360 wide, font 1.0 and 2.0 |
| onboarding copy/a11y | the tour is captured once per device in the default role | capture 4 steps x STUDENT + OWNER (role-aware step 2), light + dark, font 1.0 + 2.0, tablet landscape |
| heading leading (1.35 floor) | needs a font-2.0 look at h1/display screens | review the existing font-2.0 sheet for: auth-facade, onboarding step 1, student dashboard hero |

## Review list for the owner (the screens that carry this phase's changes)
1. auth-facade, auth-login (skip/link rows now 48 dp)
2. onboarding steps 1 to 4, phone portrait + tablet landscape, light + dark, font 2.0
3. student dashboard, courses, calendar (cells), profile
4. teacher dashboard; admin, owner, quality dashboards (rail on tablet landscape)
5. a destructive confirm sheet (settings logout) for the heavy-haptic path (feel only, device)
Everything is capture-only: no workflow change is needed to start, one dispatch of `mobile-capture-r366.yml` with `matrix_set=quick` covers items 1 to 4; the additions in the table are three lines in capture-device.sh.
