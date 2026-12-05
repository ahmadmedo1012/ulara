/**
 * Screen (scroll) must keep inline fields above the keyboard: it renders the
 * keyboard-aware scroller with a bottom offset, not a plain ScrollView.
 */
import { render } from "@testing-library/react-native";
import { Text } from "react-native";
import { Screen, SCREEN_KEYBOARD_OFFSET } from "./screen";

const mockKaScroll = jest.fn();
jest.mock("react-native-keyboard-controller", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require("react");
  const RN = require("react-native");
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    KeyboardAvoidingView: ({ children }: { children?: React.ReactNode }) => children ?? null,
    KeyboardAwareScrollView: (props: Record<string, unknown>) => {
      mockKaScroll(props);
      return React.createElement(RN.ScrollView, props);
    },
  };
});


describe("Screen keyboard handling", () => {
  beforeEach(() => mockKaScroll.mockClear());

  it("scroll screens use the keyboard-aware scroller with an offset and tap persistence", async () => {
    await render(<Screen><Text>x</Text></Screen>);
    expect(mockKaScroll).toHaveBeenCalled();
    const props = mockKaScroll.mock.calls[0][0];
    expect(props.bottomOffset).toBe(SCREEN_KEYBOARD_OFFSET);
    expect(props.bottomOffset).toBeGreaterThan(0);
    expect(props.keyboardShouldPersistTaps).toBe("handled");
  });

  it("non-scroll screens add no scroller", async () => {
    await render(<Screen scroll={false}><Text>x</Text></Screen>);
    expect(mockKaScroll).not.toHaveBeenCalled();
  });
});
