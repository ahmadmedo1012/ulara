import { render, screen } from "@testing-library/react-native";
import InstitutionResearch from "../../app/institution/research";
import { useMyCapabilities, useMyInstitutionProfile, useResearchProjectsPaged } from "@/features/institutional/queries";

jest.mock("@/features/institutional/queries", () => ({
  useMyCapabilities: jest.fn(), useMyInstitutionProfile: jest.fn(), useResearchProjectsPaged: jest.fn(),
}));

const open = (kind: string) => {
  jest.mocked(useMyInstitutionProfile).mockReturnValue({ data: { kind: { code: kind } } } as unknown as ReturnType<typeof useMyInstitutionProfile>);
  jest.mocked(useMyCapabilities).mockReturnValue({ data: { mayRead: () => false } } as unknown as ReturnType<typeof useMyCapabilities>);
  jest.mocked(useResearchProjectsPaged).mockReturnValue({ items: [] } as unknown as ReturnType<typeof useResearchProjectsPaged>);
  return render(<InstitutionResearch />);
};

describe("closed research register", () => {
  it("titles the institution-kind reason as such, even for a member without permission", async () => {
    await open("VOCATIONAL_TRAINING_CENTER");
    expect(screen.getByText("القسم غير مفعّل لنوع مؤسستك")).toBeTruthy();
    expect(screen.queryByText("لا تملك صلاحية الاطلاع")).toBeNull();
  });

  it("says permission where the kind has research", async () => {
    await open("UNIVERSITY");
    expect(screen.getByText("لا تملك صلاحية الاطلاع")).toBeTruthy();
  });
});
