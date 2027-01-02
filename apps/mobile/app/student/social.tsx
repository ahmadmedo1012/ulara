import { useIsTrainingProvider } from "@/features/institutional/queries";
import { GREY_BLURHASH } from "@/lib/imagePlaceholder";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import Heart from "lucide-react-native/icons/heart";
import Plus from "lucide-react-native/icons/plus";
import type { Post } from "@/api/types";
import { socialApi } from "@/api/social";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp, touchFloor } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { StackHeader } from "@/components/shell/AppTopBar";
import { Screen } from "@/components/ui/screen";
import { Card, Sheet } from "@/components/ui/surfaces";
import { Button } from "@/components/ui/pressables";
import { Field } from "@/components/ui/fields";
import { Avatar, DataList } from "@/components/ui/data";
import { toast } from "@/components/ui/toast";
import { fromNow, latn } from "@/lib/format";
import { humanizeError } from "@/lib/errors";
import { ChipRow } from "@/features/student/more";

type PostDraft = { body: string; hashtags?: string[] };
const OFFLINE_PUBLISH = "لا يمكن نشر المنشور دون اتصال بالإنترنت. أعد المحاولة عند عودة الاتصال.";
const OFFLINE_PUBLISH_ERROR = new Error(OFFLINE_PUBLISH);

/** Prefer the feed's like-only count; keep the older mobile shapes as a fallback. */
function likeCount(post: Post): number {
  if (typeof post.likeCount === "number") return post.likeCount;
  const r = post.reactions;
  if (!r) return 0;
  if (!Array.isArray(r)) return Number((r as { like?: number }).like ?? 0);
  return r.filter((x) => (x as { kind?: string }).kind === "like").length;
}

// Adapt the explicit viewer flag only for the student heart, not other feeds.
function studentHeartPosts(posts: Post[]): Post[] {
  return posts.map((post) => typeof post.viewerLiked === "boolean"
    ? { ...post, myReaction: post.viewerLiked ? "like" : null }
    : post);
}

/** Feed card gap — DataList ItemSeparator (cards no longer sit in a gap View). */
function FeedSeparator() {
  return <View style={{ height: sp[10] }} />;
}

