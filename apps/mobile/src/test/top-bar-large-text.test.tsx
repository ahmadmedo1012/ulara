/** At font 2.0 the «أُلارا» wordmark was cut at the bottom (run 51912536680). */
import { render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LargeTitleScreen } from "@/components/shell/LargeTitleScreen";
import { scaleLineHeight, typeRungs } from "@/components/ui/text";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));
const dims = require("react-native/Libraries/Utilities/useWindowDimensions").default as jest.Mock;

it.each([1, 2])("the crossfade seat fits one title line at font scale %d", async (fontScale) => {
  dims.mockReturnValue({ width: 393, height: 800, scale: 3, fontScale });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const tree = await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider>
        <LargeTitleScreen title="لوحة الأستاذ" alertsPath="/teacher/alerts">
          <Text>المحتوى</Text>
        </LargeTitleScreen>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  const seat = StyleSheet.flatten(tree.getByTestId("brand-seat", { includeHiddenElements: true }).props.style);
  const line = scaleLineHeight(typeRungs.h4, fontScale).lineHeight!;
  expect(seat.minHeight).toBe(line);
  await tree.unmount();
});
