import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BASE_COLORS } from '../lib/gameData';
import { bucketKey, mixWeighted, rgbToHex, rgbToHsl } from '../lib/colorMath';
import { nameColor } from '../lib/naming';
import { computeDifficulty, discoveryPoints, levelForPoints, tierForDifficulty } from '../lib/scoring';
import { evaluateAchievements } from '../lib/achievements';
import { nextStreak, scoreChallenge } from '../lib/challenges';
import { todayKey } from '../lib/colorMath';
import { playDiscovery } from '../lib/sound';
import { useLocalStorage } from './useLocalStorage';
import type { ChallengeOutcome, Discovery, GameState, Ingredient, Rgb, SavedColor } from '../types';

const COMBO_WINDOW_MS = 90_000;
let saveCounter = 0;

function seedDiscovery(base: (typeof BASE_COLORS)[number]): Discovery {
  return {
    id: bucketKey(base.rgb), name: base.name, hex: base.hex, rgb: base.rgb,
    hsl: rgbToHsl(base.rgb), tier: 'Common', points: 0, difficulty: 1,
    depth: 0, discoveredAt: 0, recipe: 'Base colour',
  };
}

export function initialState(): GameState {
  return {
    discoveries: BASE_COLORS.filter((b) => b.unlockLevel <= 1).map(seedDiscovery),
    palette: [],
    points: 0,
    combo: 0,
    lastDiscoveryAt: null,
    hints: 3,
    totalMixes: 0,
    perfectMatches: 0,
    challengesPlayed: 0,
    challengesWon: 0,
    streak: 0,
    lastDailyDate: null,
    soundOn: false,
    unlockedAchievements: [],
  };
}

export interface MixOutcome {
  isNew: boolean;
  discovery: Discovery | null;
  pointsEarned: number;
  rgb: Rgb;
  hex: string;
}

export interface HintPair {
  aId: string; aName: string; aHex: string; aRgb: Rgb; aDepth: number;
  bId: string; bName: string; bHex: string; bRgb: Rgb; bDepth: number;
}

interface GameContextValue {
  state: GameState;
  level: number;
  availableBases: typeof BASE_COLORS;
  mix: (ingredients: Ingredient[]) => MixOutcome;
  saveToPalette: (name: string, rgb: Rgb, hex: string, depth: number) => boolean;
  removeFromPalette: (id: string) => void;
  renameSavedColor: (id: string, name: string) => void;
  playChallenge: (target: Rgb, ingredients: Ingredient[], isDaily: boolean) => ChallengeOutcome;
  useHint: () => string | null;
  getHintPair: () => HintPair | null;
  toggleSound: () => void;
  reset: () => void;
  importState: (parsed: unknown) => boolean;
  /** Favourites live in a separate storage key so the v1 save format is untouched. */
  favourites: string[];
  toggleFavourite: (id: string) => void;
  lastPopup: Discovery | null;
  clearPopup: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useLocalStorage<GameState>('colormix-save-v1', initialState);
  const [favourites, setFavourites] = useLocalStorage<string[]>('colormix-favourites-v1', []);
  const [lastPopup, setLastPopup] = useState<Discovery | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const level = levelForPoints(state.points);
  const availableBases = useMemo(
    () => BASE_COLORS.filter((b) => b.unlockLevel <= level),
    [level],
  );

  /* Grant newly-unlocked base colours as Common discoveries (no points). */
  useEffect(() => {
    const missing = BASE_COLORS.filter(
      (b) => b.unlockLevel <= level && !state.discoveries.some((d) => d.id === bucketKey(b.rgb)),
    );
    if (missing.length > 0) {
      setState((s) => ({
        ...s,
        discoveries: [...s.discoveries, ...missing.map(seedDiscovery)],
      }));
    }
  }, [level, state.discoveries, setState]);

  /* Achievements are derived; sync any newly-earned ones into stored state. */
  useEffect(() => {
    const earned = evaluateAchievements(state);
    if (earned.length !== state.unlockedAchievements.length) {
      setState((s) => ({ ...s, unlockedAchievements: earned }));
    }
  }, [state, setState]);

  const mix = useCallback((ingredients: Ingredient[]): MixOutcome => {
    const s = stateRef.current;
    const rgb = mixWeighted(ingredients.map((i) => ({ rgb: i.rgb, weight: i.drops })));
    const hex = rgbToHex(rgb);
    const key = bucketKey(rgb);
    const depth = Math.max(...ingredients.map((i) => i.depth)) + 1;
    const isNew = !s.discoveries.some((d) => d.id === key);

    if (!isNew) {
      const existing = s.discoveries.find((d) => d.id === key) ?? null;
      setState({ ...s, totalMixes: s.totalMixes + 1, combo: 0 });
      return { isNew: false, discovery: existing, pointsEarned: 0, rgb, hex };
    }

    const now = Date.now();
    const combo = s.lastDiscoveryAt !== null && now - s.lastDiscoveryAt < COMBO_WINDOW_MS
      ? s.combo + 1
      : 1;
    const difficulty = computeDifficulty({
      rgb, depth, ingredientCount: ingredients.length,
      drops: ingredients.map((i) => i.drops), existing: s.discoveries,
    });
    const tier = tierForDifficulty(difficulty);
    const points = discoveryPoints(tier, difficulty, combo);
    const discovery: Discovery = {
      id: key, name: nameColor(rgb), hex, rgb, hsl: rgbToHsl(rgb),
      tier, points, difficulty, depth, discoveredAt: now,
      recipe: ingredients.map((i) => `${i.name} ×${i.drops}`).join(' + '),
    };
    setState({
      ...s,
      discoveries: [...s.discoveries, discovery],
      points: s.points + points,
      combo,
      lastDiscoveryAt: now,
      hints: Math.min(5, s.hints + 1), // discoveries replenish hints
      totalMixes: s.totalMixes + 1,
    });
    setLastPopup(discovery);
    if (s.soundOn) playDiscovery(tier === 'Legendary');
    return { isNew: true, discovery, pointsEarned: points, rgb, hex };
  }, [setState]);

