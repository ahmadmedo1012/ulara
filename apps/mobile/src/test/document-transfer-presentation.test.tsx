import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render } from "@testing-library/react-native";
import type { File } from "expo-file-system";
import { SafeAreaProvider } from "react-native-safe-area-context";
import DocumentRoute, { buildDocumentRemotePath } from "../../app/document/[filename]";
import { downloadAuthenticated } from "@/api/pdf";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/api/pdf", () => ({ downloadAuthenticated: jest.fn() }));
const download = jest.mocked(downloadAuthenticated);
let client: QueryClient;
let tree: Awaited<ReturnType<typeof render>> | undefined;
const route = () => <QueryClientProvider client={client}><SafeAreaProvider><DocumentRoute /></SafeAreaProvider></QueryClientProvider>;

beforeEach(() => {
  MOCK_ROUTER_PARAMS.filename = "first.pdf";
  download.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
});
afterEach(async () => {
  try { await tree?.unmount(); } finally { tree = undefined; client.clear(); delete MOCK_ROUTER_PARAMS.filename; }
});

function fileFixture() {
  const remove = jest.fn();
  return { remove, file: { delete: remove, uri: "file:///fixture.pdf" } as unknown as File };
}

it("aborts an in-flight transfer on unmount and discards a raced, unowned file", async () => {
  const fixture = fileFixture();
  let complete!: (file: File) => void;
  download.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  tree = await render(route());
  const signal = download.mock.calls[0]?.[2];
  expect(signal?.aborted).toBe(false);
  await tree.unmount();
  tree = undefined;
  expect(signal?.aborted).toBe(true);
  await act(async () => { complete(fixture.file); });
  expect(fixture.remove).toHaveBeenCalledTimes(1);
});

it("aborts the old route attempt on a path change and leaves the new file usable", async () => {
  const old = fileFixture();
  const current = fileFixture();
  let complete!: (file: File) => void;
  download.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; })).mockResolvedValueOnce(current.file);
  tree = await render(route());
  const firstSignal = download.mock.calls[0]?.[2];
  MOCK_ROUTER_PARAMS.filename = "second.pdf";
  await tree.rerender(route());
  const secondSignal = download.mock.calls[1]?.[2];
  expect(firstSignal?.aborted).toBe(true);
  expect(secondSignal).not.toBe(firstSignal);
  expect(secondSignal?.aborted).toBe(false);
  await act(async () => { complete(old.file); });
  expect(old.remove).toHaveBeenCalledTimes(1);
  expect(await tree.findByRole("button", { name: "فتح في العارض" })).toBeTruthy();
  await tree.unmount();
  tree = undefined;
  expect(current.remove).not.toHaveBeenCalled();
});

/* G6 (boot gap): the route param is attacker-shaped (crafted link), so the
 * builder must pin the filename (and ns) into ONE encoded segment — a raw
 * `../` would let fetch/URL normalization aim the session-carrying request
 * outside /files/<ns>. encodeURIComponent leaves `.` unescaped (unreserved),
 * so the protective form is `..%2F..` — a single segment that is NOT a
 * dot-segment and does not collapse under URL normalization (pinned below). */
describe("buildDocumentRemotePath (G6)", () => {
  it("encodes a decoded traversal filename into one inert segment", () => {
    const built = buildDocumentRemotePath("papers", "../../auth/me");
    expect(built).toBe("/api/v1/files/papers/..%2F..%2Fauth%2Fme");
    expect(built).not.toContain("../");
    expect(built?.split("/")).toHaveLength(6);
    // The vulnerable raw form collapses out of the files prefix under URL
    // normalization; the encoded form is untouched by it.
    expect(new URL("/api/v1/files/papers/../../auth/me", "https://h.test").pathname).toBe("/api/v1/auth/me");
    expect(new URL(built!, "https://h.test").pathname).toBe(built);
  });

  it("keeps an already-%2F filename singly encoded (%252F — no double-decode hole)", () => {
    expect(buildDocumentRemotePath("papers", "..%2F..%2Fauth%2Fme"))
      .toBe("/api/v1/files/papers/..%252F..%252Fauth%252Fme");
  });

  it("leaves a normal filename and the enum namespaces byte-identical", () => {
    expect(buildDocumentRemotePath("papers", "report.pdf")).toBe("/api/v1/files/papers/report.pdf");
    expect(buildDocumentRemotePath("materials", "report.pdf")).toBe("/api/v1/files/materials/report.pdf");
  });

  it("percent-encodes spaces and Arabic filename characters", () => {
    expect(buildDocumentRemotePath("papers", "my report.pdf")).toBe("/api/v1/files/papers/my%20report.pdf");
    expect(buildDocumentRemotePath("papers", "تقرير.pdf")).toBe("/api/v1/files/papers/%D8%AA%D9%82%D8%B1%D9%8A%D8%B1.pdf");
  });

  it("encodes the ns segment too (ns is not enum-only at HEAD: params.ns fallback)", () => {
    expect(buildDocumentRemotePath("../../auth", "report.pdf"))
      .toBe("/api/v1/files/..%2F..%2Fauth/report.pdf");
  });

  it("returns null (no path, no throw) for malformed/array/empty params", () => {
    expect(buildDocumentRemotePath("papers", ["../../auth/me.pdf"])).toBeNull();
    expect(buildDocumentRemotePath("papers", undefined)).toBeNull();
    expect(buildDocumentRemotePath("papers", 42)).toBeNull();
    expect(buildDocumentRemotePath("papers", "")).toBeNull();
    expect(buildDocumentRemotePath(["papers"], "report.pdf")).toBeNull();
    expect(buildDocumentRemotePath(undefined, "report.pdf")).toBeNull();
    expect(buildDocumentRemotePath("", "report.pdf")).toBeNull();
  });
});

it("aims the download at the encoded segment for a traversal filename param", async () => {
  // Router decodes `%2F` in the link segment, so the param arrives decoded.
  MOCK_ROUTER_PARAMS.filename = "../../auth/me.pdf";
  download.mockResolvedValueOnce(fileFixture().file);
  tree = await render(route());
  expect(download.mock.calls[0]?.[0]).toBe("/api/v1/files/papers/..%2F..%2Fauth%2Fme.pdf");
  expect(await tree.findByRole("button", { name: "فتح في العارض" })).toBeTruthy();
});

it("keeps the honest error state (no aimed request) for an array filename param", async () => {
  MOCK_ROUTER_PARAMS.filename = ["a.pdf", "b.pdf"];
  download.mockRejectedValueOnce(new Error("unavailable"));
  tree = await render(route());
  expect(download.mock.calls[0]?.[0]).toBe("");
  expect(await tree.findByRole("button", { name: "إعادة المحاولة" })).toBeTruthy();
});

it("uses a fresh signal on explicit retry after a transfer failure", async () => {
  download.mockRejectedValueOnce(new Error("unavailable")).mockResolvedValueOnce(fileFixture().file);
  tree = await render(route());
  await fireEvent.press(await tree.findByRole("button", { name: "إعادة المحاولة" }));
  expect(await tree.findByRole("button", { name: "فتح في العارض" })).toBeTruthy();
  expect(download.mock.calls[0]?.[2]?.aborted).toBe(true);
  expect(download.mock.calls[1]?.[2]?.aborted).toBe(false);
});
