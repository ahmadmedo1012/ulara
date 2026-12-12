import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import FacilityDetail from "../../app/institution/facilities/[id]";
import { useCreateReservation, useFacility, useMyCapabilities, useReservationsPaged, useWorkOrdersPaged } from "@/features/institutional/queries";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/features/institutional/queries", () => ({
  useFacility: jest.fn(), useReservationsPaged: jest.fn(), useWorkOrdersPaged: jest.fn(),
  useMyCapabilities: jest.fn(), useCreateReservation: jest.fn(),
  useEquipmentPaged: () => ({ items: [] }), useSafetyIncidentsPaged: () => ({ items: [] }),
}));
const fixture = { id: "test-facility", nameAr: "معمل الاختبار", status: "ACTIVE" };

beforeEach(() => {
  MOCK_ROUTER_PARAMS.id = fixture.id;
  jest.mocked(useFacility).mockReturnValue({ data: fixture } as unknown as ReturnType<typeof useFacility>);
  jest.mocked(useMyCapabilities).mockReturnValue({ data: new Set<string>() } as unknown as ReturnType<typeof useMyCapabilities>);
});
afterEach(() => { delete MOCK_ROUTER_PARAMS.id; });

async function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
  const tree = await render(<QueryClientProvider client={client}><SafeAreaProvider><FacilityDetail /></SafeAreaProvider></QueryClientProvider>);
  return { ...tree, close: async () => { await tree.unmount(); client.clear(); } };
}

it("formats Tripoli date rollover, same-day times, and invalid intervals without raw transport text", async () => {
  jest.mocked(useReservationsPaged).mockReturnValue({ items: [
    { id: "same", status: "APPROVED", purpose: "حجز نهاري", startsAt: "2026-12-20T07:00:00Z", endsAt: "2026-12-20T08:00:00Z" },
    { id: "cross", status: "APPROVED", purpose: "حجز ليلي", startsAt: "2026-12-20T21:00:00Z", endsAt: "2026-12-20T22:30:00Z" },
    { id: "invalid", status: "APPROVED", purpose: "حجز ناقص", startsAt: "invalid", endsAt: "2026-12-20T21:30:00Z" },
  ] } as unknown as ReturnType<typeof useReservationsPaged>);
  const row = { status: "OPEN", kind: "PREVENTIVE", facility: fixture };
  jest.mocked(useWorkOrdersPaged).mockReturnValue({ items: [
    { ...row, id: "at", titleAr: "مجدول", scheduledDate: "2026-12-20T22:30:00Z" },
    { ...row, id: "none", titleAr: "غير مجدول", scheduledDate: null },
    { ...row, id: "bad", titleAr: "موعد تالف", scheduledDate: "invalid" },
  ] } as unknown as ReturnType<typeof useWorkOrdersPaged>);
  const view = await mount();
  try {
    expect(view.getByText("تُعرض مواعيد السجل بتوقيت طرابلس.")).toBeTruthy();
    expect(view.getByText("20 ديسمبر 2026 · من 9:00 ص إلى 10:00 ص")).toBeTruthy();
    expect(view.getByText("من 20 ديسمبر 2026 · 11:00 م إلى 21 ديسمبر 2026 · 12:30 ص")).toBeTruthy();
    expect(view.getByText("موعد الحجز غير متاح.")).toBeTruthy();
    expect(view.getByText(/· 21 ديسمبر 2026$/)).toBeTruthy();
    expect(view.getAllByText(/موعد الصيانة غير متاح/)).toHaveLength(1);
    expect(view.queryByText(/invalid|2026-12-20 2/)).toBeNull();
  } finally { await view.close(); }
});

it("labels booking fields as device-local without invoking the write", async () => {
  const write = jest.fn();
  jest.mocked(useReservationsPaged).mockReturnValue({ items: [] } as unknown as ReturnType<typeof useReservationsPaged>);
  jest.mocked(useWorkOrdersPaged).mockReturnValue({ items: [] } as unknown as ReturnType<typeof useWorkOrdersPaged>);
  jest.mocked(useMyCapabilities).mockReturnValue({ data: new Set(["FACILITIES_MANAGE"]) } as unknown as ReturnType<typeof useMyCapabilities>);
  jest.mocked(useCreateReservation).mockReturnValue({ mutateAsync: write } as unknown as ReturnType<typeof useCreateReservation>);
  const view = await mount();
  try {
    expect(view.getByText("أدخل وقت الحجز حسب التوقيت المحلي لجهازك.")).toBeTruthy();
    expect(view.getByText("تُعرض مواعيد السجل بتوقيت طرابلس.")).toBeTruthy();
    expect(write).not.toHaveBeenCalled();
  } finally { await view.close(); }
});
