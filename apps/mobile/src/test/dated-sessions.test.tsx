/** Dated run sessions sit above the weekly slots and replace today's slot of the same run. */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { learningApi } from "@/api/learning";
import { studentApi } from "@/api/student";
import { sessionsApi, type MySession } from "@/api/sessions";
import { teacherApi } from "@/api/teacher";
import { sessionTimes, withoutReplaced } from "@/features/sessions/dated";
import StudentHome from "../../app/student/(tabs)/dashboard";
import StudentSchedule from "../../app/student/schedule";
import TeacherDashboard from "../../app/teacher/(tabs)/dashboard";
import TeacherSchedule from "../../app/teacher/(tabs)/schedule";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => "i1",
}));

// Monday 4 January 2027, 10:00 in Tripoli.
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2027-01-04T08:00:00Z"));
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const session = (id: string, offeringId: string, startsAt: string, as: MySession["as"] = "LEARNER"): MySession => ({
  id, offeringId, courseCode: offeringId.toUpperCase(), courseName: `دورة ${offeringId}`, term: "ربيع", startsAt,
  endsAt: new Date(Date.parse(startsAt) + 3_600_000).toISOString(),
  room: "R9", facilityName: null, link: null, topic: null, trainerName: "سالم علي", as,
});
const slot = (id: string, dayOfWeek: number, startTime: string) => ({ id, dayOfWeek, startTime, endTime: "23:00", room: "W1" });
const run = (id: string, schedule: ReturnType<typeof slot>[]) => ({ id, term: "ربيع", course: { id, code: id.toUpperCase(), name: `دورة ${id}` }, schedule });

async function mount(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider>{node}</SafeAreaProvider></QueryClientProvider>);
  await act(async () => { await jest.advanceTimersByTimeAsync(50); });
  return { ui, done: async () => { await ui.unmount(); client.clear(); } };
}

it("reads Tripoli wall times and replaces only the same run on the same day", () => {
  const late = session("s", "a", "2027-01-04T22:30:00Z");
  expect(sessionTimes(late)).toEqual({ date: "2027-01-05", startTime: "00:30", endTime: "01:30" });
  const slots = [{ offeringId: "a" }, { offeringId: "b" }];
  expect(withoutReplaced(slots, [late], "2027-01-04")).toEqual(slots);
  expect(withoutReplaced(slots, [late], "2027-01-05")).toEqual([{ offeringId: "b" }]);
});

it("lists a learner's dated sessions and drops today's replaced weekly slot", async () => {
  jest.spyOn(learningApi, "enrollments").mockResolvedValue([
    { id: "e1", offering: run("a", [slot("w1", 1, "12:00")]) },
    { id: "e2", offering: run("b", [slot("w2", 1, "14:00")]) },
  ] as never);
  jest.spyOn(sessionsApi, "mine").mockResolvedValue([
    session("s1", "a", "2027-01-04T11:00:00Z"),
    session("t", "z", "2027-01-04T12:00:00Z", "TRAINER"),
  ]);
  const { ui, done } = await mount(<StudentSchedule />);
  await waitFor(() => expect(ui.getByLabelText(/^موعد دورة a/)).toBeTruthy());
  expect(ui.getByText("13:00–14:00")).toBeTruthy();
  expect(ui.queryByText("12:00–23:00")).toBeNull();
  expect(ui.getByText("14:00–23:00")).toBeTruthy();
  expect(ui.queryByLabelText(/^موعد دورة z/)).toBeNull();
  await done();
});

it("shows a run that has only dated sessions instead of an empty timetable", async () => {
  jest.spyOn(learningApi, "enrollments").mockResolvedValue([]);
  jest.spyOn(sessionsApi, "mine").mockResolvedValue(
    Array.from({ length: 7 }, (_, i) => session(`s${i}`, "a", `2027-01-${10 + i}T09:00:00Z`)),
  );
  const { ui, done } = await mount(<StudentSchedule />);
  await waitFor(() => expect(ui.getAllByLabelText(/^موعد دورة a/)).toHaveLength(5));
  expect(ui.queryByText("لا يوجد جدول مسجّل")).toBeNull();
  await fireEvent.press(ui.getByText("عرض كل المواعيد (7)"));
  expect(ui.getAllByLabelText(/^موعد دورة a/)).toHaveLength(7);
  await done();
});

