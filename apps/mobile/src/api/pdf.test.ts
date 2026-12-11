import type { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import { API_BASE } from "./client";
import { downloadAuthenticated, effectivePdfMaxBytes, PDF_MAX_BYTES, validatePdf, VERCEL_PDF_MAX_BYTES } from "./pdf";

const mockOpen = jest.fn();
const mockWrite = jest.fn();
const mockDelete = jest.fn();
const mockGetSession = jest.fn();
jest.mock("expo-file-system", () => ({
  File: jest.fn((...args: string[]) => ({ uri: args.join("/"), write: mockWrite, delete: mockDelete })),
  FileMode: { ReadOnly: "r" },
  Paths: { cache: "file:///cache" },
}));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
jest.mock("@/auth/session", () => ({ useSession: { getState: () => mockGetSession() } }));

const fetchMock = expoFetch as jest.Mock;
const header = new Uint8Array([37, 80, 68, 70, 45]);

beforeEach(() => {
  fetchMock.mockReset();
  mockOpen.mockReset();
  mockWrite.mockReset();
  mockDelete.mockReset();
  mockGetSession.mockReset();
  mockGetSession.mockReturnValue({ accessToken: "test-session" });
  mockWrite.mockResolvedValue(undefined);
});

describe("native PDF validation", () => {
  const file = { type: "application/pdf", name: "paper.pdf", size: 1024, open: mockOpen } as unknown as File;

  it("resolves the upload limit from the configured hostname", () => {
    expect(effectivePdfMaxBytes("https://ulara.vercel.app/api/v1")).toBe(VERCEL_PDF_MAX_BYTES);
    expect(effectivePdfMaxBytes("https://api.example.test/api/v1")).toBe(PDF_MAX_BYTES);
  });

  it("reads only the PDF header through a read-only file handle", async () => {
    const readBytes = jest.fn(async () => header);
    const close = jest.fn();
    mockOpen.mockReturnValue({ readBytes, close });
    await expect(validatePdf(file)).resolves.toBeUndefined();
    expect(mockOpen).toHaveBeenCalledWith("r");
    expect(readBytes).toHaveBeenCalledWith(5);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("rejects a truncated PDF header", async () => {
    mockOpen.mockReturnValue({ readBytes: async () => header.subarray(0, 4), close: jest.fn() });
    await expect(validatePdf(file)).rejects.toMatchObject({ code: "BAD_PDF" });
  });

  it("closes the descriptor after a read failure and gives a recoverable error", async () => {
    const close = jest.fn();
    mockOpen.mockReturnValue({ readBytes: jest.fn().mockRejectedValue(new Error("unreadable")), close });
    await expect(validatePdf(file)).rejects.toMatchObject({ code: "FILE_UNREADABLE" });
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("native protected PDF download", () => {
  it.each([
    ["/api/v1/files/papers/test.pdf", "/files/papers/test.pdf"],
    ["/files/materials/test.PDF", "/files/materials/test.PDF"],
    [`${API_BASE}/files/papers/test.pdf`, "/files/papers/test.pdf"],
  ])("downloads the contracted path %s", async (path, relative) => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, arrayBuffer: async () => header.buffer });
    const file = await downloadAuthenticated(path, "paper.pdf");
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE}${relative}`, expect.objectContaining({
      headers: { Authorization: "Bearer test-session" },
      redirect: "error",
    }));
    expect(mockWrite).toHaveBeenCalledWith(header);
    expect(file.uri).toMatch(/paper-\d+\.pdf$/);
  });

  it("rejects a non-Ulara document link before making a request", async () => {
    await expect(downloadAuthenticated("https://example.test/handout.pdf", "handout")).rejects.toMatchObject({ code: "BAD_URL" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not request a protected file without an access token", async () => {
    mockGetSession.mockReturnValue({ accessToken: null });
    await expect(downloadAuthenticated("/files/papers/test.pdf", "test")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps a non-PDF response out of the viewer cache", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(20) });
    await expect(downloadAuthenticated("/files/papers/test.pdf", "test")).rejects.toMatchObject({ code: "BAD_PDF" });
    expect(mockWrite).not.toHaveBeenCalled();
  });

  it("preserves the server's HTTP failure status", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    await expect(downloadAuthenticated("/files/papers/test.pdf", "test")).rejects.toMatchObject({ code: "DOWNLOAD_FAILED", status: 404 });
  });

  it("does not start a fetch for an already cancelled route", async () => {
    const caller = new AbortController();
    caller.abort();
    await expect(downloadAuthenticated("/files/papers/test.pdf", "test", caller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockWrite).not.toHaveBeenCalled();
  });

  function installStalledFetch() {
    fetchMock.mockImplementation((_url, { signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("native fetch ended")))));
  }

  it("cancels the in-flight download without writing bytes", async () => {
    installStalledFetch();
    const caller = new AbortController();
    const download = downloadAuthenticated("/files/papers/test.pdf", "test", caller.signal);
    caller.abort();
    await expect(download).rejects.toMatchObject({ name: "AbortError" });
    expect(mockWrite).not.toHaveBeenCalled();
  });

  it("normalizes the internal timeout separately from caller cancellation", async () => {
    jest.useFakeTimers();
    try {
      installStalledFetch();
      const download = downloadAuthenticated("/files/papers/test.pdf", "test");
      const assertion = expect(download).rejects.toMatchObject({ code: "TIMEOUT", status: 0 });
      await jest.advanceTimersByTimeAsync(20_000);
      await assertion;
      expect(mockWrite).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
