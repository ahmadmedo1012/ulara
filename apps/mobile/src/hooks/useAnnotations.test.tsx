import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useDeleteAnnotation } from "./useAnnotations";

const mockDelete = jest.fn();
jest.mock("@/api/research", () => ({ researchApi: { deleteAnnotation: (...a: unknown[]) => mockDelete(...a) } }));
const mockToastError = jest.fn();
jest.mock("@/components/ui/toast", () => ({ toast: { error: (...a: unknown[]) => mockToastError(...a) } }));
jest.mock("@/haptics", () => ({ haptics: { notify: jest.fn() } }));

function wrap() {
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const spy = jest.spyOn(qc, "invalidateQueries");
  const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return { Wrapper, spy };
}

describe("useDeleteAnnotation", () => {
  beforeEach(() => { mockDelete.mockReset(); mockToastError.mockReset(); });

  it("announces a failed delete and refetches that paper's annotations", async () => {
    mockDelete.mockRejectedValue(new Error("boom"));
    const { Wrapper, spy } = wrap();
    const { result } = await renderHook(() => useDeleteAnnotation("p1"), { wrapper: Wrapper });
    await act(async () => { result.current.mutate("a1"); });
    await waitFor(() => expect(mockToastError).toHaveBeenCalledTimes(1));
    expect(mockToastError.mock.calls[0][1]).toBe("تعذّر حذف التعليق");
    expect(spy).toHaveBeenCalledWith({ queryKey: ["research", "annotations", "p1"] });
  });

  it("refetches quietly on success", async () => {
    mockDelete.mockResolvedValue(undefined);
    const { Wrapper, spy } = wrap();
    const { result } = await renderHook(() => useDeleteAnnotation("p1"), { wrapper: Wrapper });
    await act(async () => { result.current.mutate("a1"); });
    await waitFor(() => expect(spy).toHaveBeenCalled());
    expect(mockDelete).toHaveBeenCalledWith("a1");
    expect(mockToastError).not.toHaveBeenCalled();
  });
});