it("keeps the weekly timetable when the sessions feed fails", async () => {
  jest.spyOn(learningApi, "enrollments").mockResolvedValue([{ id: "e1", offering: run("a", [slot("w1", 1, "12:00")]) }] as never);
  jest.spyOn(sessionsApi, "mine").mockRejectedValue(new Error("boom"));
  const { ui, done } = await mount(<StudentSchedule />);
  await waitFor(() => expect(ui.getByText(/تعذّر تحميل المواعيد المحددة/)).toBeTruthy());
  expect(ui.getByText("12:00–23:00")).toBeTruthy();
  await done();
});

it.each([["schedule", TeacherSchedule], ["dashboard", TeacherDashboard]] as const)(
  "shows a trainer's %s both sources, once per run today",
  async (name, Screen) => {
    for (const key of Object.keys(teacherApi) as (keyof typeof teacherApi)[]) jest.spyOn(teacherApi, key).mockResolvedValue([] as never);
    jest.spyOn(teacherApi, "offerings").mockResolvedValue([run("a", [slot("w1", 1, "12:00")]), run("b", [slot("w2", 1, "14:00")])] as never);
    jest.spyOn(sessionsApi, "mine").mockResolvedValue([session("s1", "a", "2027-01-04T11:00:00Z", "TRAINER")]);
    const { ui, done } = await mount(<Screen />);
    const times = (from: string, to: string) => ui.queryByText(new RegExp(`${from}\\s*[–—]\\s*${to}`));
    await waitFor(() => expect(times("13:00", "14:00")).toBeTruthy());
    expect(times("14:00", "23:00")).toBeTruthy();
    expect(times("12:00", "23:00")).toBeNull();
    await done();
  },
);

const off = (id: string, offeringId: string, startsAt: string, as: MySession["as"] = "LEARNER"): MySession =>
  ({ ...session(id, offeringId, startsAt, as), status: "CANCELLED", link: "https://meet.example/x" });

it("labels a cancelled session, offers no link, and keeps the weekly slot hidden", async () => {
  jest.spyOn(learningApi, "enrollments").mockResolvedValue([{ id: "e1", offering: run("a", [slot("w1", 1, "12:00")]) }] as never);
  jest.spyOn(sessionsApi, "mine").mockResolvedValue([off("s1", "a", "2027-01-04T11:00:00Z")]);
  const { ui, done } = await mount(<StudentSchedule />);
  await waitFor(() => expect(ui.getByLabelText(/^موعد دورة a.*ملغاة$/)).toBeTruthy());
  expect(ui.getByText("ملغاة")).toBeTruthy();
  expect(ui.queryByText("رابط اللقاء")).toBeNull();
  expect(ui.queryByText("12:00–23:00")).toBeNull();
  await done();
});

it("marks a cancelled session in the trainer's today queue", async () => {
  for (const key of Object.keys(teacherApi) as (keyof typeof teacherApi)[]) jest.spyOn(teacherApi, key).mockResolvedValue([] as never);
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([run("a", [slot("w1", 1, "12:00")])] as never);
  jest.spyOn(sessionsApi, "mine").mockResolvedValue([off("s1", "a", "2027-01-04T11:00:00Z", "TRAINER")]);
  const { ui, done } = await mount(<TeacherDashboard />);
  await waitFor(() => expect(ui.getByText("ملغاة")).toBeTruthy());
  expect(ui.queryByText("قادمة")).toBeNull();
  expect(ui.queryByText(/12:00\s*—\s*23:00/)).toBeNull();
  await done();
});

it("labels a cancelled class on the learner home and does not make it the next step", async () => {
  jest.spyOn(studentApi, "resume").mockResolvedValue(null as never);
  jest.spyOn(studentApi, "gaps").mockResolvedValue([] as never);
  jest.spyOn(studentApi, "dashboard").mockResolvedValue({
    kpi: { courseCount: 1, attendancePct: null, pendingAssignmentsCount: 0, totalXp: 0 }, term: null,
    agenda: {
      classes: [{ id: "c1", offeringId: "a", courseName: "دورة a", courseCode: "A", startTime: "12:00", endTime: "13:00", when: "today", status: "CANCELLED" }],
      assignments: [], live: [], exams: [],
    },
  } as never);
  const { ui, done } = await mount(<StudentHome />);
  await waitFor(() => expect(ui.getByLabelText(/^حصة دورة a.*ملغاة$/)).toBeTruthy());
  expect(ui.queryByLabelText(/حصة اليوم التالية/)).toBeNull();
  await done();
});
