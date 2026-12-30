import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, FlatList, Pressable, Share, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Animated from "react-native-reanimated";
import { KeyboardAvoidingView, KeyboardToolbar } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Check from "lucide-react-native/icons/check";
import Copy from "lucide-react-native/icons/copy";
import Clock from "lucide-react-native/icons/clock";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Send from "lucide-react-native/icons/send";
import Share2 from "lucide-react-native/icons/share-2";
import Square from "lucide-react-native/icons/square";
import ThumbsDown from "lucide-react-native/icons/thumbs-down";
import ThumbsUp from "lucide-react-native/icons/thumbs-up";
import Trash2 from "lucide-react-native/icons/trash";
import ArrowDown from "lucide-react-native/icons/arrow-down";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import * as WebBrowser from "expo-web-browser";
import { router } from "expo-router";
import { aiApi } from "@/api/ai";
import { useSession } from "@/auth/session";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { usePalette, useSemanticTheme } from "@/design/theme";
import { AppStatusBar } from "@/design/statusbar";
import { radius, sp, type, touchFloor } from "@/design/tokens";
import { T, wrapLineLimit } from "@/components/ui/text";
import { Badge, Card } from "@/components/ui/surfaces";
import { Button, IconButton } from "@/components/ui/pressables";
import { ActionSheet, AppSheet, ConfirmSheet } from "@/components/ui/sheet";
import { DataList } from "@/components/ui/data";
import { toast } from "@/components/ui/toast";
import { SkeletonList } from "@/components/ui/states";
import { haptics } from "@/haptics";
import { PressableScale, Skeleton, slideInFromEnd, useEntrance, useStaggerEntrance } from "@/motion";
import { humanizeError } from "@/lib/errors";
import type { AiCitation } from "./stream";
import { canStreamAi, isStreamAbortError, streamAiChat } from "./stream";
import { AssistantMarkdown } from "./Markdown";
import { copyTextWithToast } from "./clipboard";
import {
  appendDelta,
  beginTurn,
  canSend as canSendTurn,
  citationChipLabel,
  citationTarget,
  createDeltaBuffer,
  completeTurn,
  dropFailedTurn,
  failTurn,
  isQuotaError,
  nextTurnKey,
  pickSuggestions,
  retryTarget,
  ROLE_KICKER,
  ROLE_WELCOME_BODY,
  ROLE_WELCOME_TITLE,
  LOCAL_PROVIDER_NOTE,
  providerBadgeLabel,
  stopTurn,
  storedCitations,
  streamingKey,
  type AssistantRole,
  type ChatTurn,
  type CitationTarget,
} from "./logic";

/**
 * Assistant — the AI academic assistant (R334 3-f, full chat UX).
 *
 * Streaming: POST /ai/chat?stream=1 over XHR-SSE (./stream) — tokens render
 * the moment they arrive; the `done` frame's reply replaces the client
 * buffer (a transport drop can never truncate the answer on screen); the
 * stop button aborts and keeps partial text without claiming whether a
 * server write had already completed before the connection closed. When XHR
 * streaming is unavailable the JSON grammar (aiApi.chat) takes over with
 * the typing shimmer — same engine, no streaming pretense.
 *
 * Provider honesty: the provider badge stays disclosed (local = the
 * Arabic «مزوّد محلي (قالبيّ)» — owner/ai parity; named providers show
 * verbatim). Every failure routes through
 * humanizeError (src/lib/errors); a failed turn gets «إعادة المحاولة»
 * (haptics.notify("error") on failure).
 *
 * The heavy sheet engine (@gorhom/bottom-sheet + RNGH) mounts on the
 * FIRST sheet open, not at screen mount — the render net (jest) must
 * never import the native graph (see docs/mobile/foundations/sheets.md).
 *
 * `stacked` marks a PUSHED instance (over the persistent tab shell): it
 * owns the home-indicator inset below the composer and shows a back
 * affordance (RTL: the arrow points right = the back edge).
 */
interface AssistantProps {
  role?: AssistantRole;
  stacked?: boolean;
  onBack?: () => void;
}

