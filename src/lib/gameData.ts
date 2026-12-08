import { hexToRgb } from './colorMath';
import type { Ingredient } from '../types';

export interface BaseColor extends Omit<Ingredient, 'drops'> { unlockLevel: number }

const base = (id: string, name: string, hex: string, unlockLevel: number): BaseColor => ({
  id, name, hex, rgb: hexToRgb(hex), depth: 0, unlockLevel,
});

/** Colour-wheel primaries (pigment-friendly) plus neutrals. Unlocks fold in green/orange/pink/gold. */
export const BASE_COLORS: BaseColor[] = [
  base('red', 'Red', '#E23B2E', 1),
  base('yellow', 'Yellow', '#F2C230', 1),
  base('blue', 'Blue', '#2E6BE6', 1),
  base('white', 'White', '#FFFFFF', 1),
  base('black', 'Black', '#232323', 1),
  base('green', 'Green', '#2FA84F', 2),
  base('orange', 'Orange', '#F07F24', 3),
  base('pink', 'Pink', '#F27BA7', 4),
  base('gold', 'Gold', '#C9962E', 5),
];

export function ingredientFromBase(b: BaseColor): Ingredient {
  return { id: b.id, name: b.name, hex: b.hex, rgb: b.rgb, depth: b.depth, drops: 1 };
}

/**
 * Suggested genuinely-new pair for the hint system: search 50/50 mixes of
 * available colours for one whose bucket is undiscovered. Deterministic-ish
 * scan from a rotating start index so repeated hints vary.
 */
export function suggestHintPair(
  available: { id: string; name: string; rgb: { r: number; g: number; b: number } }[],
  discoveredKeys: Set<string>,
  bucketOf: (rgb: { r: number; g: number; b: number }) => string,
  mixOf: (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) => { r: number; g: number; b: number },
  seed: number,
): [string, string] | null {
  const pairs: [number, number][] = [];
  for (let i = 0; i < available.length; i++)
    for (let j = i + 1; j < available.length; j++) pairs.push([i, j]);
  if (pairs.length === 0) return null;
  const start = ((seed % pairs.length) + pairs.length) % pairs.length;
  for (let k = 0; k < pairs.length; k++) {
    const [i, j] = pairs[(start + k) % pairs.length];
    if (!discoveredKeys.has(bucketOf(mixOf(available[i].rgb, available[j].rgb)))) {
      return [available[i].name, available[j].name];
    }
  }
  return null;
}
