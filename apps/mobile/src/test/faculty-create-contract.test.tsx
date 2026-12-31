/** The faculty form's body against docs/api/openapi.json: the route is strict. */
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { adminApi } from "@/api/admin";
import { useSession } from "@/auth/session";
import { toast } from "@/components/ui/toast";
import AdminFaculties from "../../app/admin/(tabs)/faculties";

jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => null }));

const openapi = JSON.parse(readFileSync(join(__dirname, "../../../../docs/api/openapi.json"), "utf8"));

afterEach(() => {
  toast.hideAll();
  jest.restoreAllMocks();
});

it("an admin with an institution sends only fields the route accepts", async () => {
  useSession.setState({ user: { id: "u", currentInstitution: { id: "inst-1", name: "م", slug: "m" } } as never });
  jest.spyOn(adminApi, "faculties").mockResolvedValue([] as never);
  const save = jest.spyOn(adminApi, "createFaculty").mockResolvedValue({} as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><AdminFaculties /></SafeAreaProvider></QueryClientProvider>,
  );
  try {
    await fireEvent.press((await ui.findAllByRole("button", { name: "كلية جديدة" }))[0]!);
    await fireEvent.changeText(ui.getByLabelText("اسم الكلّيّة"), "العلوم");
    await fireEvent.changeText(ui.getByLabelText("المدينة"), "طرابلس");
    await fireEvent.press(ui.getByRole("button", { name: "إضافة الكلّيّة" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));

    const ref: string = openapi.paths["/api/v1/admin/faculties"].post.requestBody.content["application/json"].schema.$ref;
    const schema = openapi.components.schemas[ref.split("/").pop()!];
    const body = JSON.parse(JSON.stringify(save.mock.calls[0]![0])); // as sent: undefined keys dropped
    expect(schema.additionalProperties).toBe(false);
    expect(Object.keys(body).filter((k) => !(k in schema.properties))).toEqual([]);
    expect(schema.required.filter((k: string) => !(k in body))).toEqual([]);
  } finally {
    await ui.unmount();
    client.clear();
  }
});