// The wire scopes history to both the authenticated user and the selected
// institution. A new context must not retain the previous transcript or draft.
export function Assistant(props: AssistantProps = {}) {
  const userId = useSession((s) => s.user?.id ?? null);
  const membershipRole = useSession((s) => s.user?.role ?? null);
  const scope = useInstitutionScope();
  return (
    <ScopedAssistant key={JSON.stringify([userId, membershipRole, scope])} {...props} userId={userId} scope={scope} />
  );
}

// A completed turn can fall back even when the configured provider is external.
function aiNotice(reply: object): string | undefined {
  return "notice" in reply && typeof reply.notice === "string" ? reply.notice : undefined;
}

const MAX_CHAT_LENGTH = 4000;
// Height of keyboard-controller's toolbar, which sits on top of the keyboard.
const TOOLBAR_HEIGHT = 42;
// Keeps lines readable on tablets and in landscape.
const COLUMN = { width: "100%", maxWidth: 720, alignSelf: "center" } as const;
// How far the reader scrolls from the newest turn before the jump button shows.
const AWAY_FROM_LATEST = 200;

function ScopedAssistant({ role = "student", stacked = false, onBack, userId, scope }: AssistantProps & {
  userId: string | null;
  scope: string | null;
}) {
  const p = usePalette();
  const { colors, hairlines } = useSemanticTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const generation = useRef(0);
  const pending = useRef<"history" | "send" | "delete" | null>(null);
  const conversation = useRef<string | null>(null);

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [streamCanStop, setStreamCanStop] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [quotaHit, setQuotaHit] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [messageActions, setMessageActions] = useState<ChatTurn | null>(null);
  /** Flip once, on the first sheet open → the native sheet graph loads then. */
  const [sheetsMounted, setSheetsMounted] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<FlatList<ChatTurn>>(null);
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  const messagesRef = useRef<ChatTurn[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const isStreaming = streamingKey(messages) !== null;
  const retry = useMemo(() => retryTarget(messages), [messages]);

  const mountSheets = useCallback(() => {
    setSheetsMounted(true);
  }, []);

  /* ── provider config (the honest badge) ─────────────────────────────── */

  const config = useQuery({
    queryKey: ["ai", "config"],
    queryFn: () => aiApi.config(),
    staleTime: 5 * 60_000,
  });
  const provider = config.data?.provider ?? null;

  /* ── conversation history (the AppSheet) ────────────────────────────── */

  const history = useQuery({
    queryKey: ["ai", "conversations", userId, scope],
    queryFn: () => aiApi.conversations(),
    enabled: historyOpen && userId !== null && scope !== null,
    staleTime: 30_000,
  });

  const cancelConversationWork = useCallback(() => {
    generation.current += 1;
    pending.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const newConversation = useCallback(() => {
    haptics.selection();
    cancelConversationWork();
    conversation.current = null;
    setHistoryLoading(false);
    setStreamCanStop(false);
    setHistoryOpen(false);
    setConversationId(null);
    setMessages([]);
    setQuotaHit(false);
    setInput("");
    setMessageActions(null);
    setAwayFromLatest(false);
  }, [cancelConversationWork]);

  const openConversation = useCallback(async (id: string) => {
    if (pending.current === "delete") return;
    cancelConversationWork();
    const current = generation.current;
    pending.current = "history";
    setStreamCanStop(false);
    setHistoryOpen(false);
    setHistoryLoading(true);
    // A previously streaming turn was abandoned; do not leave a phantom
    // stop button if reading the selected history subsequently fails.
    setMessages((prev) => {
      const key = streamingKey(prev);
      return key ? stopTurn(prev, key) : prev;
    });
    try {
      const rows = await aiApi.messages(id);
      if (current !== generation.current) return;
      conversation.current = id;
      setConversationId(id);
      setQuotaHit(false);
      setInput("");
      setMessageActions(null);
      setAwayFromLatest(false);
      setMessages(
        (rows ?? [])
          .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
          .map((m, i) => ({
            key: `h-${id}-${m.id ?? i}`,
            role: m.role === "USER" ? "user" : "assistant",
            content: m.content ?? "",
            status: "done",
            messageId: m.id,
            model: m.model ?? undefined,
            citations: storedCitations(m.citations),
            rating: m.rating === 1 || m.rating === -1 ? m.rating : undefined,
          })),
      );
    } catch (err) {
      if (current === generation.current) {
        toast.error(humanizeError(err), "تعذّر فتح المحادثة");
        setHistoryOpen(true);
      }
    } finally {
      if (current === generation.current) {
        pending.current = null;
        setHistoryLoading(false);
      }
    }
  }, [cancelConversationWork]);

  const deleteConversation = useMutation({
    mutationFn: (id: string) => aiApi.deleteConversation(id),
    onSuccess: (_data, id) => {
      haptics.notify("success");
      if (id === conversation.current) newConversation();
      void qc.invalidateQueries({ queryKey: ["ai", "conversations", userId, scope] });
      toast.success("حُذفت المحادثة.");
    },
    onError: (err) => {
      haptics.notify("error");
      toast.error(humanizeError(err), "تعذّر حذف المحادثة");
    },
    onSettled: () => {
      if (pending.current === "delete") pending.current = null;
    },
  });

  const confirmDeletion = (id: string | null) => {
    if (id === null || pending.current !== null) return;
    pending.current = "delete";
    deleteConversation.mutate(id);
  };

  /* ── sending (streaming first, JSON grammar as the fallback) ────────── */

  const send = useCallback(
    async (rawText: string, reask = false) => {
      const text = rawText.trim();
      if (!text || text.length > MAX_CHAT_LENGTH || pending.current !== null || scope === null || userId === null) return;
      const current = generation.current;
      pending.current = "send";
      const targetId = conversation.current;
      haptics.impact("light");
      setQuotaHit(false);
      // The streaming turn's key is decided HERE — beginTurn plants it, the
      // token callbacks address it. No ref/effect race.
      const key = nextTurnKey("assistant");
      setMessages((prev) => beginTurn(prev, text, key, reask));
      setInput("");
      // A new question is read from the bottom, wherever the reader was.
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
      setAwayFromLatest(false);
      const buffer = createDeltaBuffer((delta) => {
        if (current === generation.current) setMessages((prev) => appendDelta(prev, key, delta));
      });
      try {
        if (canStreamAi()) {
          const controller = new AbortController();
          abortRef.current = controller;
          setStreamCanStop(true);
          const final = await streamAiChat({
            conversationId: targetId ?? undefined,
            message: text,
            ...(reask ? { regenerate: true } : {}),
            signal: controller.signal,
            onToken: buffer.push,
          });
          if (current !== generation.current) return;
          conversation.current = final.conversationId;
          setConversationId(final.conversationId);
          setMessages((prev) =>
            completeTurn(prev, key, {
              reply: final.reply,
              messageId: final.messageId,
              engine: final.engine,
              model: final.model,
              notice: aiNotice(final),
              citations: final.citations,
            }),
          );
          AccessibilityInfo.announceForAccessibility("اكتمل ردّ المساعد");
          // r351 AI-6: the completion haptic — the reply landed (a
          // subtle selection tick; success-notify is reserved for
          // writes the user initiated elsewhere).
          haptics.selection();
          void qc.invalidateQueries({ queryKey: ["ai", "conversations"] });
          return;
        }
        const res = await aiApi.chat({
          conversationId: targetId ?? undefined,
          message: text,
          ...(reask ? { regenerate: true } : {}),
        });
        if (current !== generation.current) return;
        conversation.current = res.conversationId;
        setConversationId(res.conversationId);
        setMessages((prev) =>
          completeTurn(prev, key, {
            reply: res.reply,
            messageId: res.messageId,
            engine: res.engine,
            model: res.model,
            notice: aiNotice(res),
            citations: (res.citations as AiCitation[] | undefined) ?? [],
          }),
        );
        // r351 AI-6: the JSON grammar completes a turn too — same tick.
        haptics.selection();
        void qc.invalidateQueries({ queryKey: ["ai", "conversations"] });
      } catch (err) {
        if (current !== generation.current) return;
        // Whatever arrived before the stop or failure stays on screen.
        buffer.flush();
        if (isStreamAbortError(err)) {
          // the user's stop button — keep the partial text, label it honestly
          setMessages((prev) => stopTurn(prev, key));
        } else if (isQuotaError(err)) {
          haptics.notify("warning");
          setQuotaHit(true);
          setMessages((prev) => failTurn(prev, key, humanizeError(err)));
        } else {
          haptics.notify("error");
          setMessages((prev) => failTurn(prev, key, humanizeError(err)));
        }
      } finally {
        buffer.cancel();
        if (current === generation.current) {
          pending.current = null;
          abortRef.current = null;
          setStreamCanStop(false);
        }
      }
    },
    [qc, scope, userId],
  );

  const stop = useCallback(() => {
    haptics.impact("medium");
    abortRef.current?.abort();
  }, []);

  // Reads through the ref so finished rows keep the same props while streaming.
  const retrySend = useCallback(() => {
    const target = retryTarget(messagesRef.current);
    if (!target || pending.current !== null) return;
    haptics.impact("light");
    const turn = messagesRef.current.find((t) => t.key === target.key);
    setMessages((prev) => dropFailedTurn(prev, target.key));
    // "Ask again" after a stop, and any retry of that re-ask. A plain retry
    // of a failed question is stored like a new one.
    void send(target.prompt, turn?.status === "stopped" || turn?.reask === true);
  }, [send]);

  // Abort the XHR and discard any uncancellable history/JSON completions.
  useEffect(() => cancelConversationWork, [cancelConversationWork]);

  const rate = useMutation({
    mutationFn: ({ messageId, rating }: { messageId: string; rating: 1 | -1 }) =>
      aiApi.feedback(messageId, rating),
    onSuccess: (_data, { messageId, rating }) => {
      haptics.selection();
      setMessages((prev) => prev.map((t) => (t.messageId === messageId ? { ...t, rating } : t)));
    },
    onError: (err) => toast.error(humanizeError(err)),
  });

  /* ── empty state (staggered suggestion chips) ───────────────────────── */

  const chipEntering = useStaggerEntrance({ base: 80, step: 60 });
  // Fresh chips once the first turn lands (offset 1 → the next pool slice).
  const empty = messages.length === 0;
  const suggestions = useMemo(
    () => pickSuggestions(role, empty ? 0 : 1, 4),
    [role, empty],
  );

  const openCitation = useCallback((target: CitationTarget) => {
    if (target.kind === "lecture") {
      router.push({
        pathname: "/student/lectures/[lectureId]",
        params: { lectureId: target.lectureId, ...(target.t !== undefined ? { t: String(target.t) } : {}) },
      });
      return;
    }
    void WebBrowser.openBrowserAsync(target.url).catch(() => toast.error("تعذّر فتح المصدر"));
  }, []);

  const rateMessage = rate.mutate;
  const rateTurn = useCallback(
    (messageId: string, rating: 1 | -1) => rateMessage({ messageId, rating }),
    [rateMessage],
  );
  const openActions = useCallback(
    (turn: ChatTurn) => {
      mountSheets();
      setMessageActions(turn);
    },
    [mountSheets],
  );

  const openHistory = useCallback(() => {
    haptics.selection();
    mountSheets();
    setHistoryOpen(true);
  }, [mountSheets]);

  const askClear = useCallback(() => {
    if (pending.current !== null) return;
    mountSheets();
    setConfirmClear(true);
  }, [mountSheets]);

  const data = useMemo(() => [...messages].reverse(), [messages]); // inverted list

  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <AppStatusBar />
      {/* Header — role context + the honest provider badge (verbatim) */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: sp[8],
          paddingHorizontal: sp[16],
          paddingTop: Math.max(insets.top, sp[8]),
          paddingBottom: sp[8],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: p.rule,
          backgroundColor: colors.surface,
        }}
      >
        {stacked && onBack ? (
          <IconButton accessibilityLabel="رجوع" onPress={onBack}>
            <ArrowRight size={22} color={p.text} />
          </IconButton>
        ) : null}
        <View style={{ flex: 1, gap: 0 }}>
          {/* The badge shares the short role line, so the title keeps one line
              on a phone beside the three header actions. */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
            <T variant="xs" color="muted">
              {ROLE_KICKER[role]}
            </T>
            {provider ? (
              <Badge label={providerBadgeLabel(provider) ?? "مساعد"} tone={provider === "local" ? "yellow" : "mint"} />
            ) : null}
          </View>
          <T variant="h4" weight="bold">
            المساعد الأكاديمي
          </T>
          {provider === "local" ? (
            <T variant="xs" color="muted" numberOfLines={1}>
              {LOCAL_PROVIDER_NOTE}
            </T>
          ) : null}
          {/* R334 review fix — the raw model id (e.g. vendor/model-7b) is a
              technical string: never user-visible. The provider badge above
              carries the provenance a user needs. */}
        </View>
        {messages.length > 0 || historyLoading ? (
          <IconButton accessibilityLabel="محادثة جديدة" onPress={newConversation} disabled={deleteConversation.isPending}>
            <Plus size={20} color={p.textMuted} />
          </IconButton>
        ) : null}
        <IconButton accessibilityLabel="سجلّ المحادثات" onPress={openHistory}>
          <Clock size={20} color={p.textMuted} />
        </IconButton>
        {conversationId ? (
          <IconButton accessibilityLabel="مسح المحادثة" onPress={askClear} disabled={historyLoading || isStreaming || deleteConversation.isPending}>
            <Trash2 size={20} color={p.textMuted} />
          </IconButton>
        ) : null}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        // The keyboard provider keeps Android edge to edge, so the window does
        // not resize there either: both platforms need the padding.
        behavior="padding"
        keyboardVerticalOffset={TOOLBAR_HEIGHT}
      >
        {/* The transcript — an inverted FlatList: the newest turn sits at
            the visual bottom by construction (streaming text appears with
            no scrollTo calls) and rows recycle on long conversations. */}
        {historyLoading ? (
          <View style={{ flex: 1, padding: sp[16] }}>
            <SkeletonList rows={3} />
          </View>
        ) : <View style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={data}
          inverted
          // Holds the reader's place while the newest reply grows; at the
          // bottom it keeps following the reply.
          maintainVisibleContentPosition={{ minIndexForVisible: 1, autoscrollToTopThreshold: 24 }}
          onScroll={(e) => setAwayFromLatest(e.nativeEvent.contentOffset.y > AWAY_FROM_LATEST)}
          scrollEventThrottle={32}
          keyExtractor={(item) => item.key}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={[
            { padding: sp[16], gap: sp[12] },
            COLUMN,
            messages.length === 0 ? { flexGrow: 1, justifyContent: "center" } : null,
          ]}
          ListEmptyComponent={
            <View style={{ gap: sp[12], paddingBottom: sp[24] }}>
              <View style={{ alignItems: "center", gap: sp[8] }}>
                <T variant="h4" weight="bold">
                  {ROLE_WELCOME_TITLE[role]}
                </T>
                <T variant="body" color="muted" align="center" style={{ paddingHorizontal: sp[8] }}>
                  {ROLE_WELCOME_BODY[role]}
                </T>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  gap: sp[8],
                }}
              >
                {suggestions.map((s, i) => (
                  <Animated.View key={s.id} entering={chipEntering(i)}>
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={s.label}
                      disabled={scope === null || deleteConversation.isPending}
                      onPress={() => {
                        haptics.selection();
                        void send(s.prompt);
                      }}
                      style={[
                        {
                          backgroundColor: colors.surfaceElevated,
                          // M9 — chips go SQUARE (the ds radius ruling);
                          // the quick chips ride muted ink like the web's
                          // .ai-suggestion-text (text-muted), so the
                          // screen's ONE accent stays on the send action.
                          borderRadius: radius.none,
                          paddingVertical: sp[10],
                          paddingHorizontal: sp[16],
                          minHeight: touchFloor,
                          justifyContent: "center",
                        },
                        hairlines.border,
                      ]}
                    >
                      <T variant="sm" color="muted">
                        {s.label}
                      </T>
                    </PressableScale>
                  </Animated.View>
                ))}
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <TurnBubble
              turn={item}
              role={role}
              onRetry={retrySend}
              canRetry={retry?.key === item.key}
              onRate={rateTurn}
              onCitationPress={openCitation}
              onActions={openActions}
            />
          )}
        />
        {awayFromLatest && messages.length > 0 ? (
          <View style={[{ position: "absolute", bottom: sp[8], alignSelf: "center", backgroundColor: colors.surfaceElevated }, hairlines.border]}>
            <IconButton
              accessibilityLabel="الانتقال إلى أحدث رسالة"
              onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
            >
              <ArrowDown size={18} color={p.text} />
            </IconButton>
          </View>
        ) : null}
        </View>}

        {/* Composer — the primary send is NEVER under the keyboard:
            KeyboardAvoidingView (keyboard-controller, UI-thread offset) +
            the «تم» toolbar dismiss key. Multiline grows 48 → 120. */}
        <View
          style={{
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: p.rule,
            backgroundColor: colors.surface,
            paddingHorizontal: sp[12],
            paddingTop: sp[8],
            paddingBottom: stacked ? Math.max(sp[10], insets.bottom) : sp[10],
            gap: sp[6],
          }}
        >
          <View style={[COLUMN, { gap: sp[6] }]}>
          {quotaHit ? (
            // M9 — the web's .ai-quota-card: a GOLD hairline notice (not
            // the accent — orange stays reserved for actions).
            <Card style={{ borderColor: p.gold, padding: sp[10], gap: sp[2] }}>
              <T variant="sm" weight="bold">
                وصلت حدّ الأسئلة اليومي
              </T>
              <T variant="xs" color="muted">
                عُد غدًا — الحد اليومي يحفظ عدالة استخدام الخدمة للجميع.
              </T>
            </Card>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: sp[8] }}>
            <TextInput
              accessibilityLabel="سؤالك للمساعد"
              value={input}
              onChangeText={setInput}
              placeholder="اكتب سؤالك الأكاديمي…"
              placeholderTextColor={p.textFaint}
              multiline
              maxLength={MAX_CHAT_LENGTH}
              editable={!historyLoading && !deleteConversation.isPending && scope !== null}
              style={{
                flex: 1,
                minHeight: 48,
                maxHeight: 120,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.rule,
                backgroundColor: colors.sunken,
                color: p.text,
                // M9 — the composer rides the bodyLg rung (15/24) from
                // the app tokens; square corners (radius ruling).
                fontSize: type.bodyLg,
                lineHeight: 24,
                textAlign: "right",
                writingDirection: "rtl",
                padding: sp[12],
                borderRadius: radius.none,
              }}
            />
            {isStreaming && streamCanStop ? (
              <IconButton accessibilityLabel="إيقاف الردّ" onPress={stop}>
                <Square size={18} color={p.text} fill={p.text} />
              </IconButton>
            ) : (
              <IconButton
                accessibilityLabel="إرسال"
                onPress={() => void send(input)}
                disabled={input.trim().length === 0 || !canSendTurn(messages) || historyLoading || deleteConversation.isPending || scope === null}
              >
                <Send size={22} color={input.trim().length === 0 ? p.textFaint : p.accentStrong} />
              </IconButton>
            )}
          </View>
          <T variant="xs" color="faint">
            قد تكون الردود غير دقيقة — راجع مصادر المقرّر دائمًا.
          </T>
          </View>
        </View>
        <KeyboardToolbar>
          <KeyboardToolbar.Done text={<T variant="sm" weight="medium">تم</T>} />
        </KeyboardToolbar>
      </KeyboardAvoidingView>

      {/* The sheets mount on first open (the native graph stays out of the
          jest render net — see the module docblock). */}
      {sheetsMounted ? (
        <>
          {/* History — the conversation ledger + «محادثة جديدة» */}
          <AppSheet
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
            title="سجلّ المحادثات"
            snap="lg"
            dynamic={false}
            footer={
              <Button
                label="محادثة جديدة"
                kind="primary"
                onPress={newConversation}
                disabled={deleteConversation.isPending}
                icon={<Plus size={16} color={p.primaryFg} />}
              />
            }
          >
            <View style={{ height: 360 }}>
              <DataList
                data={history.data ?? []}
                keyExtractor={(c) => c.id}
                isLoading={history.isLoading}
                isError={history.isError}
                errorMessage={humanizeError(history.error)}
                onRetry={() => void history.refetch()}
                emptyTitle="لا توجد محادثات سابقة"
                emptyMessage="ابدأ أول سؤال — ستظهر محادثاتك هنا."
                refetch={() => void history.refetch()}
                isRefetching={history.isRefetching}
                renderItem={({ item }) => (
                  <HistoryRow
                    title={item.title?.trim() || "محادثة"}
                    active={item.id === conversationId}
                    onPress={() => void openConversation(item.id)}
                    onDelete={() => setConfirmDeleteId(item.id)}
                  />
                )}
              />
            </View>
          </AppSheet>

          {/* Per-message copy/share */}
          <ActionSheet
            open={messageActions !== null}
            onClose={() => setMessageActions(null)}
            title="إجراءات الرسالة"
            actions={[
              {
                label: "نسخ النص",
                icon: <Copy size={16} color={p.text} />,
                onPress: () => {
                  if (messageActions) copyTextWithToast(messageActions.content);
                },
              },
              {
                label: "مشاركة",
                icon: <Share2 size={16} color={p.text} />,
                onPress: () => {
                  const m = messageActions;
                  if (m)
                    void Share.share({ message: m.content, title: "المساعد الأكاديمي" }).catch(
                      () => undefined,
                    );
                },
              },
            ]}
          />

          <ConfirmSheet
            open={confirmClear}
            onClose={() => setConfirmClear(false)}
            title="مسح المحادثة؟"
            message="لن تتمكن من استرجاع هذا الحوار."
            confirmLabel="مسح"
            destructive
            onConfirm={() => {
              setConfirmClear(false);
              confirmDeletion(conversationId);
            }}
          />
          <ConfirmSheet
            open={confirmDeleteId !== null}
            onClose={() => setConfirmDeleteId(null)}
            title="حذف المحادثة؟"
            message="ستُحذف من سجلّك نهائيًا."
            confirmLabel="حذف"
            destructive
            onConfirm={() => {
              confirmDeletion(confirmDeleteId);
              setConfirmDeleteId(null);
            }}
          />
        </>
      ) : null}
    </View>
  );
}

