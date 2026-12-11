import { trainingApi, type TrainingLeaderboardEntry, type TrainingSummary } from "./training";

const fetchMock = globalThis.fetch as jest.Mock;
const level = { level: 2, tier: "BRONZE", toNext: 300, pctIntoLevel: 40 } as const;

function respond(data: unknown) {
  fetchMock.mockClear();
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, text: async () => JSON.stringify({ data }) });
}

it("returns the backend's display name and rank for the training leaderboard", async () => {
  const entry: TrainingLeaderboardEntry = {
    rank: 1, userId: "user-1", name: "سالم علي الشريف", avatarColor: null,
    avatarInitials: null, points: 700, level,
  };
  respond([entry]);
  await expect(trainingApi.leaderboard()).resolves.toEqual([entry]);
  expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/v1\/training\/leaderboard$/);
});

it("returns the training summary object rather than enrollment rows", async () => {
  const summary: TrainingSummary = {
    points: 700, level, badgeCount: 1, certificateCount: 0, tracksEnrolled: 2, tracksCompleted: 0,
    recentBadges: [{ slug: "badge-one", title: "الخطوة الأولى", rarity: "COMMON", earnedAt: "2026-12-11T12:00:00Z" }],
  };
  respond(summary);
  await expect(trainingApi.mine()).resolves.toEqual(summary);
  expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/v1\/training\/me$/);
});
