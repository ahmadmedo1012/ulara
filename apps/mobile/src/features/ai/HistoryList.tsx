/**
 * The history sheet's body: title search and older pages, 50 at a time. The
 * server walks only the newest 500, so no copy here says "all conversations".
 */
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";
import Check from "lucide-react-native/icons/check";
import Trash2 from "lucide-react-native/icons/trash";
import { aiApi, type ConversationSummary } from "@/api/ai";
import { usePalette, useSemanticTheme } from "@/design/theme";
import { sp } from "@/design/tokens";
import { T, wrapLineLimit } from "@/components/ui/text";
import { IconButton } from "@/components/ui/pressables";
import { DataList } from "@/components/ui/data";
import { SheetTextInput } from "@/components/ui/sheet";
import { humanizeError } from "@/lib/errors";

const SEARCH_DELAY_MS = 300;

export function HistoryList({
  enabled,
  userId,
  scope,
  activeId,
  onOpen,
  onDelete,
}: {
  enabled: boolean;
  userId: string | null;
  scope: string | null;
  activeId: string | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const history = useInfiniteQuery({
    queryKey: ["ai", "conversations", userId, scope, query],
    queryFn: async ({ pageParam }) => {
      const page = await aiApi.conversations(query, pageParam);
      return Array.isArray(page)
        ? { rows: page, next: null }
        : { rows: page.data, next: page.meta?.nextCursor ?? null };
    },
    initialPageParam: "",
    getNextPageParam: (last) => last.next ?? undefined,
    enabled,
    staleTime: 30_000,
  });

  // Pages can overlap after a delete or a new conversation.
  const rows = useMemo(() => {
    const byId = new Map<string, ConversationSummary>();
    for (const page of history.data?.pages ?? []) for (const row of page.rows) byId.set(row.id, row);
    return [...byId.values()];
  }, [history.data]);

  const loadOlder = () => {
    // cancelRefetch would drop the refresh that follows a delete, leaving the row on screen.
    if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage({ cancelRefetch: false });
  };

  return (
    <View style={{ height: 360, gap: sp[8] }}>
      <View style={{ paddingHorizontal: sp[16], gap: sp[4] }}>
        <SheetTextInput
          accessibilityLabel="ابحث في المحادثات"
          placeholder="ابحث بعنوان المحادثة"
          value={text}
          onChangeText={setText}
          maxLength={120}
          returnKeyType="search"
        />
        {query ? (
          <T variant="xs" color="muted">
            يشمل البحث عناوين أحدث 500 محادثة.
          </T>
        ) : null}
      </View>
      <DataList
        style={{ flex: 1 }}
        data={rows}
        // Without this the first tap under the open search keyboard only closes it.
        scrollProps={{ keyboardShouldPersistTaps: "handled" }}
        extraData={activeId}
        keyExtractor={(c) => c.id}
        isLoading={history.isLoading}
        isError={history.isError}
        errorMessage={humanizeError(history.error)}
        onRetry={() => void history.refetch()}
        emptyTitle={query ? "لا توجد نتائج" : "لا توجد محادثات سابقة"}
        emptyMessage={query ? "جرّب كلمة أخرى من عنوان المحادثة." : "ابدأ أول سؤال — ستظهر محادثاتك هنا."}
        refetch={() => void history.refetch()}
        isRefetching={history.isRefetching && !history.isFetchingNextPage}
        onEndReached={loadOlder}
        hasNextPage={history.hasNextPage}
        isFetchingNextPage={history.isFetchingNextPage}
        loadMoreError={history.isFetchNextPageError ? humanizeError(history.error) : undefined}
        onRetryLoadMore={() => void history.fetchNextPage()}
        renderItem={({ item }) => (
          <HistoryRow
            title={item.title?.trim() || "محادثة"}
            active={item.id === activeId}
            onPress={() => onOpen(item.id)}
            onDelete={() => onDelete(item.id)}
          />
        )}
      />
    </View>
  );
}

function HistoryRow({
  title,
  active,
  onPress,
  onDelete,
}: {
  title: string;
  active: boolean;
  onPress: () => void;
  onDelete: () => void;
}) {
  const { colors } = useSemanticTheme();
  const p = usePalette();
  /* r383 — a session title is identity: at OS text ≥ 150 % it wraps to
   * two lines instead of ellipsizing; the row grows, glyphs never shrink. */
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 56,
        justifyContent: "center",
        backgroundColor: pressed ? colors.sunken : "transparent",
        paddingHorizontal: sp[8],
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8], paddingVertical: sp[6] }}>
        {active ? <Check size={16} color={p.text} /> : null}
        <View style={{ flex: 1 }}>
          <T variant="body" weight={active ? "bold" : "medium"} numberOfLines={wrapLineLimit(fontScale, 1)}>
            {title}
          </T>
        </View>
        <IconButton accessibilityLabel={`حذف ${title}`} onPress={onDelete}>
          <Trash2 size={16} color={p.textFaint} />
        </IconButton>
      </View>
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: p.border }} />
    </Pressable>
  );
}

