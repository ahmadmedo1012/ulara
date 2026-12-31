import { API_BASE, mediaSource } from "./client";

const origin = API_BASE.replace(/\/api\/v1\/?$/, "");

/* Run 52888765003: the seeded lecture's video failed to load. */
test("a web-hosted lecture path loads from the web origin, without the token", () => {
  expect(mediaSource("/lectures/se301-01-intro.mp4", "t")).toEqual({
    uri: `${origin}/lectures/se301-01-intro.mp4`,
    headers: undefined,
  });
});

test("an uploaded lecture loads from the API with the token", () => {
  expect(mediaSource("/api/v1/files/lectures/a.mp4", "t")).toEqual({
    uri: `${API_BASE}/files/lectures/a.mp4`,
    headers: { Authorization: "Bearer t" },
  });
});

test("another host never receives the token", () => {
  expect(mediaSource("https://video.example.test/a.mp4", "t")?.headers).toBeUndefined();
  expect(mediaSource(`${origin}.evil.test/api/v1/a.mp4`, "t")?.headers).toBeUndefined();
  expect(mediaSource("//video.example.test/a.mp4", "t")?.headers).toBeUndefined();
  expect(mediaSource(null, "t")).toBeNull();
});
