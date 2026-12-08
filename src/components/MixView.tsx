import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import Swatch from './Swatch';
import { useGame } from '../hooks/useGameState';
import type { HintPair } from '../hooks/useGameState';
import { useToasts } from './Toasts';
import { ingredientFromBase } from '../lib/gameData';
import { bucketKey, deltaE, mixWeighted, rgbToHex } from '../lib/colorMath';
import { nameColor } from '../lib/naming';
import { playDrop, playMix, playError } from '../lib/sound';
import type { Ingredient } from '../types';

type OmitDrops = Omit<Ingredient, 'drops'>;
interface Status { text: string; kind: 'good' | 'warn' | '' }
interface FloatLabel { id: number; x: number; y: number; text: string }
interface FlyGhost { hex: string; fromX: number; fromY: number; dx: number; dy: number }

const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* unsupported */ } };
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const cloneIngredients = (list: Ingredient[]) => list.map((i) => ({ ...i }));

interface DragSwatchProps {
  data: OmitDrops;
  hotkey?: string;
  showLabels?: boolean;
  bowlRef: React.RefObject<HTMLDivElement | null>;
  onTap: (data: OmitDrops, x: number, y: number) => void;
  onDragHover: (over: boolean) => void;
  onMoved: (data: OmitDrops) => void;
}

/** Pointer-Events drag (mouse + touch) with tap-to-add fallback. Keyboard users tap via the button. */
function DragSwatch({ data, hotkey, showLabels, bowlRef, onTap, onDragHover, onMoved }: DragSwatchProps) {
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ startX: number; startY: number; moved: boolean; suppressUntil: number }>({
    startX: 0, startY: 0, moved: false, suppressUntil: 0,
  });

  const overBowl = (x: number, y: number) => {
    const rect = bowlRef.current?.getBoundingClientRect();
    return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    drag.current = { startX: e.clientX, startY: e.clientY, moved: false, suppressUntil: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 9) d.moved = true;
    if (d.moved) {
      setGhost({ x: e.clientX, y: e.clientY });
      onDragHover(overBowl(e.clientX, e.clientY));
    }
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    const wasMoved = d.moved && !cancelled;
    if (wasMoved) {
      d.suppressUntil = Date.now() + 350;
      if (overBowl(e.clientX, e.clientY)) onMoved(data);
      onDragHover(false);
    }
    setGhost(null);
  };

  return (
    <div
      className="drag-wrap"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
      onClickCapture={(e) => {
        if (Date.now() < drag.current.suppressUntil) { e.stopPropagation(); e.preventDefault(); }
      }}
    >
      <Swatch
        name={data.name}
        hex={data.hex}
        rgb={data.rgb}
        hotkey={hotkey}
        showLabels={showLabels}
        onClick={(e) => onTap(data, e.clientX ?? 0, e.clientY ?? 0)}
      />
      {ghost && (
        <span className="drag-ghost" style={{ left: ghost.x, top: ghost.y, background: data.hex }} aria-hidden="true" />
      )}
    </div>
  );
}

interface Props {
  ingredients: Ingredient[];
  setIngredients: (updater: (prev: Ingredient[]) => Ingredient[]) => void;
  status: Status;
  setStatus: (s: Status) => void;
  colorBlind?: boolean;
  onGoCodex?: (discoveryId: string) => void;
}

