# UI Upgrade — plan, changelog & manual test checklist

## Plan: files changed and why

| File | Change | Why |
| --- | --- | --- |
| `src/styles.css` | Rewritten around a design-token system (colour/spacing/radius/shadow/motion vars), deeper gradient background with a `--bowl-glow` tint, glassy layered cards, glossy paint-drop swatches, hero pot/liquid/waves, toasts, menus, drawer, onboarding, sticky mobile action bar, fluid 1240px container. All keyframes use transform/opacity only; `prefers-reduced-motion` collapses animation to near-instant fades. | Fixes flat grey look, dead bowl, tiny static swatches; 360px + wide-screen layout. |
| `src/components/MixView.tsx` | Hero bowl (liquid fill = live OKLab preview, drop dots with fall-in + ripple, ratio preview chip, "close to X" hint), Pointer-Events drag with ghost + magnetic bowl highlight and tap fallback, undo/redo, keyboard shortcuts (`Space` mix, `Backspace` undo, `C` clear, `1–9` add, `?` help), fly-to-palette save animation, pulsing hint pair, palette rename/favourite/remove-with-undo-toast, haptics, drop/mix sounds. | Game feel: every action gives feedback; full keyboard play. |
| `src/components/Swatch.tsx` | Glossy tactile paint drop (shine highlight, inset shading), locked silhouette + "Unlocks at Lv N", optional always-on name+hex labels (colour-blind mode), hotkey badges. Native HTML5 drag removed in favour of Pointer Events; `aria-label`s unchanged. | Swatches become paint drops; accessibility retained/strengthened. |
| `src/components/Codex.tsx` | Search (name/hex/recipe), sort incl. name, favourites filter, progress ring (`N / 4096`), undiscovered hue silhouettes, detail drawer with recipe + HEX/RGB/HSL/OKLab values and per-format copy buttons. | Codex as a collectible gallery. |
| `src/components/Challenges.tsx` | Live ΔE accuracy meter with % and ★★★ stars, daily countdown to midnight, streak reward milestones, success pop / fail shake (transform-only). | Challenges feel responsive and readable. |
| `src/components/AchievementsPanel.tsx` | Per-achievement progress bars (new pure helper `achievementProgress`), shine on unlocked, unlock dates when known. | Progress is visible, not binary. |
| `src/components/DiscoveryPopup.tsx` | Confetti now bursts in the discovered colour (+ white/gold), banner shows name/hex/recipe, `+XP · +pts`, “View in Codex” deep-link. | Celebration matches the discovery. |
| `src/components/Toasts.tsx` *(new)* | Toast queue (max 3, auto-dismiss) with optional action buttons (used for palette-remove Undo) and shine sweep. | Non-blocking feedback system. |
| `src/components/SettingsMenu.tsx` *(new)* | ⚙️ menu: sound toggle, colour-blind labels, shortcuts, **export/import progress JSON**, Reset guarded by typing `RESET`. Replaces the exposed Reset/mute header buttons. Import merges over defaults so older saves stay valid. | Header decluttered; reset can't be fat-fingered. |
| `src/components/Onboarding.tsx` *(new)* | 3-step skippable first-run tour (tray → bowl → Mix), persisted dismissal. | Teaches the loop in seconds. |
| `src/components/LevelUpModal.tsx` *(new)* | Level-up celebration revealing newly unlocked base colours with staggered pop. | Progression moment. |
| `src/components/ShortcutsOverlay.tsx` *(new)* | Shared `?` shortcuts dialog (also used from Mix). | Discoverability. |
| `src/App.tsx` | Compact responsive header (animated points count-up, flame sized by streak, smooth level bar), Settings menu wiring, level-up watcher, achievement toasts + unlock-date stamping (only for genuinely new unlocks), colour-blind pref, Codex deep-link focus, tab cross-fade via keyed `<main>`. | Shell, feedback orchestration. |
| `src/hooks/useGameState.tsx` | Additive only: `renameSavedColor`, `getHintPair` (returns the pair so UI can pulse swatches), `importState`, favourites in a **separate** `colormix-favourites-v1` key. The `colormix-save-v1` shape is unchanged. | Palette extras without breaking old saves. |
| `src/lib/sound.ts` | Added `playDrop`, `playMix`, `playLevelUp`, `playError` (Web Audio, no files; still gated by the persisted sound toggle). | Tactile audio feedback. |
| `src/lib/achievements.ts` | Added pure `achievementProgress()` helper for progress bars. | UI data without touching evaluation logic. |
| `src/lib/colorMath.ts` | Added `colorMixFallback()` (lightened hex) for confetti/sparkle palettes. Mixing/quantisation untouched. | Discovery-coloured celebration. |
| `docs/UI_UPGRADE.md`, `README.md` | This plan/changelog/checklist; README gains an upgrade + shortcuts section. | Deliverable documentation. |

