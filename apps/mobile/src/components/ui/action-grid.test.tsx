/** Row actions sit on an even grid; an odd last one takes the whole row. */
import { render } from "@testing-library/react-native";
import { Text } from "react-native";
import { ActionGrid } from "./screen";

it("gives every action the same flexible half-row cell and skips absent ones", async () => {
  const ui = await render(
    <ActionGrid>
      <Text>أ</Text>
      {null}
      <Text>ب</Text>
      <Text>ج</Text>
    </ActionGrid>,
  );
  const tree = ui.toJSON() as unknown as { children: { props: { style: object } }[] };
  expect(tree.children).toHaveLength(3);
  for (const cell of tree.children) expect(cell.props.style).toEqual({ flexBasis: "40%", flexGrow: 1 });
  await ui.unmount();
});
