/** None of the teacher screens speaks of students, professors or courses to a training provider. */
import { render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { institutionalApi } from "@/api/institutional";
import { teacherApi } from "@/api/teacher";
import Dashboard from "../../app/teacher/(tabs)/dashboard";
import Intelligence from "../../app/teacher/(tabs)/intelligence";
import Profile from "../../app/teacher/(tabs)/profile";
import Schedule from "../../app/teacher/(tabs)/schedule";
import Assignments from "../../app/teacher/assignments";
import Attendance from "../../app/teacher/attendance";
import Curriculum from "../../app/teacher/curriculum";
import Exams from "../../app/teacher/exams";
import Grades from "../../app/teacher/grades";
import Labs from "../../app/teacher/labs";
import Live from "../../app/teacher/live";
import Materials from "../../app/teacher/materials";
import Research from "../../app/teacher/research-review";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => "i1",
}));
afterEach(() => jest.restoreAllMocks());

const UNIVERSITY = /طالب|طلاب|طلبة|مقرّر|مقرر|أستاذ|الجامعة/;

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

it.each(Object.entries({ Dashboard, Intelligence, Profile, Schedule, Assignments, Attendance, Curriculum, Exams, Grades, Labs, Live, Materials, Research }))(
  "%s uses provider wording",
  async (_name, Screen) => {
    const profile = jest.spyOn(institutionalApi, "getMyInstitutionProfile")
      .mockResolvedValue({ institution: { kind: { code: "PRIVATE_TRAINING_PROVIDER" } } } as never);
    for (const key of Object.keys(teacherApi) as (keyof typeof teacherApi)[]) {
      jest.spyOn(teacherApi, key).mockResolvedValue([] as never);
    }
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
