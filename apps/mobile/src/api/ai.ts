/** AI academic assistant (honest provider disclosure — /ai/config). */
import { get, getPaged, post, del } from "./client";
import type { AiChatResponse, AiMessage } from "./types";

/** A reopened message. Replies stored before the server kept these carry null. */
export type StoredAiMessage = AiMessage & { model?: string | null; citations?: unknown };

export type ConversationSummary = { id: string; title?: string | null; updatedAt?: string };

/** A server that predates paging answers with the bare rows. */
export type ConversationPage = ConversationSummary[] | { data: ConversationSummary[]; meta?: { nextCursor?: string | null } };

export const aiApi = {
  config: () => get<{ provider: string; model?: string | null }>("/ai/config"),
  chat: (payload: { conversationId?: string; message: string; regenerate?: boolean }) => post<AiChatResponse & { engine?: string; model?: string }>("/ai/chat", payload),
  /** One page of history, newest first, over the newest 500. The query is built
   * here because an empty `cursor=` starts the walk and the client drops empty
   * values; without it (or `q`) the server sends no `meta`. */
  conversations: (q = "", cursor = "") =>
    getPaged<ConversationSummary>(
      `/ai/conversations?cursor=${encodeURIComponent(cursor)}${q ? `&q=${encodeURIComponent(q)}` : ""}`,
    ) as Promise<ConversationPage>,
  messages: (conversationId: string) => get<StoredAiMessage[]>(`/ai/conversations/${conversationId}/messages`),
  deleteConversation: (conversationId: string) => del<void>(`/ai/conversations/${conversationId}`),
  feedback: (messageId: string, rating: 1 | -1) => post<unknown>("/ai/feedback", { messageId, rating }),
};

/** Quota message the backend sends on 429 (mirrors the web detection). */
export const AI_QUOTA_MARKER = "وصلتَ حدَّ الأسئلة اليوميّ";
