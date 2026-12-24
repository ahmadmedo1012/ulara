import { render, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { socialApi } from "@/api/social";
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
import SocialScreen from "../../app/student/social";

const fixture = {
  author: { id: "fixture-author", firstName: "طالب", lastName: "تجريبي" },
  createdAt: "2026-12-24T08:00:00Z",
};
const add = "أعجبني بهذا المنشور";
const remove = "إزالة الإعجاب";

it.each([
  { body: "منشور أعجب به الطالب", viewerLiked: true, likeCount: 2, count: "2", label: remove },
  { body: "منشور محفوظ دون إعجاب", viewerLiked: false, likeCount: 1, count: "1", label: add },
  { body: "منشور دون أي إعجاب", viewerLiked: false, likeCount: 0, count: "0", label: add },
])("reads like-specific fields rather than aggregate reactions: $body", async ({ body, viewerLiked, likeCount, count, label }) => {
  const post = { ...fixture, id: "fixture-post", body, viewerReacted: true, _count: { comments: 0, reactions: 5 }, viewerLiked, likeCount };
  const feed = jest.spyOn(socialApi, "posts").mockResolvedValue([post]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const view = await render(<QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><SocialScreen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>);
  try {
    await view.findByText(body);
    const heart = await view.findByRole("button", { name: label, selected: viewerLiked });
    expect(within(heart).getByText(count)).toBeTruthy();
  } finally { await view.unmount(); client.clear(); feed.mockRestore(); }
});
