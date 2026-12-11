import type React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import CouncilDetail from "../../app/institution/councils/[id]";
import MeetingDetail from "../../app/institution/councils/[id]/meetings/[meetingId]";
import { useCouncil, useMeeting, useMeetingsPaged } from "@/features/institutional/queries";

jest.mock("@/features/institutional/queries", () => ({ useCouncil: jest.fn(), useMeeting: jest.fn(), useMeetingsPaged: jest.fn() }));
// Renderer-only list fixture: test the production row, not native virtualization.
jest.mock("@shopify/flash-list", () => {
  const { createElement, Fragment } = require("react") as typeof React;
  return {
  FlashList: ({ data, renderItem }: { data: unknown[]; renderItem: (row: { item: unknown; index: number; target: string }) => React.ReactNode }) =>
    data.map((item, index) => createElement(Fragment, { key: index }, renderItem({ item, index, target: "Cell" }))),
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
