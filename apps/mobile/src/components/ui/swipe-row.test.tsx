/**
 * r424-b — SwipeRow contract. The gesture itself needs a device (RNGH's
 * native runtime never boots under jest — see src/test/setup.ts), so this
 * suite pins the three pure decisions the worklet makes every frame
 * (rubber-band clamp, detent threshold, velocity-snap projection) plus
 * the render contract: an enabled row carries the action panel, a
 * disabled row is bare children.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render } from "@testing-library/react-native";
import { Text, View } from "react-native";
import { SwipeRow, clampSwipe, detentAt, shouldOpen, SWIPE_ACTION_WIDTH } from "./swipe-row";

const W = SWIPE_ACTION_WIDTH;

describe("clampSwipe (rubber band)", () => {
  it("is identity inside the travel range", () => {
    expect(clampSwipe(0, W)).toBe(0);
    expect(clampSwipe(-48, W)).toBe(-48);
    expect(clampSwipe(-W, W)).toBe(-W);
  });
  it("resists past open at 0.35× instead of hard-stopping", () => {
    const past = clampSwipe(-W - 40, W);
    expect(past).toBeCloseTo(-W - 14);
    expect(past).toBeGreaterThan(-W - 40);
  });
  it("resists back-drag past closed too", () => {
    expect(clampSwipe(30, W)).toBeCloseTo(10.5);
  });
});

describe("detentAt (haptic notch)", () => {
  it("clicks at 55% of the reveal width", () => {
    expect(detentAt(-W * 0.55, W)).toBe(true);
    expect(detentAt(-W * 0.5, W)).toBe(false);
    expect(detentAt(0, W)).toBe(false);
  });
});

describe("shouldOpen (velocity snap)", () => {
  it("opens on a slow drag past half the width", () => {
    expect(shouldOpen(-60, 0, W)).toBe(true);
    expect(shouldOpen(-30, 0, W)).toBe(false);
  });
  it("a fast flick from a short pull still opens", () => {
    expect(shouldOpen(-20, -900, W)).toBe(true);
  });
  it("a fast flick back closes an open row", () => {
    expect(shouldOpen(-90, 900, W)).toBe(false);
  });
});

function tree(node: Parameters<typeof render>[0]) {
  return render(node);
}

describe("SwipeRow panel anchor (r424-r2 B5)", () => {
  it("anchors at the logical start edge so Yoga, not the JS RTL flag, seats the panel", async () => {
    const { getByTestId } = await tree(
      <SwipeRow actionLabel="وضع كمقروء" onAction={() => undefined}>
        <View>
          <Text>صف</Text>
        </View>
      </SwipeRow>,
    );
    const panelStyle = JSON.stringify(getByTestId("swipe-panel", { includeHiddenElements: true }).props.style);
    expect(panelStyle).toContain('"start":0');
    expect(panelStyle).not.toContain('"left":0');
    expect(panelStyle).not.toContain('"right":0');
  });
});

describe("SwipeRow render contract", () => {
  it("enabled: children + action panel; tapping the panel fires the action", async () => {
    const onAction = jest.fn();
    const { getByTestId, getByText } = await tree(
      <SwipeRow actionLabel="وضع كمقروء" onAction={onAction}>
        <View testID="row-child" />
      </SwipeRow>,
    );
    expect(getByTestId("row-child")).toBeTruthy();
    // by text, not label: the panel starts accessibility-hidden (settled
    // closed), so label queries correctly cannot see it yet.
    fireEvent.press(getByText("وضع كمقروء", { includeHiddenElements: true }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("disabled: bare children, no panel at all", async () => {
    const { getByTestId, queryByLabelText, queryByText } = await tree(
      <SwipeRow enabled={false} actionLabel="وضع كمقروء" onAction={() => undefined}>
        <View testID="row-child">
          <Text>صف</Text>
        </View>
      </SwipeRow>,
    );
    expect(getByTestId("row-child")).toBeTruthy();
    expect(queryByLabelText("وضع كمقروء")).toBeNull();
    expect(queryByText("وضع كمقروء")).toBeNull();
  });
});
