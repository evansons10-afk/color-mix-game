import { deltaE, hslToRgb, seededRandom, shiftDateKey, todayKey } from './colorMath';
import type { ChallengeOutcome, Ingredient, Rgb } from '../types';
import { mixWeighted } from './colorMath';

/** A pleasing but reachable target: mid-saturation, mid-lightness. */
export function randomTarget(rand: () => number = Math.random): Rgb {
  return hslToRgb({ h: rand() * 360, s: 0.4 + rand() * 0.45, l: 0.35 + rand() * 0.35 });
}

/** Same target for everyone on a given day (seeded by the ISO date). */
export function dailyTarget(dateKey: string = todayKey()): Rgb {
  const rand = seededRandom('daily-' + dateKey);
  return randomTarget(rand);
}

/** Score a challenge attempt: accuracy (ΔE) dominates, drops used cost a little. */
export function scoreChallenge(target: Rgb, ingredients: Ingredient[]): ChallengeOutcome {
  const mixed = mixWeighted(ingredients.map((i) => ({ rgb: i.rgb, weight: i.drops })));
  const dE = deltaE(mixed, target);
  const drops = ingredients.reduce((s, i) => s + i.drops, 0);
  const points = Math.max(0, Math.round(320 - dE * 11 - drops * 2));
  return { points, deltaE: Math.round(dE * 10) / 10, perfect: dE < 3, won: dE < 18 };
}

/** Next streak value after completing the daily on `dateKey`. */
export function nextStreak(lastCompleted: string | null, currentStreak: number, dateKey: string): number {
  if (lastCompleted === dateKey) return currentStreak;
  if (lastCompleted === shiftDateKey(dateKey, -1)) return currentStreak + 1;
  return 1;
}
