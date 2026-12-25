import type { TeacherMetricEvidence, TeacherOffering } from '../../hooks/resources/teacher';

interface EvidenceSource { metricEvidence?: TeacherMetricEvidence }

/** The old wire numbers also encode missing data. Keep them out of the read UI unless backed by evidence. */
export function recordedGrade(value: number, source: EvidenceSource): number | null {
  return (source.metricEvidence?.gradedArtifactCount ?? 0) > 0 && Number.isFinite(value) ? value : null;
}

/** An OK with no graded work and no countable attendance comes from the risk
 *  model's neutral defaults, so it is no verdict. A non-OK level stays: once
 *  sessions exist, a student with no records scores 0% attendance on the server. */
export function lacksRiskEvidence(source: EvidenceSource & { riskLevel: string }): boolean {
  const metric = source.metricEvidence;
  return source.riskLevel === 'OK' && !!metric
    && metric.gradedArtifactCount === 0 && metric.countableAttendanceRecordCount === 0;
}

export function observedAttendance(source: EvidenceSource | undefined): number | null {
  const metric = source?.metricEvidence;
  const pct = metric?.observedAttendancePct;
  return metric && metric.countableAttendanceRecordCount > 0 && pct != null && pct >= 0 && pct <= 100 ? pct : null;
}

function timeMinutes(time: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

interface TimetableRow {
  key: string;
  offeringId: string;
  startTime: string;
  endTime: string;
  courseName: string;
  courseCode: string;
  room: string | null;
  enrolled: number;
  overlapping: boolean;
}

/** Group the teacher's recorded weekly slots by term/day before testing intervals. */
export function teacherTimetable(offerings: readonly TeacherOffering[]) {
  const terms = new Map<string, Map<number, TimetableRow[]>>();
  for (const offering of offerings) {
    for (const slot of offering.schedule) {
      if (!Number.isInteger(slot.dayOfWeek) || slot.dayOfWeek < 0 || slot.dayOfWeek > 6) continue;
      const days = terms.get(offering.term) ?? new Map<number, TimetableRow[]>();
      terms.set(offering.term, days);
      const rows = days.get(slot.dayOfWeek) ?? [];
      days.set(slot.dayOfWeek, rows);
      rows.push({
        key: `${offering.id}:${slot.id ?? rows.length}`,
        offeringId: offering.id,
        startTime: slot.startTime,
        endTime: slot.endTime,
        courseName: offering.course.name,
        courseCode: offering.course.code,
        room: slot.room ?? offering.room ?? null,
        enrolled: offering._count.enrollments,
        overlapping: false,
      });
    }
  }
  return [...terms].map(([term, days]) => ({
    term,
    days: [...days].sort(([a], [b]) => a - b).map(([dow, rows]) => {
      rows.sort((a, b) => a.startTime.localeCompare(b.startTime));
      let active: Array<{ end: number; row: TimetableRow }> = [];
      for (const row of rows) {
        const start = timeMinutes(row.startTime);
        const end = timeMinutes(row.endTime);
        if (!term.trim() || !(start < end)) continue;
        active = active.filter((previous) => previous.end > start);
        for (const previous of active) {
          if (previous.row.offeringId !== row.offeringId) {
            previous.row.overlapping = true;
            row.overlapping = true;
          }
        }
        active.push({ end, row });
      }
      return { dow, items: rows };
    }),
  }));
}
