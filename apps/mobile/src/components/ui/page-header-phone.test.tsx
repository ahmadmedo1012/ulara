/** Under 600 the page header shows the title only; the sentence stays for screen readers. */
import { render } from "@testing-library/react-native";
import { PageHeader } from "./screen";

// eslint-disable-next-line @typescript-eslint/no-require-imports -- no public types for the internal module
const dimensions = require("react-native/Libraries/Utilities/useWindowDimensions") as { default: () => unknown };

afterEach(() => jest.restoreAllMocks());

it.each([
  [390, false],
  [800, true],
])("at width %i shows the sentence: %s", async (width, shown) => {
  jest.spyOn(dimensions, "default").mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });
  const ui = await render(<PageHeader title="حسابي" kicker="هويّتك الأكاديمية" />);
  expect(ui.queryByText("هويّتك الأكاديمية") !== null).toBe(shown);
  expect(ui.getByText("حسابي").props.accessibilityHint).toBe(shown ? undefined : "هويّتك الأكاديمية");
  await ui.unmount();
});
