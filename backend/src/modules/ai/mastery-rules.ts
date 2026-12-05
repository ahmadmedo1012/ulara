import { Prisma, Role } from '@prisma/client';

// Pure mastery rules extracted from ai.routes.ts (no behaviour change).
// worstGapMastery stays in the route file: a pinned test asserts it there.

/** Mastery levels arrive as Prisma Decimal on the wire; tests pass
 *  plain numbers. Both coerce through Number() exactly like the
 *  original inline branches did. */
export type MasteryLevel = number | Prisma.Decimal;

/**
 * Role gate: only STUDENT gets mastery-aware replies — students are
 * the only role with mastery rows, so every other role gets a generic
 * response instead of an empty-data reply.
 */
export function isMasteryAwareRole(role: Role): boolean {
  return role === Role.STUDENT;
}

/**
 * Does the user's message mention this concept? Matches on the full
 * concept name, or on any single word of it longer than 3 characters
 * (short words must never claim a match). An empty concept name never
 * matches — `includes('')` is true for every string, so the
 * pre-extraction code would have let an unnamed concept claim ANY
 * message (latent, now guarded).
 */
export function matchConceptInMessage(message: string, conceptName: string): boolean {
  const name = conceptName.toLowerCase();
  if (name.length === 0) return false;
  const lower = message.toLowerCase();
  if (lower.includes(name)) return true;
  return name.split(/\s+/).filter((w) => w.length > 3).some((w) => lower.includes(w));
}

/** The three advice tiers every reply branch hangs on. */
export type MasteryTier = 'gap' | 'developing' | 'strong';

/** Mastery tier thresholds: < 0.5 gap, < 0.8 developing, else strong. */
export function masteryTier(level: MasteryLevel): MasteryTier {
  const n = Number(level);
  if (n < 0.5) return 'gap';
  if (n < 0.8) return 'developing';
  return 'strong';
}

/** Display percentage — Math.round, so 0.499 renders as 50% while its
 *  tier is still 'gap' (existing behavior, pinned by tests). */
export function masteryPct(level: MasteryLevel): number {
  return Math.round(Number(level) * 100);
}

/** Conversation title cap — the conversations list shows the opening
 *  message truncated to 60 characters. */
export function conversationTitle(message: string): string {
  return message.slice(0, 60);
}
