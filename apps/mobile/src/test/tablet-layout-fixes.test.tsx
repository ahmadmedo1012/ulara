/**
 * Regressions found in the tablet emulator captures (mobile-capture run 80).
 */
import { render, type RenderResult } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { ReactElement } from "react";
import { StyleSheet } from "react-native";
import { learningApi } from "@/api/learning";
import { studentApi } from "@/api/student";
import { EmptyState } from "@/components/ui/states";
import { labelOfKey } from "@/features/governance/components";
import { metadataSummary } from "../../app/owner/activity";
import { lectureVideoHeight } from "../../app/student/lectures/[lectureId]";
import ScheduleScreen from "../../app/student/schedule";
import SkillsScreen from "../../app/student/skills";

type Node = { props: Record<string, unknown>; children?: (Node | string)[] | null };
function styles(ui: RenderResult): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const walk = (n: Node | string) => {
    if (typeof n === "string") return;
    out.push((StyleSheet.flatten(n.props.style as never) ?? {}) as Record<string, unknown>);
    n.children?.forEach(walk);
  };
  const tree = ui.toJSON() as unknown as Node | Node[];
  (Array.isArray(tree) ? tree : [tree]).forEach(walk);
  return out;
}

async function mount(node: ReactElement, client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })) {
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider>{node}</SafeAreaProvider></QueryClientProvider>);
  return { ui, close: async () => { await ui.unmount(); client.clear(); } };
}

afterEach(() => jest.restoreAllMocks());

it("names each skill from the nested skill of the real /me/skills row", async () => {
  const row = (skillId: string, name: string, level: number) => ({
    userId: "fixture-user", skillId, level, progressPct: level * 20, updatedAt: "2026-12-01T00:00:00.000Z",
    skill: { id: skillId, name, category: "fixture", icon: null },
  });
  jest.spyOn(studentApi, "skills").mockResolvedValue([row("s1", "تحليل البيانات", 3), row("s2", "Git", 2)]);
  const errors = jest.spyOn(console, "error");
  const { ui, close } = await mount(<SkillsScreen />);
  try {
    expect(await ui.findByText("تحليل البيانات")).toBeTruthy();
    expect(ui.getByText("Git")).toBeTruthy();
    expect(errors.mock.calls.filter((c) => String(c[0]).includes("unique \"key\""))).toEqual([]);
  } finally { await close(); }
});

it("seats a room's plate at 216 instead of the container width", async () => {
  const ui = await render(<EmptyState room="building" />);
  expect(styles(ui)).toContainEqual(expect.objectContaining({ width: 216, maxWidth: "100%" }));
});

it("never gives the lecture video more than half the window", () => {
  expect(lectureVideoHeight(390, 844)).toBe(219); // phone portrait keeps 16:9
  expect(lectureVideoHeight(1280, 800)).toBe(400); // tablet landscape is capped
});

it("keeps the schedule day strip at its content height", async () => {
  jest.spyOn(learningApi, "enrollments").mockResolvedValue([]);
  const { ui, close } = await mount(<ScheduleScreen />);
  try {
    expect(StyleSheet.flatten(ui.getByTestId("schedule-week-strip").props.style)).toMatchObject({ flexGrow: 0 });
  } finally { await close(); }
});

it("labels the report headline keys in Arabic", () => {
  for (const key of ["totalPapers", "publishedPapers", "totalUsers", "activeStudents"]) {
    expect(labelOfKey(key)).toMatch(/[\u0600-\u06FF]/);
  }
});

it("summarises audit metadata without raw keys or ISO timestamps", () => {
  const summary = metadataSummary({ completedAt: "2026-12-31T06:39:01.320Z" });
  expect(summary).toContain("وقت الإكمال: ");
  expect(summary).not.toMatch(/completedAt|T06:39|Z$/);
});
