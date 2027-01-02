/** None of the learner screens speaks of a university to a training provider. */
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { aiApi } from "@/api/ai";
import { applicationsApi } from "@/api/applications";
import { catalogApi } from "@/api/catalog";
import { institutionalApi } from "@/api/institutional";
import { learningApi } from "@/api/learning";
import { liveApi } from "@/api/live";
import { researchApi } from "@/api/research";
import { socialApi } from "@/api/social";
import { studentApi } from "@/api/student";
import { trainingApi } from "@/api/training";
import { useSession } from "@/auth/session";
import Courses from "../../app/student/(tabs)/courses";
import Dashboard from "../../app/student/(tabs)/dashboard";
import Profile from "../../app/student/(tabs)/profile";
import Assignments from "../../app/student/assignments";
import Catalog from "../../app/student/catalog";
import CourseDetail from "../../app/student/courses/[offeringId]";
import Materials from "../../app/student/materials";
import Matrix from "../../app/student/matrix";
import Payment from "../../app/student/payment";
import Results from "../../app/student/results";
import Schedule from "../../app/student/schedule";
import { MOCK_ROUTER_PARAMS } from "./setup";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => "i1",
}));

const UNIVERSITY = /طالب|طلاب|طلبة|مقرّر|مقرر|أستاذ|أساتذ|الجامعة|الجامعي|الكليات|كليّات|ساعة معتمدة|ساعات معتمدة|ساعتان معتمدتان|(^|\s)د\. |علوم الحاسوب|كلية التقنية|فصل ربيع/;

const course = {
  id: "c1", code: "NET1", name: "أساسيات الشبكات", credits: 3,
  department: { id: "d1", name: "علوم الحاسوب" }, faculty: { id: "f1", name: "كلية التقنية" },
};
const teacher = { id: "t1", firstName: "سالم", lastName: "علي" };
const offering = { id: "o1", term: "ربيع 2027", room: "3", course, teacher, schedule: [], materials: [], assignments: [], lectures: [] };

function strings(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => strings(n, out));
  else if (node && typeof node === "object") {
    const { props = {}, children } = node as { props?: Record<string, unknown>; children?: unknown };
    for (const k of ["accessibilityLabel", "placeholder"]) if (typeof props[k] === "string") out.push(props[k] as string);
    strings(children, out);
  }
  return out;
}

beforeEach(() => {
  useSession.setState({ user: { id: "u", role: "STUDENT", firstName: "منى", lastName: "سالم", currentInstitution: { id: "i1", name: "مركز الأفق", slug: "ufuq" }, memberships: [] } as never });
  MOCK_ROUTER_PARAMS.offeringId = "o1";
  for (const api of [aiApi, applicationsApi, catalogApi, learningApi, liveApi, researchApi, socialApi, studentApi, trainingApi]) {
    for (const key of Object.keys(api)) jest.spyOn(api as unknown as Record<string, () => Promise<unknown>>, key).mockResolvedValue([]);
  }
  jest.spyOn(learningApi, "enrollments").mockResolvedValue([{ id: "e1", progressPct: 40, offering }] as never);
  jest.spyOn(learningApi, "offeringFull").mockResolvedValue(offering as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  delete MOCK_ROUTER_PARAMS.offeringId;
  useSession.setState({ user: null });
});

it.each(Object.entries({ Dashboard, Courses, Profile, CourseDetail, Assignments, Catalog, Materials, Matrix, Payment, Results, Schedule }))(
  "%s uses provider wording",
  async (_name, Screen) => {
    const profile = jest.spyOn(institutionalApi, "getMyInstitutionProfile")
      .mockResolvedValue({ institution: { kind: { code: "PRIVATE_TRAINING_PROVIDER" } } } as never);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider><Screen /></SafeAreaProvider></QueryClientProvider>);
    try {
      await waitFor(() => expect(profile).toHaveBeenCalled());
      await waitFor(() => expect(client.isFetching()).toBe(0));
      await waitFor(() => expect(strings(ui.toJSON()).filter((s) => UNIVERSITY.test(s))).toEqual([]));
    } finally {
      await ui.unmount();
      client.clear();
    }
  },
);

it("Courses filter sheet uses provider wording", async () => {
  jest.spyOn(institutionalApi, "getMyInstitutionProfile")
    .mockResolvedValue({ institution: { kind: { code: "PRIVATE_TRAINING_PROVIDER" } } } as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider><Courses /></SafeAreaProvider></QueryClientProvider>);
  try {
    await fireEvent.press(await waitFor(() => ui.getByLabelText("تصفية الدورات")));
    await waitFor(() => expect(strings(ui.toJSON())).toContain("لم تبدأ"));
    expect(strings(ui.toJSON()).filter((s) => UNIVERSITY.test(s))).toEqual([]);
  } finally {
    await ui.unmount();
    client.clear();
  }
});
