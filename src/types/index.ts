export interface Rgb { r: number; g: number; b: number }
export interface Hsl { h: number; s: number; l: number }

export type Tier = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
export const TIERS: Tier[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

export interface Ingredient {
  /** stable id: base id or saved palette id */
  id: string;
  name: string;
  hex: string;
  rgb: Rgb;
  /** 0 = base colour, 1 = first mix, 2 = mix of a mix, … */
  depth: number;
  drops: number; // 1–10
}

export interface Discovery {
  id: string; // quantization bucket key
  name: string;
  hex: string;
  rgb: Rgb;
  hsl: Hsl;
  tier: Tier;
  points: number;
  difficulty: number; // 0–100
  depth: number;
  discoveredAt: number;
  /** human-readable recipe, e.g. "Red ×2 + Yellow ×1" */
  recipe: string;
}

export interface SavedColor {
  id: string;
  name: string;
  hex: string;
  rgb: Rgb;
  depth: number;
  createdAt: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface GameState {
  discoveries: Discovery[];
  palette: SavedColor[];
  points: number;
  combo: number;
  lastDiscoveryAt: number | null;
  hints: number;
  totalMixes: number;
  perfectMatches: number;
  challengesPlayed: number;
  challengesWon: number;
  streak: number;
  lastDailyDate: string | null; // YYYY-MM-DD of last completed daily
  soundOn: boolean;
  unlockedAchievements: string[];
}

export type Tab = 'mix' | 'codex' | 'challenges' | 'achievements';

export interface MixResult {
  rgb: Rgb;
  hex: string;
  bucketKey: string;
  depth: number;
}

export interface ChallengeOutcome {
  points: number;
  deltaE: number;
  perfect: boolean;
  won: boolean;
}