### Behaviour changes to be aware of
- HTML5 drag-and-drop replaced by **Pointer Events** drag (mouse + touch) with the original tap-to-add intact; keyboard flow unchanged.
- **Reset moved** into ⚙️ Settings and now requires typing `RESET`; sound toggle also lives in Settings (still persisted in the save).
- Favourites and unlock dates are stored under **new keys** (`colormix-favourites-v1`, `colormix-achievement-dates-v1`); deleting the v1 save key still resets the game.
- Existing players see the 3-step onboarding **once** (skippable), since dismissal is a new key.
- Bundle grew ~63 KB → ~75 KB gzipped (still well under 150 KB); CSS is the bulk of the growth.

## Changelog (v1.1.0)
- Design-token system, ambient bowl-tinted glow, glassy layered cards, serif display headings, fluid layout (1240px, sticky mobile action bar).
- Hero mixing bowl: liquid OKLab preview, waves, ripples, falling drop dots, ratio chip, close-to hint, 700ms swirl + result pop, duplicate → Codex deep-link.
- Pointer-Events dragging with lift/magnetic highlight; tap pop + floating “+1 drop”; undo/redo; full keyboard shortcuts + `?` overlay.
- Settings menu (sound, colour-blind labels, export/import JSON, typed-RESET reset); toast queue; achievement popups; level-up modal; points count-up; streak flame scaling.
- Codex: search, favourites, progress ring, silhouettes, detail drawer (HEX/RGB/HSL/OKLab).
- Challenges: live accuracy meter + stars, daily countdown, success/fail animation.
- Onboarding tour; haptics (`navigator.vibrate`); extra Web-Audio sounds.

## Manual test checklist
- [ ] **Mixing**: add 2+ colours → liquid fills and recolours live; mix → swirl ~700ms → result pops; new colour shows popup (+XP/+pts, confetti in that colour); re-mix same → “You’ve found this one” + View in Codex works (Codex opens with that colour’s drawer).
- [ ] **Drag/touch**: drag a tray swatch → ghost lifts, bowl highlights magnetically, release inside adds it; release outside cancels; quick tap adds (+1 drop label, pop). Palette swatches drag too.
- [ ] **Undo/redo & shortcuts**: `1`–`9` add, `Space` mixes (when focus is not on a button), `Backspace` undo, `C` clear, `?` opens help, `Esc` closes. Buttons still work with Tab+Enter.
- [ ] **Save/load of an old save**: load a pre-upgrade `colormix-save-v1` → discoveries/points/palette/streak intact; Settings → Export downloads JSON; Reset (type RESET) → fresh state; Import that JSON → restored.
- [ ] **Reduced motion** (OS setting on): confetti hidden, waves/swirl/shake collapse to instant fades, points count-up is instant, onboarding/pages still fully usable.
- [ ] **Keyboard-only play**: Tab through tray → bowl sliders → Mix with visible focus rings; every swatch announces name + hex; drop dots are buttons ("Remove one drop of …").
- [ ] **360px mobile**: no horizontal scroll; header compacts; Mix/Save/Clear sit in a sticky bottom bar; tap targets ≥44px; drag works with a finger (tap fallback also works).
- [ ] **Codex**: search by name/hex narrows grid; sort name/hue/points reorders; ★ favourite + filter; card opens drawer with recipe + OKLab + copy buttons; undiscovered hues show “?” silhouettes.
- [ ] **Challenges**: meter/stars move as drops change; daily countdown ticks to midnight; submit plays pop (win) or shake (miss); streak flame grows in header.
- [ ] **Achievements/Level-up**: unlock shows toast + shine in Achievements tab with date; crossing a level threshold shows the modal revealing the new base colour.
- [ ] **Palette**: rename inline ✎, ★ favourite, ✕ remove → toast Undo restores; Save flies the swatch into the palette.
- [ ] **Settings**: sound toggle persists across reload (and still off by default); colour-blind labels show name+hex on every swatch; theme toggle follows system on first run.
