import type { Achievement, GameState } from '../types';

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-mix', title: 'First Mix', description: 'Mix your first colour', icon: '🎨' },
  { id: 'first-discovery', title: 'Eureka!', description: 'Discover a brand-new colour', icon: '🔍' },
  { id: 'ten-colors', title: 'Colourful Start', description: 'Discover 10 colours', icon: '🌈' },
  { id: 'fifty-colors', title: 'Half Rainbow', description: 'Discover 50 colours', icon: '🖍️' },
  { id: 'hundred-colors', title: 'Century of Colour', description: 'Discover 100 colours', icon: '💯' },
  { id: 'legendary', title: 'Legendary!', description: 'Discover a Legendary colour', icon: '👑' },
  { id: 'epic', title: 'Epic Discovery', description: 'Discover an Epic (or better) colour', icon: '💎' },
  { id: 'deep-chain', title: 'Master Blender', description: 'Reach a mix depth of 3', icon: '🌀' },
  { id: 'perfect-match', title: 'Perfect Match', description: 'Match a challenge target almost exactly', icon: '🎯' },
  { id: 'challenge-win', title: 'Challenger', description: 'Win a target challenge', icon: '🏆' },
  { id: 'streak-3', title: 'On a Roll', description: 'Keep a 3-day daily streak', icon: '🔥' },
  { id: 'streak-7', title: 'Week of Colour', description: 'Keep a 7-day daily streak', icon: '📅' },
  { id: 'combo-5', title: 'Combo ×5', description: 'Discover 5 colours in a row', icon: '⚡' },
  { id: 'collector', title: 'Palette Pro', description: 'Save 5 colours to your palette', icon: '🗂️' },
];

export function evaluateAchievements(state: GameState): string[] {
  const earned = new Set(state.unlockedAchievements);
  const has = (id: string) => earned.has(id);
  const check = (id: string, cond: boolean) => { if (cond && !has(id)) earned.add(id); };
  const maxDepth = state.discoveries.reduce((m, d) => Math.max(m, d.depth), 0);
  const hasTier = (tiers: string[]) => state.discoveries.some((d) => tiers.includes(d.tier));

  check('first-mix', state.totalMixes >= 1);
  check('first-discovery', state.discoveries.some((d) => d.depth > 0));
  check('ten-colors', state.discoveries.length >= 10);
  check('fifty-colors', state.discoveries.length >= 50);
  check('hundred-colors', state.discoveries.length >= 100);
  check('legendary', hasTier(['Legendary']));
  check('epic', hasTier(['Epic', 'Legendary']));
  check('deep-chain', maxDepth >= 3);
  check('perfect-match', state.perfectMatches >= 1);
  check('challenge-win', state.challengesWon >= 1);
  check('streak-3', state.streak >= 3);
  check('streak-7', state.streak >= 7);
  check('combo-5', state.combo >= 5);
  check('collector', state.palette.length >= 5);
  return ACHIEVEMENTS.map((a) => a.id).filter((id) => earned.has(id));
}
