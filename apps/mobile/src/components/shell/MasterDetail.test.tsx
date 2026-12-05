import { render } from "@testing-library/react-native";
import { Text } from "react-native";
import { MASTER_PANE_WIDTH, MasterDetail, masterDetailMode } from "./MasterDetail";

const mockWidth = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(() => ({ fontScale: 1, width: mockWidth.width, height: 900, scale: 2 })),
}));

describe("masterDetailMode", () => {
  it("splits only on the expanded class", () => {
    expect(masterDetailMode("compact")).toBe("single");
    expect(masterDetailMode("medium")).toBe("single");
    expect(masterDetailMode("expanded")).toBe("split");
  });
});

describe("MasterDetail", () => {
  afterEach(() => { mockWidth.width = 390; });

  it("phone: renders the master only (the caller keeps its sheet/push flow)", async () => {
    const { queryByTestId, getByText, queryByText } = await render(
      <MasterDetail master={<Text>list</Text>} detail={<Text>thread</Text>} emptyTitle="اختر" />,
    );
    expect(getByText("list")).toBeTruthy();
    expect(queryByTestId("master-detail")).toBeNull();
    expect(queryByText("thread")).toBeNull();
  });

  it("Pixel Tablet width (1280 dp): list pane fixed at the measure, detail beside it", async () => {
    mockWidth.width = 1280;
    const { getByTestId, getByText } = await render(
      <MasterDetail master={<Text>list</Text>} detail={<Text>thread</Text>} emptyTitle="اختر" />,
    );
    expect(getByTestId("master-pane").props.style.width).toBe(MASTER_PANE_WIDTH);
    expect(getByText("list")).toBeTruthy();
    expect(getByText("thread")).toBeTruthy();
  });

  it("tablet with nothing selected: the detail pane shows the empty prompt", async () => {
    mockWidth.width = 1280;
    const { getByText } = await render(
      <MasterDetail master={<Text>list</Text>} detail={null} emptyTitle="اختر محادثة" emptyMessage="تظهر هنا" />,
    );
    expect(getByText("اختر محادثة")).toBeTruthy();
    expect(getByText("تظهر هنا")).toBeTruthy();
  });

  it("medium (700 dp) keeps the phone flow", async () => {
    mockWidth.width = 700;
    const { queryByTestId } = await render(<MasterDetail master={<Text>list</Text>} detail={null} emptyTitle="x" />);
    expect(queryByTestId("master-detail")).toBeNull();
  });
});
