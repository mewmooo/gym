/**
 * FitQuest mascot progression model.
 *
 * The mascot evolves with the user's global level:
 *  - `tier` drives the outfit / accessory set (5 milestones).
 *  - `muscleScale` grows *smoothly* with every single level (asymptotic, capped
 *    at +45% over the level-1 body) so the character never looks like it "jumped"
 *    between two states.
 *
 * Tier table (Design Context §Mascot):
 *  | Tier | Level range | Key      | Look                                  |
 *  | ---- | ----------- | -------- | ------------------------------------- |
 *  | 1    | 1–5         | starter  | natural, soft definition              |
 *  | 2    | 6–15        | active   | shoulders forming, toned arms/core    |
 *  | 3    | 16–30       | athletic | clear definition, proportional        |
 *  | 4    | 31–50       | pro      | dense muscle, light vascularity       |
 *  | 5    | 51+         | legend   | peak physique + subtle aura/energy    |
 */

export const TIER_RANGES = [
  { tier: 1, min: 1, max: 5, key: 'starter' },
  { tier: 2, min: 6, max: 15, key: 'active' },
  { tier: 3, min: 16, max: 30, key: 'athletic' },
  { tier: 4, min: 31, max: 50, key: 'pro' },
  { tier: 5, min: 51, max: Infinity, key: 'legend' },
] as const;

export type MascotTierKey = (typeof TIER_RANGES)[number]['key'];

export interface MascotTier {
  tier: number;
  key: MascotTierKey;
  /** Inclusive lower bound of the level range that unlocks this tier. */
  min: number;
  /** Inclusive upper bound; `Infinity` for the open-ended final tier. */
  max: number;
  label: { id: string; en: string };
  muscleScale: number;
  outfitName: { id: string; en: string };
  auraColor: string;
  /** Level required to unlock this tier's outfit. */
  outfitUnlock: number;
}

/** Hard cap on muscle growth: level 1 body = 1.0, endgame body = 1.45. */
export const MAX_MUSCLE_SCALE = 1.45;

/** Exponential half-life (in levels) that shapes the growth curve. */
const MUSCLE_CURVE_TAU = 16;

/** Default accent used for outfit trim (Electric Cyan, Design Context §4.1). */
export const DEFAULT_FOCUS_COLOR = '#00e5ff';

const TIER_LABELS: ReadonlyArray<{ id: string; en: string }> = [
  { id: 'Starter', en: 'Starter' },
  { id: 'Aktif', en: 'Active' },
  { id: 'Atletis', en: 'Athletic' },
  { id: 'Pro', en: 'Pro' },
  { id: 'Legenda', en: 'Legend' },
];

/** Representative swatch colour per tier, used by the wardrobe grid. */
export const MASCOT_TIER_COLORS: readonly string[] = [
  '#8b93a3', // casual – neutral grey
  '#00e5ff', // gym – brand cyan
  '#8b5cf6', // techwear – violet
  '#f59e0b', // pro – gold
  '#22d3ee', // cyber – bright cyan
];

export const MASCOT_OUTFITS: ReadonlyArray<{ id: string; en: string }> = [
  { id: 'Kasual Sport', en: 'Everyday Casual Sport' },
  { id: 'Gym Rookie', en: 'Modern Gym Rookie' },
  { id: 'Techwear Atlet', en: 'Techwear Athlete' },
  { id: 'Pro Performance', en: 'Pro Performance Gear' },
  { id: 'Cyber-Sport Elite', en: 'Cyber-Sport RPG Elite' },
];

/** Aura / trim colour per tier (Design Context §4.1 palette: slate → cyan → violet → gold → cyan). */
const TIER_AURA: readonly string[] = ['#8b95a7', '#00e5ff', '#a78bfa', '#fbbf24', '#00e5ff'];

/** Emissive strength of the aura ring per tier (tier 1 is barely there). */
const TIER_AURA_INTENSITY = [0.15, 0.45, 0.8, 1.2, 1.9] as const;

/** Coerce any input into a sane, positive integer level. */
export function normalizeLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.max(1, Math.floor(level));
}

/**
 * Smooth muscle growth curve: `1 + 0.45 * (1 - e^(-(level-1)/16))`.
 *
 * level 1 -> 1.000 | level 5 -> 1.100 | level 10 -> 1.195 | level 20 -> 1.317
 * level 35 -> 1.401 | level 50 -> 1.428 | level 100+ -> 1.445 (hard cap 1.45)
 */
export function muscleScaleForLevel(level: number): number {
  const lvl = normalizeLevel(level);
  const raw = 1 + (MAX_MUSCLE_SCALE - 1) * (1 - Math.exp(-(lvl - 1) / MUSCLE_CURVE_TAU));
  return Math.round(Math.min(MAX_MUSCLE_SCALE, raw) * 1000) / 1000;
}

/** Map a level onto the 1..5 progression tier. */
export function tierForLevel(level: number): number {
  const lvl = normalizeLevel(level);
  const range = TIER_RANGES.find((r) => lvl >= r.min && lvl <= r.max);
  return range ? range.tier : TIER_RANGES[TIER_RANGES.length - 1].tier;
}

/** The level at which the next tier unlocks, or `null` at the final tier. */
export function nextTierUnlockLevel(level: number): number | null {
  const tier = tierForLevel(level);
  const next = TIER_RANGES[tier];
  return next ? next.min : null;
}

/** Emissive multiplier for the aura ring / outfit trim of a given tier. */
export function auraIntensityForTier(tier: number): number {
  const index = Math.min(TIER_AURA_INTENSITY.length, Math.max(1, Math.round(tier))) - 1;
  return TIER_AURA_INTENSITY[index];
}

/** Full mascot progression descriptor for a level. */
export function getMascotTier(level: number): MascotTier {
  const lvl = normalizeLevel(level);
  const tier = tierForLevel(lvl);
  const idx = tier - 1;
  const range = TIER_RANGES[idx];

  return {
    tier,
    key: range.key,
    min: range.min,
    max: range.max,
    label: TIER_LABELS[idx],
    muscleScale: muscleScaleForLevel(lvl),
    outfitName: MASCOT_OUTFITS[idx],
    auraColor: TIER_AURA[idx],
    outfitUnlock: range.min,
  };
}
