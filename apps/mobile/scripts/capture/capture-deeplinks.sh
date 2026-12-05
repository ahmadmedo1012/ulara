#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# r366 capture rig — capture-deeplinks.sh <ROLE> <TAG>
#
# Drives the app through every route in routes-<ROLE>.txt via ulara://
# deep links and screencaps each. Requires a booted emulator with adb on
# PATH. For role routes, run AFTER the Maestro login journey lands the
# session (the PUBLIC sweep runs logged-out, before any login).
#
# Environment: DEEPLINK_WAIT (seconds per screen, default 4).
# Output: shots/<TAG>/<ROLE>/<NAME>.png
# ═══════════════════════════════════════════════════════════════════════════
set -u
ROLE="${1:?role}"; TAG="${2:-base}"
LIST="apps/mobile/scripts/capture/routes-${ROLE}.txt"
DIR="shots/${TAG}/${ROLE}"
[ -f "$LIST" ] || { echo "::error::route list missing: $LIST"; exit 1; }
mkdir -p "$DIR"
WAIT="${DEEPLINK_WAIT:-4}"

# r367 — the r366 ledger's deferred set, wired: the detail routes with
# params ride the SEED's real ids. One id per entity is read straight
# from the leg's own seeded database (psql on :5433; the workspace is
# the labeled demo slug ulara-demo so the rows belong to the session's
# institution). A missing psql or empty table skips the detail set
# honestly — the static sweep always runs.
#
# 002-app-world-class (A1-16): the detail set is ROLE-CONDITIONAL now and
# covers the whole route tree — public detail routes (college,
# competition, training track + lesson), student details, teacher
# details, and the shared institutional-workspace details for
# ADMIN/QUALITY/OWNER (person, council + meeting, program, facility,
# research paper, appointment, per-user permissions, owner institution).
# vision/[slug] and document/[filename] stay unwired: they carry no
# seeded entity (vision renders contentless data; documents ride the
# uploads dir) — logged in apps/mobile/docs/world-class/PHASES.md.
DETAILS=""
if command -v psql >/dev/null 2>&1; then
  PGURL="${DATABASE_URL:-postgresql://ulara@localhost:5433/ulara}"
  q() { psql "$PGURL" -tAc "$1" 2>/dev/null || true; }
  DEMO="ulara-demo"
  case "$ROLE" in
    PUBLIC)
      FACULTY_ID=$(q "SELECT f.id FROM \"Faculty\" f JOIN \"Institution\" i ON f.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      COMPETITION_ID=$(q "SELECT c.id FROM \"Competition\" c JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      TRACK_SLUG=$(q "SELECT t.slug FROM \"TrainingTrack\" t LIMIT 1")
      LESSON_ID=$(q "SELECT l.id FROM \"TrainingLesson\" l LIMIT 1")
      [ -n "$FACULTY_ID" ] && DETAILS+="detail-college|colleges/$FACULTY_ID"$'\n'
      [ -n "$COMPETITION_ID" ] && DETAILS+="detail-competition|competitions/$COMPETITION_ID"$'\n'
      [ -n "$TRACK_SLUG" ] && DETAILS+="detail-training|training/$TRACK_SLUG"$'\n'
      [ -n "$TRACK_SLUG" ] && [ -n "$LESSON_ID" ] && DETAILS+="detail-training-lesson|training/$TRACK_SLUG/lesson/$LESSON_ID"$'\n'
      echo "detail ids wired (PUBLIC): college=${FACULTY_ID:-none} competition=${COMPETITION_ID:-none} track=${TRACK_SLUG:-none} lesson=${LESSON_ID:-none}"
      ;;
    STUDENT)
      OFFERING_ID=$(q "SELECT o.id FROM \"CourseOffering\" o JOIN \"Course\" c ON o.\"courseId\"=c.id JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      LECTURE_ID=$(q "SELECT l.id FROM \"Lecture\" l JOIN \"CourseOffering\" o ON l.\"offeringId\"=o.id JOIN \"Course\" c ON o.\"courseId\"=c.id JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      TEMPLATE_ID=$(q "SELECT t.id FROM \"ExamTemplate\" t JOIN \"CourseOffering\" o ON t.\"offeringId\"=o.id JOIN \"Course\" c ON o.\"courseId\"=c.id JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      [ -n "$OFFERING_ID" ] && DETAILS+="detail-course|student/courses/$OFFERING_ID"$'\n'
      [ -n "$LECTURE_ID" ] && DETAILS+="detail-lecture|student/lectures/$LECTURE_ID"$'\n'
      [ -n "$TEMPLATE_ID" ] && DETAILS+="detail-exam-template|student/online-exams/$TEMPLATE_ID"$'\n'
      echo "detail ids wired (STUDENT): offering=${OFFERING_ID:-none} lecture=${LECTURE_ID:-none} template=${TEMPLATE_ID:-none}"
      ;;
    TEACHER)
      OFFERING_ID=$(q "SELECT o.id FROM \"CourseOffering\" o JOIN \"Course\" c ON o.\"courseId\"=c.id JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      TEMPLATE_ID=$(q "SELECT t.id FROM \"ExamTemplate\" t JOIN \"CourseOffering\" o ON t.\"offeringId\"=o.id JOIN \"Course\" c ON o.\"courseId\"=c.id JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      [ -n "$OFFERING_ID" ] && DETAILS+="detail-students-offering|teacher/students/$OFFERING_ID"$'\n'
      [ -n "$TEMPLATE_ID" ] && DETAILS+="detail-exam-template|teacher/exams/$TEMPLATE_ID"$'\n'
      echo "detail ids wired (TEACHER): offering=${OFFERING_ID:-none} template=${TEMPLATE_ID:-none}"
      ;;
    ADMIN|QUALITY|OWNER)
      PERSON_ID=$(q "SELECT p.id FROM \"InstitutionalPerson\" p JOIN \"Institution\" i ON p.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      COUNCIL_ID=$(q "SELECT c.id FROM \"Council\" c JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      MEETING_ID=$(q "SELECT m.id FROM \"CouncilMeeting\" m JOIN \"Council\" c ON m.\"councilId\"=c.id JOIN \"Institution\" i ON c.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      PROGRAM_ID=$(q "SELECT p.id FROM \"Program\" p JOIN \"Institution\" i ON p.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      FACILITY_ID=$(q "SELECT f.id FROM \"Facility\" f JOIN \"Institution\" i ON f.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      PAPER_ID=$(q "SELECT r.id FROM \"ResearchPaper\" r JOIN \"Institution\" i ON r.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      APPOINTMENT_ID=$(q "SELECT a.id FROM \"PositionAppointment\" a JOIN \"Institution\" i ON a.\"institutionId\"=i.id WHERE i.slug='$DEMO' LIMIT 1")
      [ -n "$PERSON_ID" ] && DETAILS+="detail-person|institution/people/$PERSON_ID"$'\n'
      [ -n "$COUNCIL_ID" ] && DETAILS+="detail-council|institution/councils/$COUNCIL_ID"$'\n'
      [ -n "$COUNCIL_ID" ] && [ -n "$MEETING_ID" ] && DETAILS+="detail-council-meeting|institution/councils/$COUNCIL_ID/meetings/$MEETING_ID"$'\n'
      [ -n "$PROGRAM_ID" ] && DETAILS+="detail-program|institution/programs/$PROGRAM_ID"$'\n'
      [ -n "$FACILITY_ID" ] && DETAILS+="detail-facility|institution/facilities/$FACILITY_ID"$'\n'
      [ -n "$PAPER_ID" ] && DETAILS+="detail-research|institution/research/$PAPER_ID"$'\n'
      [ -n "$APPOINTMENT_ID" ] && DETAILS+="detail-appointment|institution/appointments/$APPOINTMENT_ID"$'\n'
      if [ "$ROLE" = "ADMIN" ]; then
        USER_ID=$(q "SELECT u.id FROM \"User\" u WHERE u.email='registrar@test.ly' LIMIT 1")
        [ -n "$USER_ID" ] && DETAILS+="detail-admin-permissions|admin/permissions/$USER_ID"$'\n'
      fi
      if [ "$ROLE" = "OWNER" ]; then
        DETAILS+="detail-owner-institution|owner/institutions/$DEMO"$'\n'
      fi
      echo "detail ids wired ($ROLE): person=${PERSON_ID:-none} council=${COUNCIL_ID:-none} meeting=${MEETING_ID:-none} program=${PROGRAM_ID:-none} facility=${FACILITY_ID:-none} paper=${PAPER_ID:-none} appointment=${APPOINTMENT_ID:-none}"
      ;;
  esac
fi

while IFS='|' read -r NAME ROUTE; do
  [ -z "${NAME:-}" ] && continue
  case "$NAME" in \#*) continue ;; esac
  # r372 — adb consumes the loop's stdin (the route list) unless it is
  # closed: the sweep stopped after the FIRST route. </dev/null fixes it.
  adb shell am start -W -a android.intent.action.VIEW -d "ulara://$ROUTE" >/dev/null 2>&1 </dev/null
  sleep "$WAIT"
  adb exec-out screencap -p > "$DIR/$NAME.png" 2>/dev/null
  echo "captured $ROLE/$NAME ($ROUTE)"
done < "$LIST"
if [ -n "$DETAILS" ]; then
  printf '%s' "$DETAILS" | while IFS='|' read -r NAME ROUTE; do
    [ -z "${NAME:-}" ] && continue
    adb shell am start -W -a android.intent.action.VIEW -d "ulara://$ROUTE" >/dev/null 2>&1 </dev/null
    sleep "$WAIT"
    adb exec-out screencap -p > "$DIR/$NAME.png" 2>/dev/null
    echo "captured $ROLE/$NAME ($ROUTE)"
  done
fi
echo "$ROLE sweep done: $(ls -1 "$DIR" | wc -l) shots in $DIR"
