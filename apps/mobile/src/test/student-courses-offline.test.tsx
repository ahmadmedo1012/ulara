import { act, fireEvent, render } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { learningApi } from "@/api/learning";
import type { EnrollmentRow } from "@/api/types";
import StudentCourses from "../../app/student/(tabs)/courses";

jest.mock("@/api/learning", () => ({
  learningApi: { enrollments: jest.fn(async () => []) },
}));

const key = ["enrollments", "me", null] as const;
const emptyTitle = "لا توجد مقرّرات";
const offlineTitle = "أنت غير متصل بالإنترنت";
const cachedEnrollment: EnrollmentRow = {
  id: "enrollment-fixture",
  progressPct: 24,
  offering: {
    id: "offering-fixture",
    term: "2026-1",
    course: { id: "course-fixture", code: "AR101", name: "مدخل إلى اللغة العربية" },
  },
};

beforeEach(() => {
  jest.mocked(learningApi.enrollments).mockClear();
  onlineManager.setOnline(false);
});
afterEach(() => onlineManager.setOnline(true));

async function mount(cached?: EnrollmentRow[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (cached !== undefined) client.setQueryData(key, cached);
  const route = await render(<QueryClientProvider client={client}><StudentCourses /></QueryClientProvider>);
  return { client, route, dispose: async () => { await route.unmount(); client.clear(); } };
}

it("uses the offline state in list and grid until the first enrollment load resolves", async () => {
  const { client, route, dispose } = await mount();
  try {
    await route.findByText(offlineTitle);
    expect(client.getQueryState(key)).toMatchObject({ status: "pending", fetchStatus: "paused" });
    expect(route.queryByText(emptyTitle)).toBeNull();
    await fireEvent.press(route.getByRole("tab", { name: "عرض شبكة" }));
    expect(route.getByText(offlineTitle)).toBeTruthy();
    expect(route.queryByText(emptyTitle)).toBeNull();
    expect(learningApi.enrollments).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    await route.findByText(emptyTitle);
    expect(route.queryByText(offlineTitle)).toBeNull();
    expect(learningApi.enrollments).toHaveBeenCalledTimes(1);
  } finally { await dispose(); }
});

it("preserves a confirmed cached empty result while offline", async () => {
  const { client, route, dispose } = await mount([]);
  try {
    expect(client.getQueryState(key)).toMatchObject({ status: "success", data: [] });
    await route.findByText(emptyTitle);
    expect(route.queryByText(offlineTitle)).toBeNull();
    expect(learningApi.enrollments).not.toHaveBeenCalled();
  } finally { await dispose(); }
});

it("preserves cached course rows in list and grid while offline", async () => {
  const { route, dispose } = await mount([cachedEnrollment]);
  try {
    const course = { name: /مدخل إلى اللغة العربية/ };
    await route.findByRole("button", course);
    await fireEvent.press(route.getByRole("tab", { name: "عرض شبكة" }));
    await route.findByRole("button", course);
    expect(route.queryByText(offlineTitle)).toBeNull();
    expect(learningApi.enrollments).not.toHaveBeenCalled();
  } finally { await dispose(); }
});
