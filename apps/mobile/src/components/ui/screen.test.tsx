/**
 * r383 — SectionBar big-text stacking (RNTL).
 *
 * The defect (r382 review, pre-existing): at OS text scale 200% the one-row
 * [NN] + title + action squeezes the title into a word-per-line column.
 * The fix: at fontScale ≥ 1.5 the bar stacks — index (+action) on a first
 * line, the title full-width below. The seat grows; the glyphs never
 * shrink («الحل ليس التصغير أبدًا»). Below 1.5 the row layout is
 * byte-identical to before.
 *
 * HONESTY: jest + mocks, no device — this pins the style contract, not
 * rendered pixels.
 */
import { describe, expect, it, afterEach } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import { SectionBar } from "./screen";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(() => ({ fontScale: 1, width: 390, height: 844, scale: 3 })),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const mockUWD = require("react-native/Libraries/Utilities/useWindowDimensions").default as jest.Mock;
const setFontScale = (fontScale: number) =>
  mockUWD.mockReturnValue({ fontScale, width: 390, height: 844, scale: 3 });

afterEach(() => {
  setFontScale(1);
});

describe("SectionBar — r383 big-text stacking", () => {
  it("keeps the one-row layout at fontScale 1: the title flexes between index and action", async () => {
    setFontScale(1);
    const { getByText } = await render(
      <SectionBar index={1} title="أرقامك هذا الفصل" action={<Text>3 عناصر</Text>} />,
    );
    expect(StyleSheet.flatten(getByText("أرقامك هذا الفصل").props.style)).toMatchObject({ flex: 1 });
    expect(getByText("[01]")).toBeTruthy();
    expect(getByText("3 عناصر")).toBeTruthy();
  });

  it("stacks at fontScale 2: the title drops the flex squeeze and takes the full width", async () => {
    setFontScale(2);
    const { getByText } = await render(
      <SectionBar index={2} title="حصص اليوم وغدًا" action={<Text>3 حصص</Text>} />,
    );
    expect(StyleSheet.flatten(getByText("حصص اليوم وغدًا").props.style)?.flex).toBeUndefined();
    // the index rides the first line; the action is pushed to the far end
    expect(getByText("[02]")).toBeTruthy();
    const action = getByText("3 حصص");
    expect(StyleSheet.flatten(action.parent?.props.style)).toMatchObject({ marginStart: "auto" });
  });

  it("stacks at exactly 1.5 and stays a row at 1.49", async () => {
    setFontScale(1.5);
    const stacked = await render(<SectionBar index={3} title="الاختبارات القادمة" />);
    expect(
      StyleSheet.flatten(stacked.getByText("الاختبارات القادمة").props.style)?.flex,
    ).toBeUndefined();
    await stacked.unmount();

    setFontScale(1.49);
    const row = await render(<SectionBar index={3} title="الاختبارات القادمة" />);
    expect(StyleSheet.flatten(row.getByText("الاختبارات القادمة").props.style)).toMatchObject({
      flex: 1,
    });
    await row.unmount();
  });
});
