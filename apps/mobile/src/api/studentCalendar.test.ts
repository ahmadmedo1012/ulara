import { API_BASE } from "./client";
import { studentApi, type StudentCalendar } from "./student";

const from = "2026-11-01T00:00:00.000+02:00";
const to = "2026-11-30T23:59:59.999+02:00";
const utc = { from: "2026-10-31T22:00:00.000Z", to: "2026-11-30T21:59:59.999Z" };
const course = { offeringId: "off-1", courseName: "الهندسة", courseCode: "ENG" };
const fetchMock = globalThis.fetch as jest.Mock;

beforeEach(() => fetchMock.mockClear());

function respond(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce({ ok: status < 400, status, text: async () => JSON.stringify(body) });
}

it("passes an exact inclusive window and returns all four calendar collections", async () => {
  const wire: StudentCalendar = {
    ...utc,
    assignments: [{ ...course, id: "a1", title: "واجب", type: "HOMEWORK", dueAt: utc.to }],
    live: [{ ...course, id: "l1", title: "لقاء", scheduledAt: utc.from, status: "CANCELLED" }],
    exams: [{ id: "e1", title: "اختبار", kind: "MIDTERM", openAt: null, closeAt: utc.to,
      courseName: null, courseCode: null, facultyName: "العلوم" }],
    schedule: [{ ...course, id: "s1", dayOfWeek: 0, startTime: "09:00", endTime: "10:00", room: null }],
  };
  respond(200, { data: wire });

  await expect(studentApi.calendar({ from, to })).resolves.toEqual(wire);
  const [url, init] = fetchMock.mock.calls[0];
  const [path, query] = String(url).split("?");
  const params = new URLSearchParams(query);
  expect(path).toBe(`${API_BASE}/me/calendar`);
  expect(init.method).toBe("GET");
  expect(params.get("from")).toBe(from);
  expect(params.get("to")).toBe(to);
  expect(params.get("institutionId")).toBeNull();
  expect(params.get("userId")).toBeNull();
});

it("preserves a real empty calendar distinctly from a validation failure", async () => {
  const empty: StudentCalendar = { ...utc, assignments: [], live: [], exams: [], schedule: [] };
  respond(200, { data: empty });
  await expect(studentApi.calendar({ from, to })).resolves.toEqual(empty);

  respond(400, { error: { code: "BAD_REQUEST", message: "نهاية النطاق يجب أن تكون بعد بدايته" } });
  await expect(studentApi.calendar({ from: to, to: from })).rejects.toMatchObject({ code: "BAD_REQUEST", status: 400 });
});