/* ── subcomponents (module scope — stable under React Compiler) ───────── */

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

const TurnBubble = memo(function TurnBubble({
  turn,
  role,
  onRetry,
  canRetry,
  onRate,
  onCitationPress,
  onActions,
}: {
  turn: ChatTurn;
  role: AssistantRole;
  onRetry: () => void;
  canRetry: boolean;
  onRate: (messageId: string, rating: 1 | -1) => void;
  onCitationPress: (target: CitationTarget) => void;
  onActions: (turn: ChatTurn) => void;
}) {
  const p = usePalette();
  const { colors, hairlines } = useSemanticTheme();
  const bubbleEntering = useEntrance(() => slideInFromEnd());
  const mine = turn.role === "user";
  const citations = (turn.citations ?? []).map((c: AiCitation) => ({
    index: c.index,
    label: citationChipLabel(c),
    target: citationTarget(c, role),
  }));

  return (
    <Animated.View
      entering={bubbleEntering}
      style={{
        alignSelf: mine ? "flex-start" : "flex-end",
        maxWidth: "86%",
        backgroundColor: mine ? colors.sunken : colors.surfaceElevated,
        borderRadius: radius.none,
        padding: sp[12],
        gap: sp[6],
        ...(mine ? { borderWidth: StyleSheet.hairlineWidth, borderColor: p.rule } : hairlines.border),
      }}
    >
      {turn.status === "error" ? (
        <View style={{ gap: sp[8] }}>
          {turn.content ? <AssistantMarkdown source={turn.content} /> : null}
          <T variant="sm" color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
            {turn.error}
          </T>
          {canRetry ? (
            <Button
              label="إعادة المحاولة"
              kind="ghost"
              small
              onPress={onRetry}
              icon={<RefreshCw size={14} color={p.text} />}
            />
          ) : null}
        </View>
      ) : turn.content.length === 0 && turn.status === "streaming" ? (
        // zero tokens yet — the typing shimmer (UI thread, reduced-motion safe)
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
          <Skeleton width={14} height={14} radius={4} />
          <Skeleton width={90} height={14} radius={4} />
          <T variant="sm" color="muted">
            يفكّر…
          </T>
        </View>
      ) : (
        // Not one accessibility element: that would replace the whole reply with
        // a label and hide its links and copy buttons from screen readers.
        // The user's own turn is plain text, so it can be one element that
        // offers the same actions to screen readers as the long press.
        <Pressable
          accessible={mine}
          accessibilityRole={mine ? "text" : "none"}
          accessibilityLabel={mine ? turn.content : undefined}
          accessibilityActions={mine ? [{ name: "options", label: "خيارات الرسالة" }] : undefined}
          onAccessibilityAction={mine ? () => onActions(turn) : undefined}
          onLongPress={() => onActions(turn)}
          delayLongPress={350}
        >
          <AssistantMarkdown
            source={turn.content}
            citations={turn.status === "done" ? citations : undefined}
            onCitationPress={onCitationPress}
          />
          {turn.status === "done" && turn.notice ? (
            <T variant="xs" color="muted">{turn.notice}</T>
          ) : null}
          {turn.status === "streaming" || turn.status === "stopped" ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6], paddingTop: sp[4] }}>
              {turn.status === "streaming" ? <Skeleton width={10} height={14} radius={2} /> : null}
              <T variant="xs" color="faint">
                {turn.status === "streaming" ? "يكتب…" : "أُوقف الردّ قبل تأكيد حفظه في السجلّ"}
              </T>
            </View>
          ) : null}
        </Pressable>
      )}
      {turn.status === "stopped" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6] }}>
          {canRetry ? (
            <Button
              label="اسأل مجدّدًا"
              kind="ghost"
              small
              onPress={onRetry}
              icon={<RefreshCw size={14} color={p.text} />}
            />
          ) : null}
          {turn.content ? (
            <IconButton accessibilityLabel="خيارات الرسالة" onPress={() => onActions(turn)}>
              <Ellipsis size={14} color={p.textFaint} />
            </IconButton>
          ) : null}
        </View>
      ) : null}
      {turn.role === "assistant" && turn.status === "done" && turn.messageId ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6] }}>
          {/* R334 review fix — raw model ids are technical strings; dropped. */}
          <IconButton accessibilityLabel={turn.rating === 1 ? "تقييم مفيد، محدد" : "تقييم مفيد"} onPress={() => onRate(turn.messageId!, 1)}>
            <ThumbsUp size={14} color={turn.rating === 1 ? p.accentStrong : p.textFaint} fill={turn.rating === 1 ? p.accentStrong : "none"} />
          </IconButton>
          <IconButton accessibilityLabel={turn.rating === -1 ? "تقييم غير مفيد، محدد" : "تقييم غير مفيد"} onPress={() => onRate(turn.messageId!, -1)}>
            <ThumbsDown size={14} color={turn.rating === -1 ? p.accentStrong : p.textFaint} fill={turn.rating === -1 ? p.accentStrong : "none"} />
          </IconButton>
          <IconButton accessibilityLabel="خيارات الرسالة" onPress={() => onActions(turn)}>
            <Ellipsis size={14} color={p.textFaint} />
          </IconButton>
        </View>
      ) : null}
    </Animated.View>
  );
});
