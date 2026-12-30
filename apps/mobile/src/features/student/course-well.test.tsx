/** The course icon well never falls back to an emoji, which draws as an empty box without an emoji font. */
import { render } from "@testing-library/react-native";
import { CourseWell } from "./components";

it("draws the book glyph when the course has no emoji", async () => {
  const ui = await render(<CourseWell emoji="  " />);
  expect(ui.queryByText(/\S/)).toBeNull();
  expect(JSON.stringify(ui.toJSON())).toContain("RNSVGPath");
  await ui.unmount();
});

it("keeps the course's own emoji", async () => {
  const ui = await render(<CourseWell emoji="🧪" />);
  expect(ui.getByText("🧪")).toBeTruthy();
  await ui.unmount();
});
