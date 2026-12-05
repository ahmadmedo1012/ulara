import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import * as hooks from "./useNotifications";
import { useMarkRead, safeDeepLink } from "./useNotifications";

const mockPatch = jest.fn();
jest.mock("@/api/client", () => ({ get: jest.fn(), post: jest.fn(), del: jest.fn(), patch: (...a: unknown[]) => mockPatch(...a) }));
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
});

describe("module surface", () => {
  // Dead exports rot (and once hid a wrong route). Every export here has an importer in app/ or src/.
  it("exports exactly the used names", () => {
    expect(Object.keys(hooks).sort()).toEqual(["safeDeepLink", "useMarkAllRead", "useMarkRead", "useUnreadCount"]);
  });
});
