import { examsApi } from "./exams";

it("returns the filtered question-bank rows from the backend's plain data envelope", async () => {
  const fetchMock = globalThis.fetch as jest.Mock;
  fetchMock.mockClear();
  const row = {
    id: "q1", type: "MCQ", prompt: "ما عاصمة ليبيا؟", difficulty: "EASY",
    points: 2, choices: ["طرابلس", "سبها"], category: { title: "جغرافيا" }, author: "سلمى المهدي", tags: [],
  };
  fetchMock.mockResolvedValueOnce({
    ok: true, status: 200, text: async () => JSON.stringify({ data: [row] }),
  });

  await expect(examsApi.questionBank({ type: "MCQ", q: "ليبيا" })).resolves.toEqual([row]);
  const [url, init] = fetchMock.mock.calls[0];
  const [path, query] = String(url).split("?");
  expect(path).toMatch(/\/api\/v1\/question-bank$/);
  expect(init.method).toBe("GET");
  const params = new URLSearchParams(query);
  expect(params.get("q")).toBe("ليبيا");
  expect(params.get("type")).toBe("MCQ");
});
