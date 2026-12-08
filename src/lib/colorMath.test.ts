import { describe, expect, it } from 'vitest';
import { bucketKey, deltaE, hexToRgb, hslToRgb, mixWeighted, rgbToHex, rgbToHsl, seededRandom } from './colorMath';

describe('mixing (OKLab weighted blend)', () => {
  it('a single colour mixed alone round-trips unchanged', () => {
    const red = hexToRgb('#FF0000');
    expect(mixWeighted([{ rgb: red, weight: 3 }])).toEqual(red);
  });

  it('equal blue + yellow gives a vivid teal-green, not muddy gray', () => {
    const mixed = mixWeighted([
      { rgb: hexToRgb('#0000FF'), weight: 1 },
      { rgb: hexToRgb('#FFFF00'), weight: 1 },
    ]);
    const hsl = rgbToHsl(mixed);
    // OKLab blend of pure blue+yellow lands ~198° (cyan-teal) — green-side, saturated.
    expect(hsl.h).toBeGreaterThan(80);
    expect(hsl.h).toBeLessThan(220);
    expect(hsl.s).toBeGreaterThan(0.35);
  });

  it('weights matter: more red pulls the mix toward red', () => {
    const redHeavy = mixWeighted([
      { rgb: hexToRgb('#FF0000'), weight: 9 },
      { rgb: hexToRgb('#0000FF'), weight: 1 },
    ]);
    const blueHeavy = mixWeighted([
      { rgb: hexToRgb('#FF0000'), weight: 1 },
      { rgb: hexToRgb('#0000FF'), weight: 9 },
    ]);
    expect(deltaE(redHeavy, hexToRgb('#FF0000'))).toBeLessThan(deltaE(blueHeavy, hexToRgb('#FF0000')));
  });

  it('hex/rgb/hsl conversions round-trip', () => {
    expect(rgbToHex(hexToRgb('#2E6BE6'))).toBe('#2E6BE6');
    const hsl = hslToRgb({ h: 210, s: 0.7, l: 0.5 });
    const back = rgbToHsl(hsl);
    expect(Math.round(back.h)).toBe(210);
  });
});

describe('quantization / dedupe', () => {
  it('near-identical colours share a bucket', () => {
    expect(bucketKey({ r: 200, g: 60, b: 60 })).toBe(bucketKey({ r: 204, g: 62, b: 63 }));
  });
  it('clearly different colours land in different buckets', () => {
    expect(bucketKey({ r: 200, g: 60, b: 60 })).not.toBe(bucketKey({ r: 60, g: 60, b: 200 }));
  });
  it('bucket components stay within 0–15 (4096 buckets total)', () => {
    const key = bucketKey({ r: 255, g: 0, b: 128 }).split(',').map(Number);
    expect(key.every((n) => n >= 0 && n <= 15)).toBe(true);
  });
});

describe('seeded random (daily challenge determinism)', () => {
  it('same seed → same sequence', () => {
    const a = seededRandom('daily-2026-12-08');
    const b = seededRandom('daily-2026-12-08');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('different seeds diverge', () => {
    expect(seededRandom('a')()).not.toBe(seededRandom('b')());
  });
});