  const saveToPalette = useCallback((name: string, rgb: Rgb, hex: string, depth: number): boolean => {
    const s = stateRef.current;
    if (s.palette.some((p) => bucketKey(p.rgb) === bucketKey(rgb))) return false;
    const saved: SavedColor = {
      id: `saved-${Date.now()}-${saveCounter++}`, name, hex, rgb, depth, createdAt: Date.now(),
    };
    setState({ ...s, palette: [...s.palette, saved] });
    return true;
  }, [setState]);

  const removeFromPalette = useCallback((id: string) => {
    setState((s) => ({ ...s, palette: s.palette.filter((p) => p.id !== id) }));
  }, [setState]);

  const renameSavedColor = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((s) => ({ ...s, palette: s.palette.map((p) => (p.id === id ? { ...p, name: trimmed } : p)) }));
  }, [setState]);

  const toggleFavourite = useCallback((id: string) => {
    setFavourites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }, [setFavourites]);

  const importState = useCallback((parsed: unknown): boolean => {
    if (!parsed || typeof parsed !== 'object') return false;
    const candidate = parsed as Partial<GameState>;
    if (!Array.isArray(candidate.discoveries) || !candidate.discoveries.every(
      (d) => d && typeof d.id === 'string' && typeof d.hex === 'string',
    )) return false;
    // Merge over defaults so older/partial saves gain any missing fields safely.
    setState({ ...initialState(), ...candidate, palette: Array.isArray(candidate.palette) ? candidate.palette : [] });
    setLastPopup(null);
    return true;
  }, [setState]);

  const playChallenge = useCallback((target: Rgb, ingredients: Ingredient[], isDaily: boolean): ChallengeOutcome => {
    const s = stateRef.current;
    const outcome = scoreChallenge(target, ingredients);
    const dateKey = todayKey();
    const alreadyDidDaily = s.lastDailyDate === dateKey;
    setState({
      ...s,
      points: s.points + outcome.points,
      challengesPlayed: s.challengesPlayed + 1,
      challengesWon: s.challengesWon + (outcome.won ? 1 : 0),
      perfectMatches: s.perfectMatches + (outcome.perfect ? 1 : 0),
      streak: isDaily ? nextStreak(s.lastDailyDate, s.streak, dateKey) : s.streak,
      lastDailyDate: isDaily ? dateKey : s.lastDailyDate,
    });
    void alreadyDidDaily;
    return outcome;
  }, [setState]);

  const getHintPair = useCallback((): HintPair | null => {
    const s = stateRef.current;
    if (s.hints <= 0) return null;
    const available = [
      ...availableBases.map((b) => ({ id: b.id, name: b.name, rgb: b.rgb, depth: b.depth })),
      ...s.palette.map((p) => ({ id: p.id, name: p.name, rgb: p.rgb, depth: p.depth })),
    ];
    const discovered = new Set(s.discoveries.map((d) => d.id));
    const offset = s.totalMixes + s.discoveries.length;
    // rotating scan so consecutive hints differ
    for (let attempt = 0; attempt < available.length * available.length; attempt++) {
      const i = (offset + attempt) % available.length;
      const j = (attempt * 7 + 3) % available.length;
      if (i === j) continue;
      const mixed = mixWeighted([
        { rgb: available[i].rgb, weight: 1 },
        { rgb: available[j].rgb, weight: 1 },
      ]);
      if (!discovered.has(bucketKey(mixed))) {
        setState({ ...s, hints: s.hints - 1 });
        return {
          aId: available[i].id, aName: available[i].name, aHex: rgbToHex(available[i].rgb), aRgb: available[i].rgb, aDepth: available[i].depth,
          bId: available[j].id, bName: available[j].name, bHex: rgbToHex(available[j].rgb), bRgb: available[j].rgb, bDepth: available[j].depth,
        };
      }
    }
    return null;
  }, [availableBases, setState]);

  const useHint = useCallback((): string | null => {
    const pair = getHintPair();
    if (pair) return `Try mixing ${pair.aName} + ${pair.bName} equally — that region is still undiscovered.`;
    return stateRef.current.hints <= 0 ? null : 'You have discovered every simple pair already — try chaining your saved colours!';
  }, [getHintPair]);

  const toggleSound = useCallback(() => setState((s) => ({ ...s, soundOn: !s.soundOn })), [setState]);
  const reset = useCallback(() => { setState(initialState()); setLastPopup(null); }, [setState]);

  const value = useMemo<GameContextValue>(() => ({
    state, level, availableBases, mix, saveToPalette, removeFromPalette, renameSavedColor,
    playChallenge, useHint, getHintPair, toggleSound, reset, importState,
    favourites, toggleFavourite, lastPopup,
    clearPopup: () => setLastPopup(null),
  }), [state, level, availableBases, mix, saveToPalette, removeFromPalette, renameSavedColor, playChallenge, useHint, getHintPair, toggleSound, reset, importState, favourites, toggleFavourite, lastPopup]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside <GameProvider>');
  return ctx;
}
