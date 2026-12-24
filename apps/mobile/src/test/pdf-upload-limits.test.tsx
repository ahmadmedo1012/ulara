import { fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { learningApi } from "@/api/learning";
import { studentApi } from "@/api/student";
import { teacherApi } from "@/api/teacher";
import { useSession } from "@/auth/session";
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
import ResearchScreen from "../../app/student/research";
import MaterialsScreen from "../../app/teacher/materials";

let mockApiBase: string;
jest.mock("@/api/client", () => Object.defineProperty(
  { ...jest.requireActual("@/api/client") },
  "API_BASE",
  { enumerable: true, get: () => mockApiBase },
));

const originalUser = useSession.getState().user;
const surfaces = [
  { screen: ResearchScreen, role: "STUDENT", openLabel: "رفع بحث جديد", optionalText: "بدون ملف يُسجَّل البحث بعنوانه وملخصه فقط." },
  { screen: MaterialsScreen, role: "TEACHER", openLabel: "إضافة مادة", optionalText: null },
] as const;
const hosts = [
  { apiBase: "https://ulara.vercel.app/api/v1", size: 4 },
  { apiBase: "http://local.example.test/api/v1", size: 20 },
];

afterEach(() => { jest.restoreAllMocks(); useSession.setState({ user: originalUser }); });

it.each(surfaces.flatMap((surface) => hosts.map((host) => ({ ...surface, ...host }))))(
  "$role PDF picker shows $size MiB at $apiBase before selecting a file", async ({ screen: Screen, role, openLabel, optionalText, apiBase, size }) => {
    mockApiBase = apiBase;
    useSession.setState({ user: { id: "fixture-user", role } as NonNullable<typeof originalUser> });
    jest.spyOn(studentApi, "myResearch").mockResolvedValue([]);
    jest.spyOn(learningApi, "enrollments").mockResolvedValue([]);
    jest.spyOn(teacherApi, "materials").mockResolvedValue([]);
    jest.spyOn(teacherApi, "offerings").mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><Screen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>);
    try {
      const open = (await view.findAllByRole("button", { name: openLabel }))[0];
      await fireEvent.press(open);
      expect(await view.findByRole("button", { name: "اختيار ملف PDF" })).toBeTruthy();
      const hint = await view.findByText(new RegExp(`ملفات PDF فقط، بحد أقصى ${size} ميغابايت`));
      if (optionalText) expect(String(hint.props.children)).toContain(optionalText);
    } finally { await view.unmount(); client.clear(); }
  },
);