/** One feed card — module scope so FlashList rows stay cheap to re-render. */
function PostCard({
  post,
  reacted,
  count,
  disabled,
  onToggle,
}: {
  post: Post;
  reacted: boolean;
  count: number;
  disabled: boolean;
  onToggle: (post: Post) => void;
}) {
  const p = usePalette();
  const tones = useStatusTones();
  return (
    <Card style={{ gap: sp[8] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
        <Avatar
          size={36}
          initials={post.author.avatarInitials ?? `${post.author.firstName?.[0] ?? "؟"}${post.author.lastName?.[0] ?? ""}`}
          color={post.author.avatarColor ?? null}
        />
        <View style={{ flex: 1 }}>
          <T variant="body" weight="bold">
            {`${post.author.firstName} ${post.author.lastName}`}
          </T>
          <T variant="xs" color="muted">
            {fromNow(post.createdAt)}
          </T>
        </View>
      </View>
      <T variant="body" color="secondary">
        {post.body}
      </T>
      {post.imageUrl ? (
        <Image
          source={{ uri: post.imageUrl }}
          contentFit="cover"
          placeholder={GREY_BLURHASH}
          transition={150}
          recyclingKey={post.id}
          accessibilityLabel={`صورة مرفقة بمنشور ${post.author.firstName}`}
          style={{ height: 180, borderWidth: StyleSheet.hairlineWidth, borderColor: p.border }}
        />
      ) : null}
      {post.hashtags && post.hashtags.length > 0 ? (
        <ChipRow>
          {post.hashtags.map((t) => (
            <T key={t} variant="xs" color="secondary">
              {`#${t}`}
            </T>
          ))}
        </ChipRow>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={reacted ? "إزالة الإعجاب" : "أعجبني بهذا المنشور"}
          accessibilityState={{ selected: reacted }}
          onPress={() => onToggle(post)}
          disabled={disabled}
          style={({ pressed }) => ({
            minHeight: touchFloor,
            minWidth: touchFloor,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: sp[6],
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Heart size={16} color={reacted ? tones.rose.ink : p.textMuted} fill={reacted ? tones.rose.ink : "none"} />
          <T variant="sm" weight="bold" style={{ color: reacted ? tones.rose.deep : p.textMuted }}>
            {latn(count)}
          </T>
        </Pressable>
      </View>
    </Card>
  );
}

/**
 * /student/social — المنشورات (web SocialPage parity): the institution
 * feed with optimistic like toggles (react/unreact against the real
 * routes), an honest compose sheet (body + comma-separated hashtags)
 * and post images via expo-image when the server sends one. The feed
 * rides DataList (FlashList v2) — image cards recycle instead of all
 * mounting at once in a ScrollView.
 */
export default function SocialScreen() {
  const provider = useIsTrainingProvider();
  const scope = useInstitutionScope();
  const qc = useQueryClient();
  const p = usePalette();
  const insets = useSafeAreaInsets();

  const feed = useQuery({
    queryKey: ["posts", scope],
    queryFn: () => socialApi.posts(),
    select: studentHeartPosts,
    placeholderData: (prev) => prev,
  });
  const posts = feed.data ?? [];

  const [composerOpen, setComposerOpen] = useState(false);
  const [publishOffline, setPublishOffline] = useState(false);
  // Only acknowledged toggles persist after the mutation settles. A pending
  // toggle renders optimistically without overwriting that previous state.
  const [acknowledged, setAcknowledged] = useState<Record<string, boolean>>({});
  const reaction = useMutation({
    mutationFn: ({ postId, liked }: { postId: string; liked: boolean }) =>
      liked ? socialApi.react(postId, "like") : socialApi.unreact(postId, "like"),
    onSuccess: (_data, { postId, liked }) => {
      setAcknowledged((prev) => ({ ...prev, [postId]: liked }));
      void qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e, { liked }) => {
      toast.error(humanizeError(e), liked ? "تعذّر تسجيل الإعجاب" : "تعذّر إلغاء الإعجاب");
    },
  });

  const toggleLike = useCallback(
    (post: Post) => {
      if (reaction.isPending) return;
      const current = acknowledged[post.id] ?? (post.myReaction === "like");
      reaction.mutate({ postId: post.id, liked: !current });
    },
    [acknowledged, reaction],
  );

  const pending = reaction.isPending ? reaction.variables : undefined;
  const overrideFor = (postId: string) => pending?.postId === postId ? pending.liked : acknowledged[postId];
  const isReacted = (post: Post) => overrideFor(post.id) ?? (post.myReaction === "like");
  const displayed = (post: Post) => {
    const server = likeCount(post);
    const override = overrideFor(post.id);
    if (override === undefined) return server;
    const serverReacted = post.myReaction === "like";
    if (override && !serverReacted) return server + 1;
    if (!override && serverReacted) return Math.max(0, server - 1);
    return server;
  };

  const create = useMutation({
    // A Publish press cannot become a deferred post on reconnect.
    networkMode: "always",
    retry: false,
    mutationFn: (payload: PostDraft) => {
      if (!onlineManager.isOnline()) throw OFFLINE_PUBLISH_ERROR;
      return socialApi.createPost(payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["posts"] });
      toast.success("تم نشر منشورك.", "تمّ النشر");
      setComposerOpen(false);
    },
    onError: (e) => {
      if (e === OFFLINE_PUBLISH_ERROR) setPublishOffline(true);
      else toast.error(humanizeError(e), "تعذّر نشر المنشور");
    },
  });
  const publishNow = (payload: PostDraft) => {
    if (create.isPending) return;
    if (!onlineManager.isOnline()) {
      setPublishOffline(true);
      return;
    }
    setPublishOffline(false);
    create.mutate(payload);
  };

  const likeBusy = reaction.isPending;

  return (
    <Screen scroll={false} padded={false}>
      <StackHeader title="المنشورات" kicker="الشبكة الاجتماعية" />
      <DataList
        data={posts}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            reacted={isReacted(item)}
            count={displayed(item)}
            disabled={likeBusy}
            onToggle={toggleLike}
          />
        )}
        keyExtractor={(post) => post.id}
        extraData={{ acknowledged, pending, likeBusy }}
        isLoading={feed.isLoading}
        isError={feed.isError}
        errorMessage={feed.isError ? humanizeError(feed.error) : null}
        onRetry={() => feed.refetch()}
        refetch={feed.refetch}
        isRefetching={feed.isRefetching}
        emptyTitle="لا منشورات بعد"
        emptyMessage="كن أول من يشارك تجربته أو سؤاله."
        ListHeaderComponent={
          <View style={{ paddingHorizontal: sp[16], paddingVertical: sp[8] }}>
            <T variant="sm" color="muted">
              {provider ? "تواصل مع زملائك ومدرّبيك حول الدورات والمشاريع." : "تواصل مع زملائك وأساتذتك حول المقرّرات والمشاريع."}
            </T>
          </View>
        }
        ItemSeparatorComponent={FeedSeparator}
        contentPadding={{ horizontal: 16, bottom: 96 }}
      />

      <ComposeSheet
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSubmit={publishNow}
        pending={create.isPending}
        publishOffline={publishOffline}
      />

      {/* Compose FAB — overlay on the viewport (never inside the scroller). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="منشور جديد"
        onPress={() => {
          setPublishOffline(false);
          setComposerOpen(true);
        }}
        style={({ pressed }) => [
          {
            position: "absolute",
            // insets.bottom + 24 — Screen's padding doesn't offset absolute
            // children in Yoga, so the bare 24 grazed the gesture bar.
            bottom: insets.bottom + sp[24],
            end: sp[20],
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: pressed ? p.accentHover : p.accent,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <Plus size={24} color={p.accentFg} />
      </Pressable>
    </Screen>
  );
}

function ComposeSheet({
  open,
  onClose,
  onSubmit,
  pending,
  publishOffline,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: PostDraft) => void;
  pending: boolean;
  publishOffline: boolean;
}) {
  const [body, setBody] = useState("");
  const [hashtags, setHashtags] = useState("");
  const canSubmit = body.trim().length > 0 && !pending;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="منشور جديد"
      footer={
        <View style={{ gap: sp[8] }}>
          {!canSubmit && !pending ? <T variant="xs" color="faint">اكتب نص المنشور لتتمكّن من النشر.</T> : null}
          <Button
            label={pending ? "جارٍ النشر…" : "نشر"}
            kind="primary"
            disabled={!canSubmit}
            loading={pending}
            onPress={() => {
              const tags = hashtags
                .split(/[،,]/)
                .map((t) => t.trim().replace(/^#/, ""))
                .filter((t) => t.length > 0);
              onSubmit({ body: body.trim(), hashtags: tags.length > 0 ? tags : undefined });
            }}
          />
        </View>
      }
    >
      <View style={{ gap: sp[12] }}>
        <Field
          label="نص المنشور"
          value={body}
          onChangeText={setBody}
          placeholder="ماذا يدور في ذهنك؟"
          multiline
          maxLength={2000}
        />
        <Field
          label="الوسوم (اختياري)"
          value={hashtags}
          onChangeText={setHashtags}
          placeholder="مثال: برمجة، تصميم"
          hint="أدخل الوسوم مفصولة بفواصل."
        />
        <T variant="xs" color="faint">
          لا تُرفع الصور من التطبيق بعد — يُعرض ما يرسله الخادم من روابط فقط.
        </T>
        {publishOffline ? (
          <View accessibilityRole="alert" accessibilityLiveRegion="polite">
            <T variant="sm" weight="bold">{OFFLINE_PUBLISH}</T>
          </View>
        ) : null}
      </View>
    </Sheet>
  );
}
