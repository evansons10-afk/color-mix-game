# 🎨 Colour Mix — a colour-mixing discovery game

Mix base colours in a bowl, discover new shades, fill your Codex, and chase
the rarer corners of the 4,096-bucket colour space.

**Stack:** React 18 + TypeScript (strict) + Vite · plain CSS (variables, one
stylesheet — no UI/animation libraries) · Context/useReducer-style hooks store
persisted to `localStorage`. No runtime dependencies beyond React.

## Run

```bash
npm install
npm run dev      # dev server
npm test         # Vitest unit tests (mixing, quantisation, scoring, naming, daily seed)
npm run build    # typecheck + production build (dist/)
npm run preview  # preview the production build
```

## How to play

1. **Mix tab** — tap or drag 2–4 colours into the bowl, set drops (1–10) with
   sliders or steppers, watch the live preview, press **Mix!**. Save any mix
   to your palette and reuse it as an ingredient to chain deeper colours.
2. **Codex tab** — every discovery, filterable by tier, sortable by date /
   points / hue, with hex/RGB/HSL and one-click copy. Export your palette as
   CSS variables, JSON, or a PNG swatch sheet. A hue wheel shows how much of
   the colour space you've explored.
3. **Challenges tab** — match a target colour (score = accuracy ΔE minus a
   per-drop cost), plus a seeded **Daily Challenge** (same target for everyone
   each day) with a streak counter.
4. **Achievements** — 14 unlocks from *First Mix* to *Legendary* and
   *7-day streak*.

Points raise your level; levels 2–5 unlock green, orange, pink and gold base
colours. Rapid consecutive discoveries build a combo multiplier (up to ×3).
Hints (earned by discovering) suggest an undiscovered pair. Sound is optional
and off by default (Web Audio blips, no files). Progress resets only via the
confirmed Reset dialog.

## Mixing & discovery engine

- Blending is a **weighted average in OKLab** space, so mixes stay clean
  instead of going muddy like naive RGB averaging.
- Results are **quantized to 4 bits per channel (16³ = 4,096 buckets)**;
  mixing into an already-discovered bucket counts as that colour, not a new one.
- New colours are auto-named by nearest match in a built-in CSS colour list,
  with a generated descriptor (*Dusky, Electric, Midnight…*) when not exact.

## Scoring & difficulty tiers

Difficulty (0–100) is the sum of four components (`src/lib/scoring.ts`):

| Component | Max | Idea |
| --- | --- | --- |
| Mix depth | 30 | Generations from base colours (capped at 4). Chained mixes are harder. |
| Rarity | 30 | OKLab distance to the nearest already-discovered bucket centre. |
| Precision | 20 | More ingredients + a dominant ratio ⇒ a narrower window produces it. |
| Extremes | 20 | High saturation and/or very light/dark colours. |

Tiers: **Common** <25 (10 pts) · **Uncommon** 25–44 (25) · **Rare** 45–64 (60) ·
**Epic** 65–81 (150) · **Legendary** 82+ (400). Awarded points =
`tierBase × (0.5 + difficulty/100) × comboMultiplier`, where the combo
multiplier is `1 + 0.25 × (combo − 1)`, capped at ×3 for discoveries made
within 90 s of each other. Base colours themselves are seeded as Common
discoveries worth 0 points.

## v1.1 UI upgrade

Hero mixing bowl with live OKLab liquid preview, drag-or-tap tray (Pointer
Events), undo/redo and keyboard shortcuts (`Space` mix, `Backspace` undo,
`C` clear, `1–9` add, `?` help), toasts, level-up celebrations, a Settings
menu (sound, colour-blind name+hex labels, progress export/import JSON,
type-`RESET` guarded reset), Codex search/favourites/detail drawer with
OKLab values, live ΔE challenge meter, and a 3-step onboarding tour. The
`colormix-save-v1` format is unchanged — old saves load as-is. Details:
[`docs/UI_UPGRADE.md`](docs/UI_UPGRADE.md).

## Structure

```
src/
  components/  MixView, Codex, Challenges, AchievementsPanel, HueWheel,
               DiscoveryPopup, Swatch, ThemeToggle
  hooks/       useGameState (Context store), useTheme, useLocalStorage
  lib/         colorMath (OKLab, quantize), naming, scoring,
               challenges (seeded daily), achievements, gameData, sound
  types/       Colour, Discovery, Tier, GameState…
  App.tsx, main.tsx, styles.css
```

Accessibility: neutral UI chrome with WCAG-AA text in both themes (system
preference by default, persisted toggle), `prefers-reduced-motion` support,
full keyboard access, and every swatch labelled with its colour name — never
colour alone. All animations are CSS transforms/opacities only.
