import { bucketCenter, clamp, oklabDistance, rgbToHsl } from './colorMath';
import type { Discovery, Rgb, Tier } from '../types';

export const TIER_BASE_POINTS: Record<Tier, number> = {
  Common: 10, Uncommon: 25, Rare: 60, Epic: 150, Legendary: 400,
};
export const TIER_BADGE: Record<Tier, string> = {
  Common: '#9AA0A6', Uncommon: '#4CAF50', Rare: '#2196F3', Epic: '#9C27B0', Legendary: '#FF9800',
};

/**
 * Difficulty 0–100, four weighted components:
 *  - Depth (max 30): generations from base colours. Deeper = more chained work.
 *  - Rarity (max 30): OKLab distance to the nearest already-discovered bucket
 *    centre. Unexplored regions of colour space are worth more.
 *  - Precision (max 20): more ingredients and a dominant ratio ⇒ a narrower
 *    ratio window produces this bucket, so it is rewarded.
 *  - Extremes (max 20): very saturated / very light / very dark colours.
 */
export function computeDifficulty(args: {
  rgb: Rgb;
  depth: number;
  ingredientCount: number;
  drops: number[];
  existing: Discovery[];
}): number {
  const { rgb, depth, ingredientCount, drops, existing } = args;
  const depthScore = (clamp(Math.min(depth, 4), 0, 4) / 4) * 30;

  let rarityScore: number;
  if (existing.length === 0) rarityScore = 18;
  else {
    let minDist = Infinity;
    for (const d of existing) {
      const dist = oklabDistance(rgb, bucketCenter(d.id));
      if (dist < minDist) minDist = dist;
    }
    rarityScore = clamp(minDist / 0.28, 0, 1) * 30;
  }

  const totalDrops = drops.reduce((a, b) => a + b, 0) || 1;
  const dominant = Math.max(...drops, 0) / totalDrops;
  const precisionScore = clamp(
    6 + (ingredientCount - 2) * 5 + (dominant >= 0.6 ? 6 : dominant >= 0.5 ? 3 : 0),
    0, 20,
  );

  const { s, l } = rgbToHsl(rgb);
  const extremesScore = clamp(s * 12 + Math.abs(l - 0.5) * 16, 0, 20);

  return Math.round(clamp(depthScore + rarityScore + precisionScore + extremesScore, 1, 100));
}

export function tierForDifficulty(difficulty: number): Tier {
  if (difficulty >= 82) return 'Legendary';
  if (difficulty >= 65) return 'Epic';
  if (difficulty >= 45) return 'Rare';
  if (difficulty >= 25) return 'Uncommon';
  return 'Common';
}

/** Points for a discovery: tier base scaled by difficulty, times the combo multiplier. */
export function discoveryPoints(tier: Tier, difficulty: number, combo: number): number {
  const comboMult = 1 + Math.min(Math.max(combo - 1, 0), 8) * 0.25; // ×1 → ×3 cap
  return Math.max(1, Math.round(TIER_BASE_POINTS[tier] * (0.5 + difficulty / 100) * comboMult));
}

/* ---------- levels / XP ---------- */
export const LEVEL_THRESHOLDS = [0, 100, 300, 700, 1500, 3000, 6000];
export function levelForPoints(points: number): number {
  let level = 1;
  LEVEL_THRESHOLDS.forEach((t, i) => { if (points >= t) level = i + 1; });
  return level;
}
export function levelProgress(points: number): { level: number; intoLevel: number; span: number; nextAt: number | null } {
  const level = levelForPoints(points);
  const base = LEVEL_THRESHOLDS[level - 1];
  const nextAt = LEVEL_THRESHOLDS[level] ?? null;
  const span = nextAt === null ? 1 : nextAt - base;
  return { level, intoLevel: points - base, span, nextAt };
}

/** Base colours unlocked at level ≥ 2/3/4/5. */
export const UNLOCK_LEVEL: Record<string, number> = {
  green: 2, orange: 3, pink: 4, gold: 5,
};
