/**
 * r396 — the Button touch box, pinned.
 *
 * Why this suite exists: the pill shipped with a FIXED `height` (48/36) while
 * its label scales with the OS font size. At Dynamic Type 2.0 the 14px label
 * became 28px inside a 48px box and was clipped — the one place in the DS
 * that broke the module's own «containers: minHeight, never fixed height»
 * rule, on the app's most-used control (every screen has a primary action).
 *
 * The cure keeps the resting pill byte-identical at scale 1.0 (content is
 * smaller than the floor, so minHeight resolves to the same 48) and lets it
 * grow with the text. These cases lock both halves in place: a box that can
 * grow, and a box that never drops below the 48 dp touch floor — including
 * the `small` variant, whose 36px resting size must not become a 36px target.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { haptics } from "@/haptics";
import { Button, IconButton } from "./pressables";

type Json = { props?: Record<string, unknown>; children?: unknown[] } | string | number | null;

interface Box {
  height?: number;
  minHeight?: number;
  width?: number;
  minWidth?: number;
}

/** Every host node's flattened box declarations in the rendered tree. */
function boxes(node: Json, out: Box[] = []): Box[] {
  if (!node || typeof node !== "object") return out;
  const style = node.props?.style;
  const flat = StyleSheet.flatten(style as never) as Record<string, unknown> | undefined;
  if (flat) {
    const box: Box = {
      height: typeof flat.height === "number" ? flat.height : undefined,
      minHeight: typeof flat.minHeight === "number" ? flat.minHeight : undefined,
      width: typeof flat.width === "number" ? flat.width : undefined,
      minWidth: typeof flat.minWidth === "number" ? flat.minWidth : undefined,
    };
    if (Object.values(box).some((v) => v !== undefined)) out.push(box);
  }
  for (const child of node.children ?? []) boxes(child as Json, out);
  return out;
}

describe("Button — the touch box survives Dynamic Type", () => {
  it("declares a minimum height and never a fixed one", async () => {
    const tree = await render(<Button label="متابعة" onPress={() => undefined} />);
    const all = boxes(tree.toJSON() as Json);
    // The pill's own chrome must be a floor, not a fixed box.
    expect(all.some((b) => (b.minHeight ?? 0) >= 48)).toBe(true);
    // No node in a plain button may pin a 48/36 fixed height any more.
    expect(all.filter((b) => b.height === 48 || b.height === 36)).toEqual([]);
  });

  it("the small variant keeps the 48 dp floor despite its 36px resting look", async () => {
    const tree = await render(<Button label="تصفية" small onPress={() => undefined} />);
    const all = boxes(tree.toJSON() as Json);
    expect(all.some((b) => (b.minHeight ?? 0) >= 48)).toBe(true);
    expect(all.filter((b) => (b.minHeight ?? 0) > 0 && (b.minHeight ?? 0) < 48)).toEqual([]);
  });

  it("IconButton is a 48×48 minimum square", async () => {
    const tree = await render(
      <IconButton label="إغلاق" onPress={() => undefined}>
        {null}
      </IconButton>,
    );
    const all = boxes(tree.toJSON() as Json);
    expect(all.some((b) => (b.width ?? 0) >= 48 && (b.height ?? 0) >= 48)).toBe(true);
  });
});

describe("Button haptic grammar", () => {
  it("a danger button commits with a heavy impact, primary with a light one", async () => {
    const spy = jest.spyOn(haptics, "impact").mockImplementation(() => undefined);
    const danger = await render(<Button label="حذف" kind="danger" onPress={() => undefined} />);
    fireEvent.press(danger.getByText("حذف"));
    expect(spy).toHaveBeenLastCalledWith("heavy");
    const primary = await render(<Button label="حفظ" onPress={() => undefined} />);
    fireEvent.press(primary.getByText("حفظ"));
    expect(spy).toHaveBeenLastCalledWith("light");
    spy.mockRestore();
  });
});
