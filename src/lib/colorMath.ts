import type { Rgb, Hsl } from '../types';

/* ---------- hex / rgb / hsl conversions ---------- */
export function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export function rgbToHex({ r, g, b }: Rgb): string {
  const to = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return ('#' + to(r) + to(g) + to(b)).toUpperCase();
}
export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s, l };
}
export function hslToRgb({ h, s, l }: Hsl): Rgb {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Lightened variant of a hex colour (every channel moved 45% toward white) — for sparkles/gradients. */
export function colorMixFallback(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const lift = (v: number) => Math.round(v + (255 - v) * 0.45);
  return rgbToHex({ r: lift(r), g: lift(g), b: lift(b) });
}

/* ---------- sRGB <-> OKLab (Björn Ottosson matrices) ---------- */
interface OkLab { l: number; a: number; b: number }
const srgbToLinear = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const linearToSrgb = (v: number) => {
  const c = clamp(v, 0, 1);
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(clamp(s, 0, 1) * 255);
};

export function rgbToOklab({ r, g, b }: Rgb): OkLab {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  const l = 0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B;
  const m = 0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B;
  const s = 0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B;
  const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
  return {
    l: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
  };
}
export function oklabToRgb({ l, a, b }: OkLab): Rgb {
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;
  const L = l_ ** 3, M = m_ ** 3, S = s_ ** 3;
  return {
    r: linearToSrgb(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    g: linearToSrgb(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    b: linearToSrgb(-0.0041960863 * L - 0.7034186147 * M + 1.7076147010 * S),
  };
}

/**
 * Weighted blend in OKLab space. Perceptually uniform, so mixtures stay
 * vivid/clean instead of going muddy the way naive RGB averaging does.
 * `weights` need not sum to 1 — they are normalised.
 */
export function mixWeighted(items: { rgb: Rgb; weight: number }[]): Rgb {
  const total = items.reduce((s, i) => s + i.weight, 0);
  if (total <= 0 || items.length === 0) return { r: 255, g: 255, b: 255 };
  let l = 0, a = 0, b = 0;
  for (const { rgb, weight } of items) {
    const lab = rgbToOklab(rgb);
    const w = weight / total;
    l += lab.l * w; a += lab.a * w; b += lab.b * w;
  }
  return oklabToRgb({ l, a, b });
}

/** Approximate ΔE: Euclidean distance in OKLab, scaled to a familiar 0–~100 range. */
export function deltaE(x: Rgb, y: Rgb): number {
  const p = rgbToOklab(x), q = rgbToOklab(y);
  return Math.sqrt((p.l - q.l) ** 2 + (p.a - q.a) ** 2 + (p.b - q.b) ** 2) * 100;
}
export function oklabDistance(x: Rgb, y: Rgb): number {
  const p = rgbToOklab(x), q = rgbToOklab(y);
  return Math.sqrt((p.l - q.l) ** 2 + (p.a - q.a) ** 2 + (p.b - q.b) ** 2);
}

/* ---------- quantisation / discovery dedupe ---------- */
/** 4 bits per channel → 16³ = 4096 buckets. Near-identical mixes dedupe to one discovery. */
export function bucketKey(rgb: Rgb): string {
  return `${rgb.r >> 4},${rgb.g >> 4},${rgb.b >> 4}`;
}
export function bucketCenter(key: string): Rgb {
  const [r, g, b] = key.split(',').map(Number);
  return { r: r * 16 + 8, g: g * 16 + 8, b: b * 16 + 8 };
}
export const TOTAL_BUCKETS = 4096;

/* ---------- misc helpers ---------- */
/** Relative luminance → best readable foreground (black or white). */
export function textOn(rgb: Rgb): string {
  const lum = 0.2126 * srgbToLinear(rgb.r) + 0.7152 * srgbToLinear(rgb.g) + 0.0722 * srgbToLinear(rgb.b);
  return lum > 0.45 ? '#1A1A1A' : '#FFFFFF';
}
/** Deterministic string seed (FNV-1a) → mulberry32 PRNG. Used for the daily colour. */
export function seededRandom(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  let t = h >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function shiftDateKey(key: string, days: number): string {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return todayKey(d);
}
