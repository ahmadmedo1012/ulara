import type { BadgeRarity, Tier } from '../hooks/useResources';

/**
 * Shared gamification display maps (wave 13-15, audit 11-f P2-1 / D13).
 *
 * TIER_LABEL + TIER_COLOR were duplicated verbatim between
 * pages/student/MorePages.tsx (GamificationPage) and
 * pages/student/TrainingPages.tsx; RARITY_* lived only in TrainingPages
 * but belong to the same badge economy. Every value is byte-identical to
 * the local copies they replace — pure move, zero rendered change.
 *
 * Visual system: styles/training.css §gamification (tier orbs, XP bar,
 * achievement tiles, leaderboard ranks) consumes these via the
 * --tier-color / --rarity custom properties.
 */

/**
 * Arabic phase names for the self-development points economy.
 *
 * r374: were the metal-rank names (برونزي/فضي/ذهبي/بلاتيني) — a game
 * ladder. The API field stays `tier` (contract untouched); the DISPLAY
 * reads as the four academic phases of the mastery path, so the same
 * value tells a student where they are in their study, not what medal
 * they hold.
 */
export const TIER_LABEL: Record<Tier, string> = {
  BRONZE: 'التأسيس',
  SILVER: 'التمكّن',
  GOLD: 'التوسّع',
  PLATINUM: 'الإتقان',
};

/**
 * Data-driven tier hexes (API gamification palette) — consumed only via
 * the --tier-color custom property / color-mix tints, never as a text
 * ground (raw hex is deliberate: these are data-driven accents, not
 * themed surfaces — documented exception to token discipline).
 */
export const TIER_COLOR: Record<Tier, string> = {
  BRONZE: '#A7724E',
  SILVER: '#9CA3AF',
  GOLD: '#D4A537',
  PLATINUM: '#7B3AED',
};

/**
 * Badge-rarity hexes (same API palette). Consumed only through
 * color-mix tints over var(--surface) — never as a text ground.
 */
export const RARITY_COLOR: Record<BadgeRarity, string> = {
  COMMON: '#9CA3AF',
  RARE: '#2952C8',
  EPIC: '#7B3AED',
  LEGENDARY: '#D4A537',
};

/**
 * Arabic scope names shown on achievement tiles.
 *
 * r374: «شائع/نادر/ملحمي/أسطوري» is collectible-card vocabulary — a
 * university does not call a student's recorded achievement «legendary».
 * The API enum (COMMON…LEGENDARY) is unchanged; the display reads as the
 * scope of the achievement: an ordinary course achievement through an
 * exceptional one.
 */
export const RARITY_LABEL: Record<BadgeRarity, string> = {
  COMMON: 'أساسي',
  RARE: 'مميّز',
  EPIC: 'متقدّم',
  LEGENDARY: 'استثنائي',
};
