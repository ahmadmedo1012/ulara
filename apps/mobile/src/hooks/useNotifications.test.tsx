import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import * as hooks from "./useNotifications";
import { useMarkRead, safeDeepLink } from "./useNotifications";

const mockPatch = jest.fn();
jest.mock("@/api/client", () => ({ getPaged: jest.fn(), post: jest.fn(), del: jest.fn(),
  patch: (...a: unknown[]) => mockPatch(...a), registerAuthBridge: jest.fn() }));
jest.mock("@/lib/push", () => ({ clearPushBadge: jest.fn() }));
const mockToastError = jest.fn();
jest.mock("@/components/ui/toast", () => ({ toast: { error: (...a: unknown[]) => mockToastError(...a) } }));


function wrap() {
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const spy = jest.spyOn(qc, "invalidateQueries");
  const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return { Wrapper, spy };
}

describe("useMarkRead failure", () => {
  beforeEach(() => { mockPatch.mockReset(); mockToastError.mockReset(); });

  it("tells the user and refetches when marking one notification read fails", async () => {
    mockPatch.mockRejectedValue(new Error("boom"));
    const { Wrapper, spy } = wrap();
    const { result } = await renderHook(() => useMarkRead(), { wrapper: Wrapper });
    await act(async () => { result.current.mutate("n1"); });
    await waitFor(() => expect(mockToastError).toHaveBeenCalledTimes(1));
    expect(mockToastError.mock.calls[0][1]).toBe("تعذّر التعليم كمقروء");
    expect(spy).toHaveBeenCalledWith({ queryKey: ["notifications"] });
  });

  it("stays silent on success", async () => {
    mockPatch.mockResolvedValue({ id: "n1" });
    const { Wrapper } = wrap();
    const { result } = await renderHook(() => useMarkRead(), { wrapper: Wrapper });
    await act(async () => { result.current.mutate("n1"); });
    await waitFor(() => expect(mockPatch).toHaveBeenCalled());
    expect(mockToastError).not.toHaveBeenCalled();
  });
});

describe("safeDeepLink", () => {
  it("allows in-app paths only", () => {
    expect(safeDeepLink("/student/courses")).toBe("/student/courses");
    expect(safeDeepLink("//evil.example")).toBeNull();
    expect(safeDeepLink("https://evil.example")).toBeNull();
    expect(safeDeepLink(null)).toBeNull();
  });

  // ── r431 slice 14 (boot gap G7): safeDeepLink delegates to the ONE ──
  // shared safe-internal-path reader (boot.tsx `safeContinueParam`).
  // The SAME hostile/benign table is pinned in boot.test.ts — both
  // readers must agree, always. Trap targets (`/auth/login`) now read
  // as no-link here too (intended behavior change for the push reader:
  // consumers treat null as «skip navigation»).
  it("shared hostile table: external, malformed, control and non-string links read as no-link", () => {
    const hostile: unknown[] = [
      "//evil.com",
      "https://evil.com",
      "/\\evil",
      "/path with space",
      "/student/co\nurses",
      "/a\tb",
      "/\u0001x",
      "/a\u007fb",
      "%E0%A4%A",
      ["/a", "/b"],
      42,
      null,
      "",
      "/auth/login",
    ];
    for (const h of hostile) expect(safeDeepLink(h)).toBeNull();
    expect(() => safeDeepLink("%E0%A4%A")).not.toThrow();
  });

  it("shared benign table: legitimate push/inbox paths pass unchanged", () => {
    expect(safeDeepLink("/student/courses/c1")).toBe("/student/courses/c1");
    expect(safeDeepLink("/teacher/exams/t3?tab=grades")).toBe("/teacher/exams/t3?tab=grades");
    expect(safeDeepLink("/about")).toBe("/about");
    expect(safeDeepLink("/student/courses")).toBe("/student/courses");
    expect(safeDeepLink("/student/dashboard")).toBe("/student/dashboard");
  });
});

describe("module surface", () => {
  // Dead exports rot (and once hid a wrong route). Every export here has an importer in app/ or src/.
  it("exports exactly the used names", () => {
    expect(Object.keys(hooks).sort()).toEqual(["safeDeepLink", "useMarkAllRead", "useMarkRead", "useUnreadCount"]);
  });
});
