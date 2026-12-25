/**
 * The roster must not turn the wire's placeholders into a verdict: an
 * ungraded student is "—" with no band, not "0% ضعيف".
 */
import { render, screen } from "@testing-library/react-native";

import type { RosterStudent } from "@/api/teacher";
import { RosterRow, toRosterEntry } from "@/features/teacher/components";

const wire = (avgGrade: number, graded: number, countable: number, riskLevel = "OK") =>
  toRosterEntry({
    studentId: "s1",
    name: "سالم المرابط",
    universityId: "U1",
    avgGrade,
    attendancePct: 100,
    riskLevel,
    riskScore: 80,
    signals: [],
    suggestion: "الأداء مستقر",
    metricEvidence: {
      gradedArtifactCount: graded,
      countableAttendanceRecordCount: countable,
      observedAttendancePct: countable === 0 ? null : 100,
    },
  } as unknown as RosterStudent);

describe("teacher roster evidence", () => {
  it("shows no grade and no band when nothing is graded", async () => {
    const entry = wire(0, 0, 4);
    expect(entry.gradePct).toBeNull();
    expect(entry.attendancePct).toBe(100);
    await render(<RosterRow entry={entry} />);
    expect(screen.queryByText("ضعيف")).toBeNull();
    expect(screen.getByText(/الدرجات —/)).toBeTruthy();
  });

  it("keeps a real zero as a zero with its band", async () => {
    const entry = wire(0, 1, 4);
    expect(entry.gradePct).toBe(0);
    await render(<RosterRow entry={entry} />);
    expect(screen.getByText("ضعيف")).toBeTruthy();
  });

  it("gives no risk verdict without any evidence", async () => {
    const entry = wire(0, 0, 0);
    expect([entry.risk, entry.riskScore, entry.suggestion]).toEqual([null, null, null]);
    await render(<RosterRow entry={entry} />);
    expect(screen.queryByText("مستقر")).toBeNull();
  });

  it.each(["AT_RISK", "CRITICAL"])("keeps a %s verdict for a student with no records", (level) => {
    const entry = wire(0, 0, 0, level);
    expect([entry.risk, entry.riskScore, entry.suggestion]).toEqual([level, 80, "الأداء مستقر"]);
  });

  it("keeps the verdict when either grade or attendance exists", () => {
    expect(wire(80, 1, 0).risk).toBe("OK");
    expect(wire(0, 0, 4).risk).toBe("OK");
  });

  it("shows no attendance when nothing is countable", async () => {
    expect(wire(80, 1, 0).attendancePct).toBeNull();
  });
});
