# Capture rig: what exists and what to capture for the owner design review

> **002-app-world-class update (2026-12-06, A1-16…A1-21)** — the numbers and legs below are current:
> - Route lists grew: **PUBLIC 31, STUDENT 36, TEACHER 19, ADMIN 13, OWNER 29, QUALITY 10 = 138 static entries** (+ a new `routes-OFFLINE.txt`, 5 entries) covering the whole 134-route tree except `dev-gallery` (dev-guarded), the `(root)` facade alias, `document/[filename]` and `vision/[slug]` (no seeded entity — honest skip, logged in `apps/mobile/docs/world-class/PHASES.md`).
> - Detail sweeps are **role-conditional** in `capture-deeplinks.sh`: PUBLIC resolves college/competition/training-track/lesson ids; STUDENT keeps course/lecture/exam-template; TEACHER adds students-offering and exams-template; ADMIN/QUALITY/OWNER resolve the institutional workspace details (person, council + meeting, program, facility, research paper, appointment) plus admin/permissions/<userId> (ADMIN) and owner/institutions/ulara-demo (OWNER). Ids come from the leg's seeded DB; missing tables skip honestly.
> - New legs on the phone device: **offline leg** (wifi+data OFF, OWNER routes sweep → honest offline banners, restored after), **slow-network leg** (`adb emu network speed edge`, cold-start timing saved to `cold-start-<device>-slow-network.txt` + a screenshot, then `full` restored), and **font-2.0 now covers ALL five roles** (long-Arabic coverage for the thin groups).
> - Installs in the rig are lockfile-exact (`npm ci` incl. `tools/`).

## Rig that exists (checked in the repo, not proposed)
- `.github/workflows/mobile-capture-r366.yml`: builds one release APK, runs a KVM emulator matrix (`quick` = pixel_5 + pixel_tablet, `full` adds pixel_6_pro), each leg with a seeded local backend, and drives the APK through `ulara://` deep links. iOS simulator leg is opt-in (`include_ios`, hits the live API).
- `apps/mobile/scripts/capture/`: `capture-combo.sh <TAG> <light|dark> <font> <portrait|landscape> <ROLES>` plus route lists. Route counts: PUBLIC 17, STUDENT 28, TEACHER 17, ADMIN 11, OWNER 26, QUALITY 8 = 107 routes, plus 3 student detail screens (course, lecture, exam template) when ids exist.
- Combos run per device (capture-device.sh): light 1.0 portrait (all 5 roles), dark 1.0 portrait (student, teacher, owner), font 2.0 portrait (student, teacher), landscape (all 5 roles on phone AND tablet), and on the phone leg a size-density matrix: HOME + student calendar at 320x568 / 360x640 × font 1.0 / 2.0 (portrait-locked), plus the first-run tour at the same four size/font combos captured pre-completion (`.maestro/shots-onboarding-size.yaml`).

## Gap coverage after the matrix patch
| change | rig proof | status |
|---|---|---|
| side rail (>= 840 dp) | the landscape combo now logs in all 5 roles on phone and tablet; the rail mounts in every role layout and only landscape reaches `expanded` | COVERED |
| 48 dp targets, 320 dp overflow | the phone leg shoots HOME + student calendar (verified on screen by shots-calendar-size.yaml) at 320 and 360 wide, font 1.0 and 2.0 | COVERED |
| onboarding copy/a11y | the tour's 4 steps are captured at 320/360 × font 1.0/2.0 pre-completion (student) + once at native size | PARTIAL: the OWNER role-aware step 2 is still uncaptured — only the student fixture owes the tour (test-accounts.ts); an owner variant needs a seed/fixture change, out of this patch's scope |
| heading leading (1.35 floor) | needs a font-2.0 look at h1/display screens | review the font-2.0 sheets for: auth-facade, onboarding step 1 (now at 4 size/font combos), student dashboard hero |

## Review list for the owner (the screens that carry this phase's changes)
1. auth-facade, auth-login (skip/link rows now 48 dp)
2. onboarding steps 1 to 4: phone 320/360 × font 1.0/2.0 + native size; tablet native
3. student dashboard, courses, calendar (cells at 320/360 × font 1.0/2.0), profile
4. teacher dashboard; admin, owner, quality dashboards (rail on phone + tablet landscape)
5. a destructive confirm sheet (settings logout) for the heavy-haptic path (feel only, device)
Everything is capture-only: the matrix patch touched `capture-device.sh` and added one Maestro flow — no workflow edit was needed. One dispatch of `mobile-capture-r366.yml` with `matrix_set=quick` covers items 1 to 4. Note (pre-existing): the push trigger paths list the workflow and `scripts/capture/**` but not `apps/mobile/.maestro/**`, so a scoped push touching only a flow file does not re-run the rig — dispatch manually after flow-only changes.
