import { describe, expect, it } from 'vitest';
import { computeDifficulty, discoveryPoints, levelForPoints, tierForDifficulty } from './scoring';
import { hexToRgb } from './colorMath';
import { nameColor } from './naming';
import { dailyTarget } from './challenges';
import type { Discovery } from '../types';

const fakeDiscovery = (hex: string): Discovery => ({
  id: hex, name: hex, hex, rgb: hexToRgb(hex), hsl: { h: 0, s: 0, l: 0.5 },
  tier: 'Common', points: 0, difficulty: 0, depth: 0, discoveredAt: 0, recipe: '',
});

describe('scoring', () => {
  it('deeper mixes score higher difficulty than shallow ones', () => {
    const rgb = hexToRgb('#7A4FD0');
    const shallow = computeDifficulty({ rgb, depth: 1, ingredientCount: 2, drops: [1, 1], existing: [] });
    const deep = computeDifficulty({ rgb, depth: 4, ingredientCount: 3, drops: [6, 1, 1], existing: [] });
    expect(deep).toBeGreaterThan(shallow);
  });

  it('rarity: colours far from existing discoveries score higher', () => {
    const existing = [fakeDiscovery('#FF0000')];
    const near = computeDifficulty({ rgb: hexToRgb('#F01010'), depth: 1, ingredientCount: 2, drops: [1, 1], existing });
    const far = computeDifficulty({ rgb: hexToRgb('#00FFFF'), depth: 1, ingredientCount: 2, drops: [1, 1], existing });
    expect(far).toBeGreaterThan(near);
  });

  it('tier thresholds', () => {
    expect(tierForDifficulty(10)).toBe('Common');
    expect(tierForDifficulty(30)).toBe('Uncommon');
    expect(tierForDifficulty(50)).toBe('Rare');
    expect(tierForDifficulty(70)).toBe('Epic');
    expect(tierForDifficulty(90)).toBe('Legendary');
  });

  it('combo multiplier increases points, capped at ×3', () => {
    const p1 = discoveryPoints('Rare', 50, 1);
    const p5 = discoveryPoints('Rare', 50, 5);
    const p99 = discoveryPoints('Rare', 50, 99);
    expect(p5).toBeGreaterThan(p1);
    expect(p99).toBeLessThanOrEqual(p5 * 1.5);
  });

  it('levels follow thresholds', () => {
    expect(levelForPoints(0)).toBe(1);
    expect(levelForPoints(100)).toBe(2);
    expect(levelForPoints(99999)).toBe(7);
  });
});

describe('naming', () => {
  it('exact CSS colours keep their name', () => {
    expect(nameColor(hexToRgb('#FF0000'))).toContain('Red');
  });
  it('non-exact colours get a descriptor prefix', () => {
    const name = nameColor(hexToRgb('#3A2E5C'));
    expect(name.split(' ').length).toBeGreaterThanOrEqual(2);
  });
});

describe('daily challenge', () => {
  it('same date → same target for everyone', () => {
    expect(dailyTarget('2026-12-08')).toEqual(dailyTarget('2026-12-08'));
  });
  it('different dates (almost always) differ', () => {
    expect(dailyTarget('2026-12-08')).not.toEqual(dailyTarget('2026-12-09'));
  });
});
