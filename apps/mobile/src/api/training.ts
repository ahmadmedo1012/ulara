/** Training tracks, badges, certificates, gamification. */
import { get, post } from "./client";
import type { TrainingLesson, TrainingTrack } from "./types";

export interface TrainingBadge {
  slug: string;
  title: string;
  description?: string | null;
  iconEmoji?: string | null;
  rarity: string;
  earnedAt?: string | null;
  [k: string]: unknown;
}

export interface TrainingLevel {
  level: number;
  tier: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM";
  toNext: number;
  pctIntoLevel: number;
}

export interface TrainingSummary {
  points: number;
  level: TrainingLevel;
  badgeCount: number;
  certificateCount: number;
  tracksEnrolled: number;
  tracksCompleted: number;
  recentBadges: TrainingBadge[];
}

export interface TrainingLeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatarColor: string | null;
  avatarInitials: string | null;
  points: number;
  level: TrainingLevel;
}

export interface TrainingLessonCompletion {
  newlyCompleted: boolean;
  pointsAwarded: number;
  totalPoints: number;
  level: TrainingLevel;
  newBadges: { slug: string; title: string; iconEmoji: string | null }[];
}

export const trainingApi = {
  catalog: () => get<TrainingTrack[]>("/training/catalog"),
  track: (slug: string) => get<TrainingTrack & { lessons: TrainingLesson[] }>(`/training/tracks/${slug}`),
  enroll: (slug: string) => post<unknown>(`/training/tracks/${slug}/enroll`),
  completeLesson: (lessonId: string, quizAnswer?: string) =>
    post<TrainingLessonCompletion>(`/training/lessons/${lessonId}/complete`, quizAnswer ? { quizAnswer } : {}),
  mine: () => get<TrainingSummary>("/training/me"),
  badges: () => get<TrainingBadge[]>("/training/me/badges"),
  certificates: () => get<{ id: string; title: string; issuer?: string; hours?: number; status?: string; issuedAt?: string | null }[]>("/training/me/certificates"),
  leaderboard: () => get<TrainingLeaderboardEntry[]>("/training/leaderboard"),
};
