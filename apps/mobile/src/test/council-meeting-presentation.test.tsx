import type React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import CouncilDetail from "../../app/institution/councils/[id]";
import MeetingDetail from "../../app/institution/councils/[id]/meetings/[meetingId]";
import { useCouncil, useMeeting, useMeetingsPaged } from "@/features/institutional/queries";

jest.mock("@/features/institutional/queries", () => ({ useCouncil: jest.fn(), useMeeting: jest.fn(), useMeetingsPaged: jest.fn() }));
// Renderer-only list fixture: test the production row, not native virtualization.
jest.mock("@shopify/flash-list", () => {
  const { createElement, Fragment } = require("react") as typeof React;
  const { ScrollView } = require("react-native") as typeof import("react-native");
  return {
    FlashList: ({ data, renderItem, ListHeaderComponent, ListFooterComponent, onEndReached }: {
      data: unknown[];
      renderItem: (row: { item: unknown; index: number; target: string }) => React.ReactNode;
      ListHeaderComponent?: React.ReactNode;
      ListFooterComponent?: React.ReactNode;
      onEndReached?: () => void;
    }) => createElement(ScrollView, { testID: "mock-virtual-scroll", onScroll: onEndReached },
      ListHeaderComponent,
      ...data.map((item, index) => createElement(Fragment, { key: index }, renderItem({ item, index, target: "Cell" }))),
      ListFooterComponent,
    ),
  };
});

const args = {
  id: "meeting-1", councilId: "council-1", seqNumber: 1,
  status: "SCHEDULED", location: null, agendaSummary: null,
};

async function mount(Route: React.ComponentType) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  const tree = await render(<QueryClientProvider client={client}><SafeAreaProvider><Route /></SafeAreaProvider></QueryClientProvider>);
  return { ...tree, close: async () => { await tree.unmount(); client.clear(); } };
}

it.each([
  ["2026-12-20T22:30:00.000Z", "21 ديسمبر 2026 · 12:30 ص"],
  ["invalid", "الموعد غير متاح"],
  [null, "الموعد غير متاح"],
])("uses the same truthful Tripoli schedule in the list, accessibility name and detail (%s)", async (scheduledAt, expected) => {
  const meeting = { ...args, scheduledAt };
  jest.mocked(useCouncil).mockReturnValue({ data: { nameAr: "المجلس", memberships: [] } } as unknown as ReturnType<typeof useCouncil>);
  jest.mocked(useMeetingsPaged).mockReturnValue({ items: [meeting] } as unknown as ReturnType<typeof useMeetingsPaged>);
  jest.mocked(useMeeting).mockReturnValue({ data: { ...meeting, minutes: [] } } as unknown as ReturnType<typeof useMeeting>);
  const list = await mount(CouncilDetail);
  try {
    expect(list.getByText(`الاجتماع رقم 1 · ${expected}`)).toBeTruthy();
    expect(list.getByRole("button", { name: `الاجتماع رقم 1 · ${expected}` })).toBeTruthy();
  } finally { await list.close(); }
  const detail = await mount(MeetingDetail);
  try {
    expect(detail.getByText(expected)).toBeTruthy();
    expect(detail.queryByText(/2026-12-20 22:30/)).toBeNull();
  } finally { await detail.close(); }
});

const longCouncil = { nameAr: "المجلس", memberships: Array.from({ length: 22 }, (_, i) => ({
  id: `member-${i}`, person: { fullNameAr: `عضو المجلس ${i + 1}` }, startDate: "2026-01-01", status: "ACTIVE", role: "MEMBER",
})) };

it("places all memberships and the register in the same populated virtual scroller, retaining pagination", async () => {
  const next = jest.fn();
  jest.mocked(useCouncil).mockReturnValue({ data: longCouncil } as unknown as ReturnType<typeof useCouncil>);
  jest.mocked(useMeetingsPaged).mockReturnValue({ items: [{ ...args, scheduledAt: "2026-12-20T22:30:00.000Z" }], hasNextPage: true, onEndReached: next } as unknown as ReturnType<typeof useMeetingsPaged>);
  const view = await mount(CouncilDetail);
  try {
    const register = view.getByTestId("mock-virtual-scroll");
    expect(within(register).getByText("عضو المجلس 22")).toBeTruthy();
    expect(within(register).getByRole("button", { name: /الاجتماع رقم 1/ })).toBeTruthy();
    await fireEvent.scroll(register);
    expect(next).toHaveBeenCalledTimes(1);
  } finally { await view.close(); }
});

it.each(["loading", "error", "empty"])("keeps the long roster and %s meeting status in a single refreshable scroller", async (state) => {
  const refetch = jest.fn();
  jest.mocked(useCouncil).mockReturnValue({ data: longCouncil } as unknown as ReturnType<typeof useCouncil>);
  jest.mocked(useMeetingsPaged).mockReturnValue({ items: [], isLoading: state === "loading", isError: state === "error", refetch } as unknown as ReturnType<typeof useMeetingsPaged>);
  const view = await mount(CouncilDetail);
  try {
    const register = within(view.getByTestId("mock-virtual-scroll"));
    expect(register.getByText("عضو المجلس 22")).toBeTruthy();
    expect(view.getAllByTestId("mock-virtual-scroll")).toHaveLength(1);
    if (state === "loading") expect(register.getByLabelText("جارٍ تحميل الاجتماعات")).toBeTruthy();
    if (state === "error") {
      expect(register.getByText("تعذّر تحميل سجل الاجتماعات.")).toBeTruthy();
      await fireEvent.press(view.getByRole("button", { name: "إعادة المحاولة" }));
      expect(refetch).toHaveBeenCalledTimes(1);
    }
    expect(Boolean(register.queryByText("لا اجتماعات بعد"))).toBe(state === "empty");
  } finally { await view.close(); }
});
