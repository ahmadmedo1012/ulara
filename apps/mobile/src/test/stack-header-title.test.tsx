/**
 * A pushed screen's record name is often printed only in its header. One line
 * cut "اختبار موحد — أساسيات هندسة البرمجيات" to "…أساسيات هند" on a phone.
 */
import { render, screen } from "@testing-library/react-native";
import { StackHeader } from "@/components/shell/AppTopBar";

const TITLE = "اختبار موحد — أساسيات هندسة البرمجيات (كلية علوم الحاسوب)";

it("lets a long stack title wrap to a second line", async () => {
  await render(<StackHeader title={TITLE} kicker="نصفي" />);
  expect(screen.getByText(TITLE).props.numberOfLines).toBe(2);
});