export default function MixView({ ingredients, setIngredients, status, setStatus, colorBlind, onGoCodex }: Props) {
  const { state, availableBases, level, mix, saveToPalette, removeFromPalette, renameSavedColor, getHintPair, favourites, toggleFavourite } = useGame();
  const { pushToast } = useToasts();
  const [dragOver, setDragOver] = useState(false);
  const [swirling, setSwirling] = useState(false);
  const [resultPopKey, setResultPopKey] = useState(0);
  const [rippleKey, setRippleKey] = useState(0);
  const [savedNote, setSavedNote] = useState('');
  const [hintPair, setHintPair] = useState<HintPair | null>(null);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [popId, setPopId] = useState<string | null>(null);
  const [floats, setFloats] = useState<FloatLabel[]>([]);
  const [fly, setFly] = useState<FlyGhost | null>(null);
  const [flyGo, setFlyGo] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [historyVersion, setHistoryVersion] = useState(0);

  const bowlRef = useRef<HTMLDivElement | null>(null);
  const paletteRef = useRef<HTMLDivElement | null>(null);
  const undoStack = useRef<Ingredient[][]>([]);
  const redoStack = useRef<Ingredient[][]>([]);
  const floatCounter = useRef(0);

  const previewRgb = useMemo(
    () => (ingredients.length ? mixWeighted(ingredients.map((i) => ({ rgb: i.rgb, weight: i.drops }))) : null),
    [ingredients],
  );
  const previewHex = previewRgb ? rgbToHex(previewRgb) : '';
  const previewName = previewRgb ? nameColor(previewRgb) : '';
  const totalDrops = ingredients.reduce((s, i) => s + i.drops, 0);
  const ratioText = ingredients.map((i) => `${i.drops} ${i.name}`).join(' : ');

  /* Ambient glow behind the page tints toward the colour in the bowl. */
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bowl-glow', previewRgb ? previewHex + '40' : 'transparent');
    return () => { root.style.setProperty('--bowl-glow', 'transparent'); };
  }, [previewRgb, previewHex]);

  /* Fly-to-palette ghost animation trigger. */
  useEffect(() => {
    if (!fly) return;
    const raf = requestAnimationFrame(() => setFlyGo(true));
    const timer = setTimeout(() => { setFly(null); setFlyGo(false); }, 850);
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [fly]);

  const applyIngredients = useCallback((updater: (prev: Ingredient[]) => Ingredient[]) => {
    setIngredients((prev) => {
      const next = updater(prev);
      if (next !== prev) {
        undoStack.current.push(cloneIngredients(prev));
        if (undoStack.current.length > 40) undoStack.current.shift();
        redoStack.current = [];
      }
      return next;
    });
    setHistoryVersion((v) => v + 1);
  }, [setIngredients]);

  const undo = useCallback(() => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    redoStack.current.push(cloneIngredients(ingredients));
    setIngredients(() => prev);
    setHistoryVersion((v) => v + 1);
    buzz(8);
  }, [ingredients, setIngredients]);

  const redo = useCallback(() => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(cloneIngredients(ingredients));
    setIngredients(() => next);
    setHistoryVersion((v) => v + 1);
    buzz(8);
  }, [ingredients, setIngredients]);

  const addIngredient = useCallback((ing: OmitDrops, point?: { x: number; y: number }) => {
    let added = false;
    applyIngredients((prev) => {
      const existing = prev.find((p) => p.id === ing.id);
      if (existing) {
        added = true;
        return prev.map((p) => (p.id === ing.id ? { ...p, drops: Math.min(10, p.drops + 1) } : p));
      }
      if (prev.length >= 4) return prev;
      added = true;
      return [...prev, { ...ing, drops: 1 }];
    });
    if (!added) {
      setStatus({ text: 'The bowl holds at most 4 colours. Remove one first.', kind: 'warn' });
      if (state.soundOn) playError();
      return;
    }
    setRippleKey((k) => k + 1);
    setDuplicateId(null);
    setStatus({ text: '', kind: '' });
    setPopId(ing.id);
    setTimeout(() => setPopId(null), 320);
    if (state.soundOn) playDrop(totalDrops + 1);
    buzz(12);
    if (point && point.x > 0) {
      const id = ++floatCounter.current;
      setFloats((f) => [...f.slice(-3), { id, x: point.x, y: point.y - 10, text: '+1 drop' }]);
      setTimeout(() => setFloats((f) => f.filter((fl) => fl.id !== id)), 820);
    }
  }, [applyIngredients, setStatus, state.soundOn, totalDrops]);

  const setDrops = (id: string, dropsRaw: number) => {
    const drops = Math.min(10, Math.max(0, dropsRaw));
    applyIngredients((prev) => (drops === 0
      ? prev.filter((p) => p.id !== id)
      : prev.map((p) => (p.id === id ? { ...p, drops } : p))));
  };

  const allAvailable: OmitDrops[] = useMemo(() => [
    ...availableBases.map((b) => ({ id: b.id, name: b.name, hex: b.hex, rgb: b.rgb, depth: b.depth })),
    ...state.palette.map((p) => ({ id: p.id, name: p.name, hex: p.hex, rgb: p.rgb, depth: p.depth })),
  ], [availableBases, state.palette]);

  const handleMix = useCallback(() => {
    if (ingredients.length < 2 || swirling) return;
    if (state.soundOn) playMix();
    setSwirling(true);
    const delay = reducedMotion() ? 60 : 700;
    window.setTimeout(() => {
      setSwirling(false);
      setResultPopKey((k) => k + 1);
      const outcome = mix(ingredients);
      if (outcome.isNew) {
        setDuplicateId(null);
        setStatus({ text: `✨ New colour discovered: ${outcome.discovery?.name ?? ''} (+${outcome.pointsEarned} pts)`, kind: 'good' });
        buzz([15, 40, 15]);
      } else {
        setDuplicateId(outcome.discovery?.id ?? null);
        setStatus({ text: `You've found this one: ${outcome.discovery?.name ?? outcome.hex}. Try different ratios!`, kind: 'warn' });
        if (state.soundOn) playError();
        buzz(25);
      }
    }, delay);
  }, [ingredients, mix, setStatus, state.soundOn, swirling]);

  /* Keyboard shortcuts: Space/Enter = Mix (when not on a control), Backspace = undo, C = clear, 1–9 = add, ? = help. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const inField = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable;
      if (shortcutsOpen) {
        if (e.key === 'Escape') setShortcutsOpen(false);
        return;
      }
      if (inField || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '?') { setShortcutsOpen(true); return; }
      if (e.key === 'Backspace') { e.preventDefault(); undo(); return; }
      if (/^[1-9]$/.test(e.key)) {
        const ing = allAvailable[Number(e.key) - 1];
        if (ing) addIngredient(ing);
        return;
      }
      if (e.key.toLowerCase() === 'c' && target?.closest('button, a') == null) {
        applyIngredients(() => []);
        return;
      }
      if ((e.key === ' ' || e.key === 'Enter') && target?.closest('button, a, input, select, textarea, [role="tab"]') == null) {
        e.preventDefault();
        handleMix();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addIngredient, allAvailable, applyIngredients, handleMix, shortcutsOpen, undo]);

  const handleSave = () => {
    if (!previewRgb) return;
    const depth = Math.max(...ingredients.map((i) => i.depth)) + 1;
    const ok = saveToPalette(previewName, previewRgb, previewHex, depth);
    setSavedNote(ok ? `Saved “${previewName}” to your palette — reuse it as an ingredient.` : 'That colour is already in your palette.');
    if (ok) {
      buzz(14);
      const bowlRect = bowlRef.current?.getBoundingClientRect();
      const palRect = paletteRef.current?.getBoundingClientRect();
      if (bowlRect && palRect) {
        const fromX = bowlRect.left + bowlRect.width / 2 - 26;
        const fromY = bowlRect.top + bowlRect.height / 2 - 26;
        setFly({
          hex: previewHex, fromX, fromY,
          dx: palRect.left + 40 - fromX, dy: palRect.top + 20 - fromY,
        });
      }
    }
  };

  const handleHint = () => {
    if (state.hints <= 0) { setHintPair(null); setSavedNote('No hints left — discover a new colour to earn one.'); return; }
    const pair = getHintPair();
    setHintPair(pair);
    if (!pair) setSavedNote('Every simple pair is discovered — chain your saved colours!');
  };

  const addHintPair = (pair: HintPair) => {
    addIngredient({ id: pair.aId, name: pair.aName, hex: pair.aHex, rgb: pair.aRgb, depth: pair.aDepth });
    addIngredient({ id: pair.bId, name: pair.bName, hex: pair.bHex, rgb: pair.bRgb, depth: pair.bDepth });
    setHintPair(null);
  };

  const removeSaved = (p: (typeof state.palette)[number]) => {
    removeFromPalette(p.id);
    pushToast({
      icon: '🗑️', title: `Removed “${p.name}”`, body: p.hex,
      action: { label: 'Undo', run: () => { saveToPalette(p.name, p.rgb, p.hex, p.depth); } },
    });
  };

  const nearest = useMemo(() => {
    if (!previewRgb) return null;
    let best: { name: string; hex: string; id: string; dist: number } | null = null;
    for (const d of state.discoveries) {
      const dist = deltaE(previewRgb, d.rgb);
      if (!best || dist < best.dist) best = { name: d.name, hex: d.hex, id: d.id, dist };
    }
    return best;
  }, [previewRgb, state.discoveries]);

  const exactKnown = previewRgb ? state.discoveries.find((d) => d.id === bucketKey(previewRgb)) : undefined;
  const fillPct = ingredients.length ? Math.min(82, 20 + (totalDrops / 20) * 62) : 14;

  return (
    <div className="mix-layout">
      <section className="panel" aria-labelledby="tray-heading">
        <div className="row spread">
          <h2 id="tray-heading" className="tray-label" style={{ margin: 0 }}>🎨 Colour tray</h2>
          <div className="undo-row">
            <button type="button" className="btn btn-small" onClick={undo} disabled={undoStack.current.length === 0}
              title={undoStack.current.length === 0 ? 'Nothing to undo yet' : 'Undo last bowl change (Backspace)'}
              aria-label="Undo bowl change">↩ Undo</button>
            <button type="button" className="btn btn-small" onClick={redo} disabled={redoStack.current.length === 0}
              title={redoStack.current.length === 0 ? 'Nothing to redo yet' : 'Redo bowl change'}
              aria-label="Redo bowl change">↪ Redo</button>
            <button type="button" className="icon-btn" onClick={() => setShortcutsOpen(true)}
              aria-label="Show keyboard shortcuts" title="Keyboard shortcuts (?)"
              style={{ minWidth: 38, height: 38 }}>?</button>
          </div>
        </div>
        <p className="muted" style={{ marginTop: 8 }}>
          Tap or drag colours into the bowl — keys <kbd>1</kbd>–<kbd>9</kbd> add by number.
        </p>
        <div className="tray" aria-label="Base colours">
          {availableBases.map((b, i) => (
            <DragSwatch
              key={b.id}
              data={ingredientFromBase(b)}
              hotkey={i < 9 ? String(i + 1) : undefined}
              showLabels={colorBlind}
              bowlRef={bowlRef}
              onTap={(d, x, y) => addIngredient(d, { x, y })}
              onMoved={(d) => addIngredient(d)}
              onDragHover={setDragOver}
            />
          ))}
        </div>
        {availableBases.length < 9 && (
          <p className="muted" role="status">🔒 Green, orange, pink and gold unlock as you level up (Lv 2–5).</p>
        )}

        <div ref={paletteRef}>
          <h3 className="tray-label" style={{ marginTop: 18 }}>🗂️ Your palette (saved mixes)</h3>
          {state.palette.length === 0 ? (
            <div className="empty-mini">
              <span style={{ fontSize: '2rem' }} aria-hidden="true">🥣</span>
              <strong>Nothing saved yet</strong>
              <span className="muted">Mix a colour you love, then press “Save to palette” and it will live here.</span>
              <span aria-hidden="true" className="empty-bounce">⬇</span>
            </div>
          ) : (
            <div className="tray" aria-label="Saved palette colours">
              {state.palette.map((p) => (
                <div key={p.id} className="palette-item">
                  <DragSwatch
                    data={{ id: p.id, name: p.name, hex: p.hex, rgb: p.rgb, depth: p.depth }}
                    showLabels={colorBlind}
                    bowlRef={bowlRef}
                    onTap={(d, x, y) => addIngredient(d, { x, y })}
                    onMoved={(d) => addIngredient(d)}
                    onDragHover={setDragOver}
                  />
                  {editingId === p.id ? (
                    <form
                      onSubmit={(e) => { e.preventDefault(); renameSavedColor(p.id, editDraft); setEditingId(null); }}
                      className="row" style={{ gap: 3 }}>
                      <input className="palette-rename" value={editDraft} autoFocus
                        onChange={(e) => setEditDraft(e.target.value)}
                        aria-label={`Rename ${p.name}`} />
                      <button type="submit" className="copy-btn">Save</button>
                      <button type="button" className="copy-btn" onClick={() => setEditingId(null)}>Cancel</button>
                    </form>
                  ) : (
                    <>
                      <span className="palette-name" title={`${p.name} · ${p.hex}`}>{p.name}</span>
                      <span className="palette-actions">
                        <button type="button" aria-pressed={favourites.includes(p.id)}
                          onClick={() => toggleFavourite(p.id)}
                          aria-label={`${favourites.includes(p.id) ? 'Unfavourite' : 'Favourite'} ${p.name}`}>★</button>
                        <button type="button" onClick={() => { setEditingId(p.id); setEditDraft(p.name); }}
                          aria-label={`Rename ${p.name}`}>✎</button>
                        <button type="button" onClick={() => removeSaved(p)}
                          aria-label={`Remove ${p.name} from palette`}>✕</button>
                      </span>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="row spread" style={{ marginTop: 16 }}>
          <span className="muted">Level {level} · hints refresh as you discover.</span>
          <button type="button" className="btn btn-small" onClick={handleHint}>
            💡 Hint ({state.hints} left)
          </button>
        </div>
        {savedNote && <p className="muted" role="status">{savedNote}</p>}
        {hintPair && (
          <div className="hint-box" role="status">
            <strong>💡 Suggested pair — tap to load both into the bowl:</strong>
            <div className="hint-pair">
              <span className="hint-swatch">
                <Swatch name={hintPair.aName} hex={hintPair.aHex} rgb={hintPair.aRgb} showLabels={colorBlind}
                  onClick={() => addHintPair(hintPair)} label={`Add ${hintPair.aName} and ${hintPair.bName} to the bowl`} />
              </span>
              <strong aria-hidden="true">+</strong>
              <span className="hint-swatch">
                <Swatch name={hintPair.bName} hex={hintPair.bHex} rgb={hintPair.bRgb} showLabels={colorBlind}
                  onClick={() => addHintPair(hintPair)} label={`Add ${hintPair.aName} and ${hintPair.bName} to the bowl`} />
              </span>
            </div>
            <span className="muted">Equal drops of these land in undiscovered territory.</span>
          </div>
        )}
      </section>

      <section className="panel" aria-labelledby="bowl-heading">
        <h2 id="bowl-heading" className="tray-label">🥣 Mixing bowl</h2>
        <div className="bowl-zone">
          <div
            ref={bowlRef}
            id="mixing-bowl"
            className={`pot ${dragOver ? 'drag-over' : ''} ${swirling ? 'swirling' : ''}`}
            style={{ '--liquid': previewRgb ? previewHex : '#E8E2D2', '--fill': `${fillPct}%` } as CSSProperties}
            aria-label={previewRgb ? `Mixing bowl preview: ${previewName}, ${previewHex}, ratio ${ratioText}` : 'Mixing bowl, empty'}
          >
            <div className={`liquid ${resultPopKey > 0 && !swirling ? 'result-pop' : ''}`} key={resultPopKey} aria-hidden="true" />
            {rippleKey > 0 && <span key={rippleKey} className="ripple-ring" aria-hidden="true" />}
            {ingredients.length === 0 && (
              <div className="pot-empty-arrow">
                <div>
                  <span className="empty-bounce" aria-hidden="true">⬇</span>
                  <strong>Your bowl is empty</strong>
                  <div className="muted">Tap a colour in the tray to drop it in</div>
                </div>
              </div>
            )}
          </div>

          {previewRgb ? (
            <div className="preview-chip" role="status">
              <strong>{previewName}</strong>
              <span className="hex">{previewHex}</span>
              <span className="muted">Ratio: {ratioText}</span>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>Add at least 2 colours to start mixing.</p>
          )}

          <div className="drop-row" aria-label="Drops in the bowl — tap a drop to remove one">
            {ingredients.flatMap((ing) => Array.from({ length: ing.drops }, (_, idx) => (
              <button
                key={`${ing.id}-${idx}`}
                type="button"
                className="drop-dot"
                style={{ background: ing.hex, animationDelay: `${idx * 55}ms` }}
                onClick={() => setDrops(ing.id, ing.drops - 1)}
                aria-label={`Remove one drop of ${ing.name} (currently ${ing.drops})`}
                title={`Remove one drop of ${ing.name}`}
              />
            )))}
          </div>

          {previewRgb && exactKnown && (
            <span className="close-chip" role="status">Known colour: {exactKnown.name} {exactKnown.hex}</span>
          )}
          {previewRgb && !exactKnown && nearest && nearest.dist < 16 && (
            <span className="close-chip" role="status">
              Close to {nearest.name} ({nearest.hex}) · ΔE {nearest.dist.toFixed(1)} — tweak the drops
            </span>
          )}
        </div>

        {ingredients.map((ing) => (
          <div key={ing.id} className={`ingredient-row ${popId === ing.id ? 'pop-anim' : ''}`}>
            <span className="dot" style={{ background: ing.hex }} aria-hidden="true" />
            <div>
              <label htmlFor={`drops-${ing.id}`} style={{ fontWeight: 700, fontSize: '.92rem' }}>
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
              <button type="button" onClick={() => setDrops(ing.id, 0)} aria-label={`Remove ${ing.name} from bowl`}>✕</button>
            </div>
          </div>
        ))}

        <p className="status" role="status">
          <span className={status.kind === 'good' ? 'status good' : status.kind === 'warn' ? 'status warn' : ''}>{status.text}</span>
          {duplicateId && onGoCodex && (
            <> <button type="button" className="btn btn-small" onClick={() => onGoCodex(duplicateId)}>View in Codex →</button></>
          )}
        </p>

        <div className="mix-actions">
          <button type="button" className="btn btn-primary" disabled={ingredients.length < 2 || swirling}
            onClick={handleMix}
            title={ingredients.length < 2 ? 'Add at least 2 colours to mix' : 'Mix! (Space)'}
            aria-label={ingredients.length < 2 ? 'Mix — add at least 2 colours first' : 'Mix the colours in the bowl'}>
            {swirling ? '🌀 Mixing…' : '🥣 Mix!'}
          </button>
          <button type="button" className="btn" disabled={!previewRgb} onClick={handleSave}
            title={!previewRgb ? 'Add a colour first' : 'Save this mix to your reusable palette'}>
            Save to palette
          </button>
          <button type="button" className="btn btn-small" onClick={() => applyIngredients(() => [])}
            disabled={ingredients.length === 0}
            title={ingredients.length === 0 ? 'The bowl is already empty' : 'Clear the bowl (C)'}>
            Clear bowl
          </button>
        </div>
        {ingredients.length < 2 && (
          <p className="muted" style={{ marginTop: 6 }}>Add at least 2 colours to mix.</p>
        )}
        <p className="muted" style={{ marginTop: 4 }}>
          Depth {ingredients.length ? Math.max(...ingredients.map((i) => i.depth)) + 1 : 0} mix ·{' '}
          <span className="muted">{historyVersion > 0 ? 'Undo/redo available above.' : 'Tip: press ? for shortcuts.'}</span>
        </p>
      </section>

      {floats.map((f) => (
        <span key={f.id} className="float-label" style={{ left: f.x, top: f.y, color: previewHex || 'var(--accent)' }} aria-hidden="true">
          {f.text}
        </span>
      ))}
      {fly && (
        <span
          className="fly-ghost"
          style={{
            left: fly.fromX, top: fly.fromY, background: fly.hex,
            transform: flyGo ? `translate(${fly.dx}px, ${fly.dy}px) scale(.45)` : 'translate(0,0) scale(1)',
            opacity: flyGo ? 0.35 : 1,
          }}
          aria-hidden="true"
        />
      )}

      {shortcutsOpen && (
        <div className="overlay" role="presentation" onClick={() => setShortcutsOpen(false)}>
          <div className="popup" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title"
            onClick={(e) => e.stopPropagation()} style={{ textAlign: 'left' }}>
            <h2 id="shortcuts-title" style={{ marginTop: 0 }}>⌨️ Keyboard shortcuts</h2>
            <table className="shortcuts-table">
              <tbody>
                <tr><td><kbd>Space</kbd> / <kbd>Enter</kbd></td><td>Mix the bowl</td></tr>
                <tr><td><kbd>1</kbd>–<kbd>9</kbd></td><td>Add tray colour by number</td></tr>
                <tr><td><kbd>Backspace</kbd></td><td>Undo bowl change</td></tr>
                <tr><td><kbd>C</kbd></td><td>Clear the bowl</td></tr>
                <tr><td><kbd>?</kbd></td><td>This help</td></tr>
                <tr><td><kbd>Esc</kbd></td><td>Close dialogs</td></tr>
              </tbody>
            </table>
            <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
              <button type="button" className="btn btn-primary" onClick={() => setShortcutsOpen(false)} autoFocus>Got it</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
