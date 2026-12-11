import { adminApi } from "./admin";
import { catalogApi } from "./catalog";
import { learningApi } from "./learning";
import { ownerApi } from "./owner";
import { researchApi } from "./research";
import { socialApi } from "./social";
import { studentApi } from "./student";
import { trainingApi } from "./training";

const page = 2;
const limit = 3;
const fetchMock = globalThis.fetch as jest.Mock;

// These route handlers emit {data, meta}, not {data: {data, meta}}.
// Use real mobile transport so stripping the outer envelope fails the test.
const cases: [string, () => Promise<unknown>, Record<string, string>?][] = [
  ["/admin/courses", () => adminApi.courses({ page, limit, q: "علوم" }), { q: "علوم" }],
  ["/admin/papers", () => adminApi.papers(page, limit), {}],
  ["/admin/papers", () => researchApi.papersAdmin(page, limit, "علوم"), { q: "علوم" }],
  ["/admin/users", () => adminApi.users({ page, limit, role: "STUDENT" }), { role: "STUDENT" }],
  ["/courses", () => learningApi.courses({ page, limit, institutionSlug: "test-college" }), { institutionSlug: "test-college" }],
  ["/library/books", () => catalogApi.libraryBooks({ page, limit, q: "علوم" }), { q: "علوم" }],
  ["/owner/users", () => ownerApi.users({ page, limit }), {}],
  ["/owner/activity", () => ownerApi.activity(page, limit), {}],
  ["/feedback", () => socialApi.feedback(page, limit, "open"), { status: "open" }],
  ["/notifications", () => studentApi.notifications(page, limit), {}],
  ["/messages", () => studentApi.messages(page, limit), {}],
];

describe("native page-mode backend envelopes", () => {
  beforeEach(() => fetchMock.mockClear());

  it.each(cases)("keeps page metadata for %s", async (path, load, filters) => {
    const unread = path === "/notifications" || path === "/messages" ? { unread: 5 } : {};
    const wire = { data: [{ id: "row-4" }], meta: { page, limit, total: 12, totalPages: 4, ...unread } };
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, text: async () => JSON.stringify(wire) });

    await expect(load()).resolves.toEqual(wire);
    const [url, init] = fetchMock.mock.calls[0];
    const [pathname, query] = String(url).split("?");
    const params = new URLSearchParams(query);
    expect(pathname).toMatch(new RegExp(`/api/v1${path}$`));
    expect(init.method).toBe("GET");
    expect(params.get("page")).toBe(String(page));
    expect(params.get("limit")).toBe(String(limit));
    for (const [key, value] of Object.entries(filters ?? {})) expect(params.get(key)).toBe(value);
  });
});

it.each([undefined, "ckdiy9p2k0000hf6qyc7e2rtg"])(
  "sends a JSON object when marking incoming messages read (sender %s)",
  async (fromUserId) => {
    fetchMock.mockClear();
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: { updated: 2 } }),
    });

    await expect(studentApi.readAllMessages(fromUserId)).resolves.toEqual({ updated: 2 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/messages\/read-all$/);
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual(fromUserId === undefined ? {} : { fromUserId });
  },
);


it.each([undefined, "إجابة"])(
  "sends a JSON object when completing a training lesson (answer %s)",
  async (quizAnswer) => {
    fetchMock.mockClear();
    const result = { newlyCompleted: true, pointsAwarded: 5, totalPoints: 20, level: { level: 1, tier: "BRONZE", toNext: 480, pctIntoLevel: 4 }, newBadges: [] };
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, text: async () => JSON.stringify({ data: result }) });

    await expect(trainingApi.completeLesson("lesson-1", quizAnswer)).resolves.toEqual(result);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/training\/lessons\/lesson-1\/complete$/);
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual(quizAnswer === undefined ? {} : { quizAnswer });
  },
);
