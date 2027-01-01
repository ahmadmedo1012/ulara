/** A plate takes an explicit width, and still fills its parent without one. */
import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { EmptyNotifications } from "@/components/art";

it.each([
  [120, { width: 120, maxWidth: "100%" }],
  [undefined, undefined],
])("width %s", async (width, expected) => {
  const ui = await render(<EmptyNotifications width={width} />);
  const root = ui.toJSON() as unknown as { props: { style?: object } };
  expect(StyleSheet.flatten(root.props.style)).toEqual(expected);
  await ui.unmount();
});
