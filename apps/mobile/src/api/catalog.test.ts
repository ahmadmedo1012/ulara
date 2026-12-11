import { collegesApi } from "./catalog";

const fetchMock = globalThis.fetch as jest.Mock;
const rows = [
  { id: "a", name: "كلية العلوم", city: "طرابلس", totalXp: 42, ranks: { totalXp: 1 } },
  { id: "b", name: "كلية الآداب", city: "طرابلس", totalXp: 42, ranks: { totalXp: 1 } },
  { id: "c", name: "كلية الهندسة", city: "طرابلس", totalXp: 0, ranks: { totalXp: 3 } },
];

function respond(data: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce({
    ok: status < 400,
    status,
    text: async () => JSON.stringify(data),
  });
}

beforeEach(() => fetchMock.mockReset());

it("unwraps the public leaderboard and preserves server XP, tied ranks and zero XP", async () => {
  respond({ data: { colleges: rows } });

  await expect(collegesApi.leaderboard()).resolves.toEqual(rows);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/colleges\/leaderboard$/),
    expect.objectContaining({ method: "GET" }),
  );
});

it("preserves a successful empty leaderboard", async () => {
  respond({ data: { colleges: [] } });
  await expect(collegesApi.leaderboard()).resolves.toEqual([]);
});

it.each([null, [], { colleges: [{ ...rows[0], ranks: {} }] }])(
  "rejects an unexpected success shape instead of showing an empty leaderboard (%j)",
  async (data) => {
    respond({ data });
    await expect(collegesApi.leaderboard()).rejects.toMatchObject({ code: "BAD_JSON", status: 200 });
  },
);

it("propagates a service failure so the caller can offer retry", async () => {
  respond({ error: { code: "DB_UNAVAILABLE", message: "الخدمة غير متاحة" } }, 503);
  await expect(collegesApi.leaderboard()).rejects.toMatchObject({ code: "DB_UNAVAILABLE", status: 503 });
});
