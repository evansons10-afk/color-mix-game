import { useMemo, useState } from 'react';
import Swatch from './Swatch';
import { useGame } from '../hooks/useGameState';
import { ingredientFromBase } from '../lib/gameData';
import { mixWeighted, rgbToHex, textOn } from '../lib/colorMath';
import { nameColor } from '../lib/naming';
import { suggestHintPair } from '../lib/gameData';
import { bucketKey } from '../lib/colorMath';
import type { Ingredient } from '../types';

interface Props {
  ingredients: Ingredient[];
  setIngredients: (updater: (prev: Ingredient[]) => Ingredient[]) => void;
  status: { text: string; kind: 'good' | 'warn' | '' };
  setStatus: (s: { text: string; kind: 'good' | 'warn' | '' }) => void;
}

export default function MixView({ ingredients, setIngredients, status, setStatus }: Props) {
  const { state, availableBases, level, mix, saveToPalette, removeFromPalette, useHint } = useGame();
  const [dragOver, setDragOver] = useState(false);
  const [savedNote, setSavedNote] = useState('');
  const [hintText, setHintText] = useState('');

  const previewRgb = useMemo(
    () => (ingredients.length ? mixWeighted(ingredients.map((i) => ({ rgb: i.rgb, weight: i.drops }))) : null),
    [ingredients],
  );
  const previewHex = previewRgb ? rgbToHex(previewRgb) : '';
  const previewName = previewRgb ? nameColor(previewRgb) : '';

  const addIngredient = (ing: Omit<Ingredient, 'drops'>) => {
    setIngredients((prev) => {
      const existing = prev.find((p) => p.id === ing.id);
      if (existing) {
        return prev.map((p) => (p.id === ing.id ? { ...p, drops: Math.min(10, p.drops + 1) } : p));
      }
      if (prev.length >= 4) {
        setStatus({ text: 'The bowl holds at most 4 colours. Remove one first.', kind: 'warn' });
        return prev;
      }
      return [...prev, { ...ing, drops: 1 }];
    });
    setStatus({ text: '', kind: '' });
  };

  const setDrops = (id: string, drops: number) =>
    setIngredients((prev) => prev.map((p) => (p.id === id ? { ...p, drops: Math.min(10, Math.max(1, drops)) } : p)));
  const removeIngredient = (id: string) =>
    setIngredients((prev) => prev.filter((p) => p.id !== id));

  const findById = (id: string): Ingredient | null => {
    const b = availableBases.find((x) => x.id === id);
    if (b) return ingredientFromBase(b);
    const saved = state.palette.find((p) => p.id === id);
    if (saved) return { id: saved.id, name: saved.name, hex: saved.hex, rgb: saved.rgb, depth: saved.depth, drops: 1 };
    return null;
  };

  const allAvailable = useMemo(
    () => [
      ...availableBases.map((b) => ({ id: b.id, name: b.name, rgb: b.rgb })),
      ...state.palette.map((p) => ({ id: p.id, name: p.name, rgb: p.rgb })),
    ],
    [availableBases, state.palette],
  );

  const handleMix = () => {
    if (ingredients.length < 2) return;
    const outcome = mix(ingredients);
    if (outcome.isNew) {
      setStatus({ text: `✨ New colour discovered: ${outcome.discovery?.name ?? ''} (+${outcome.pointsEarned} pts)`, kind: 'good' });
    } else {
      setStatus({ text: `Already discovered: ${outcome.discovery?.name ?? outcome.hex}. Try different ratios!`, kind: 'warn' });
    }
  };

  const handleSave = () => {
    if (!previewRgb) return;
    const depth = Math.max(...ingredients.map((i) => i.depth)) + 1;
    const ok = saveToPalette(previewName, previewRgb, previewHex, depth);
    setSavedNote(ok ? `Saved “${previewName}” to your palette — reuse it as an ingredient.` : 'That colour is already in your palette.');
  };

  const handleHint = () => {
    if (state.hints <= 0) { setHintText('No hints left — discover a new colour to earn one.'); return; }
    const discovered = new Set(state.discoveries.map((d) => d.id));
    const pair = suggestHintPair(allAvailable, discovered, bucketKey, (a, b) =>
      mixWeighted([{ rgb: a, weight: 1 }, { rgb: b, weight: 1 }]), state.totalMixes + state.discoveries.length);
    if (pair) {
      useHint();
      setHintText(`💡 Try mixing ${pair[0]} + ${pair[1]} equally — that region is still undiscovered.`);
    } else {
      setHintText('Every simple pair is discovered — chain your saved colours for deeper mixes!');
    }
  };

  return (
    <div className="mix-layout">
      <section className="panel" aria-labelledby="tray-heading">
        <h2 id="tray-heading" className="tray-label">Colour tray</h2>
        <p className="muted" style={{ marginTop: 0 }}>Tap or drag colours into the bowl. Tap again to add another drop.</p>
        <div className="tray" aria-label="Base colours">
          {availableBases.map((b) => (
            <Swatch key={b.id} name={b.name} hex={b.hex} rgb={b.rgb} draggableId={b.id}
              onClick={() => addIngredient(ingredientFromBase(b))} />
          ))}
        </div>

        <h3 className="tray-label" style={{ marginTop: 18 }}>Your palette (saved mixes)</h3>
        {state.palette.length === 0 ? (
          <p className="muted">Nothing saved yet — mix something you like and press “Save to palette”.</p>
        ) : (
          <div className="tray" aria-label="Saved palette colours">
            {state.palette.map((p) => (
              <span key={p.id} className="row" style={{ gap: 2 }}>
                <Swatch name={p.name} hex={p.hex} rgb={p.rgb} draggableId={p.id}
                  onClick={() => addIngredient({ id: p.id, name: p.name, hex: p.hex, rgb: p.rgb, depth: p.depth })} />
                <button type="button" className="copy-btn" onClick={() => removeFromPalette(p.id)}
                  aria-label={`Remove ${p.name} from palette`}>✕</button>
              </span>
            ))}
          </div>
        )}

        <div className="row spread" style={{ marginTop: 18 }}>
          <span className="muted">Level {level} unlocks more base colours.</span>
          <button type="button" className="btn btn-small" onClick={handleHint}>
            💡 Hint ({state.hints} left)
          </button>
        </div>
        {hintText && <p className="hint-box" role="status">{hintText}</p>}
      </section>

      <section className="panel" aria-labelledby="bowl-heading">
        <h2 id="bowl-heading" className="tray-label">Mixing bowl</h2>
        <div
          className={`bowl ${dragOver ? 'drag-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault(); setDragOver(false);
            const id = e.dataTransfer.getData('text/plain');
            const ing = findById(id);
            if (ing) addIngredient(ing);
          }}
          aria-label="Mixing bowl"
        >
          <div>
            <div
              className="bowl-preview"
              style={{ background: previewRgb ? previewHex : 'var(--surface)' }}
              role="img"
              aria-label={previewRgb ? `Preview: ${previewName}, ${previewHex}` : 'Empty bowl, no preview yet'}
            />
            {previewRgb ? (
              <div>
                <strong>{previewName}</strong> <span className="muted">{previewHex}</span>
                <div className="muted">Live preview — adjusts as you change drops.</div>
              </div>
            ) : (
              <p className="muted">Add at least 2 colours to start mixing.</p>
            )}
          </div>
        </div>

        {ingredients.map((ing) => (
          <div key={ing.id} className="ingredient-row">
            <span className="dot" style={{ background: ing.hex }} aria-hidden="true" />
            <div>
              <label htmlFor={`drops-${ing.id}`} style={{ fontWeight: 700, fontSize: '.9rem' }}>
                {ing.name} <span className="muted">({ing.hex})</span>
              </label>
              <input
                id={`drops-${ing.id}`} type="range" min={1} max={10} step={1}
                value={ing.drops} onChange={(e) => setDrops(ing.id, Number(e.target.value))}
                aria-label={`Drops of ${ing.name}, currently ${ing.drops} of 10`}
              />
            </div>
            <div className="stepper">
              <span className="drops-label">{ing.drops} drop{ing.drops === 1 ? '' : 's'}</span>
              <button type="button" onClick={() => setDrops(ing.id, ing.drops - 1)} aria-label={`Fewer drops of ${ing.name}`}>−</button>
              <button type="button" onClick={() => setDrops(ing.id, ing.drops + 1)} aria-label={`More drops of ${ing.name}`}>+</button>
              <button type="button" onClick={() => removeIngredient(ing.id)} aria-label={`Remove ${ing.name} from bowl`}>✕</button>
            </div>
          </div>
        ))}

        <p className="status" role="status" data-kind={status.kind}>
          <span className={status.kind === 'good' ? 'status good' : status.kind === 'warn' ? 'status warn' : ''}>{status.text}</span>
        </p>

        <div className="row" style={{ marginTop: 4 }}>
          <button type="button" className="btn btn-primary" disabled={ingredients.length < 2} onClick={handleMix}>
            🥣 Mix!
          </button>
          <button type="button" className="btn" disabled={!previewRgb} onClick={handleSave}>
            Save to palette
          </button>
          <button type="button" className="btn btn-small" onClick={() => setIngredients(() => [])}>
            Clear bowl
          </button>
        </div>
        {savedNote && <p className="muted" role="status">{savedNote}</p>}
        {previewRgb && (
          <p className="muted">
            Depth {Math.max(...ingredients.map((i) => i.depth)) + 1} mix · text on preview:{' '}
            <span style={{ background: previewHex, color: textOn(previewRgb), padding: '1px 6px', borderRadius: 6, fontWeight: 700 }}>
              Aa {previewHex}
            </span>
          </p>
        )}
      </section>
    </div>
  );
}
