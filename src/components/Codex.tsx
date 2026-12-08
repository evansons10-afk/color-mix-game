import { useMemo, useState } from 'react';
import { useGame } from '../hooks/useGameState';
import { textOn } from '../lib/colorMath';
import { TIER_BADGE } from '../lib/scoring';
import { TIERS } from '../types';
import type { Tier } from '../types';
import HueWheel from './HueWheel';

type SortKey = 'date' | 'points' | 'hue';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
}

export function exportPalette(state: { palette: { name: string; hex: string }[]; discoveries: { name: string; hex: string }[] }, kind: 'css' | 'json' | 'png') {
  const items = state.palette.length ? state.palette : state.discoveries;
  const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  if (kind === 'css') {
    return copyText(items.map((c) => `--${slug(c.name)}: ${c.hex};`).join('\n'));
  }
  if (kind === 'json') {
    return copyText(JSON.stringify(items.map((c) => ({ name: c.name, hex: c.hex })), null, 2));
  }
  // PNG swatch sheet via canvas — no image files needed.
  const cell = 120, cols = Math.min(6, Math.max(1, items.length));
  const rows = Math.ceil(items.length / cols) || 1;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cell; canvas.height = rows * cell;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(false);
  items.forEach((c, i) => {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
    ctx.fillStyle = c.hex;
    ctx.fillRect(x, y, cell, cell);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(c.hex, x + 8, y + cell - 10);
  });
  return new Promise<boolean>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) { resolve(false); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'colour-palette.png';
      a.click();
      URL.revokeObjectURL(url);
      resolve(true);
    }, 'image/png');
  });
}

export default function Codex() {
  const { state } = useGame();
  const [tierFilter, setTierFilter] = useState<'All' | Tier>('All');
  const [sort, setSort] = useState<SortKey>('date');
  const [copied, setCopied] = useState<string>('');
  const [exportNote, setExportNote] = useState('');

  const visible = useMemo(() => {
    const list = state.discoveries.filter((d) => tierFilter === 'All' || d.tier === tierFilter);
    return [...list].sort((a, b) => {
      if (sort === 'points') return b.points - a.points;
      if (sort === 'hue') return a.hsl.s - b.hsl.s || a.hsl.h - b.hsl.h;
      return b.discoveredAt - a.discoveredAt;
    });
  }, [state.discoveries, tierFilter, sort]);

  const handleCopy = async (id: string, hex: string) => {
    const ok = await copyText(hex);
    setCopied(ok ? id : '');
    if (ok) window.setTimeout(() => setCopied(''), 1500);
  };

  const handleExport = async (kind: 'css' | 'json' | 'png') => {
    const ok = await exportPalette(state, kind);
    setExportNote(ok ? `Palette exported as ${kind.toUpperCase()} ✓` : 'Export failed in this browser.');
  };

  return (
    <div className="view">
      <section className="panel" aria-labelledby="progress-heading">
        <h2 id="progress-heading" className="tray-label">Discovery progress</h2>
        <HueWheel discoveries={state.discoveries} />
      </section>

      <section className="panel" aria-labelledby="codex-heading">
        <div className="row spread">
          <h2 id="codex-heading" className="tray-label" style={{ margin: 0 }}>
            Colour Codex ({visible.length})
          </h2>
          <div className="row">
            <label className="field">Tier
              <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value as 'All' | Tier)}
                aria-label="Filter discoveries by tier">
                <option value="All">All tiers</option>
                {TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="field">Sort
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort discoveries">
                <option value="date">Newest first</option>
                <option value="points">Most points</option>
                <option value="hue">Hue</option>
              </select>
            </label>
          </div>
        </div>

        <div className="row" style={{ margin: '14px 0' }}>
          <span className="muted">Export palette ({state.palette.length ? 'saved colours' : 'discoveries'}):</span>
          <button type="button" className="btn btn-small" onClick={() => void handleExport('css')}>CSS variables</button>
          <button type="button" className="btn btn-small" onClick={() => void handleExport('json')}>JSON</button>
          <button type="button" className="btn btn-small" onClick={() => void handleExport('png')}>PNG swatches</button>
          {exportNote && <span className="muted" role="status">{exportNote}</span>}
        </div>

        {visible.length === 0 ? (
          <p className="muted">No colours at this tier yet — head to the Mix tab and experiment!</p>
        ) : (
          <div className="codex-grid">
            {visible.map((d) => (
              <article key={d.id} className="codex-card">
                <div className="codex-swatch" style={{ background: d.hex, color: textOn(d.rgb) }}>
                  <span className="badge" style={{ background: TIER_BADGE[d.tier] }}>{d.tier}</span>
                </div>
                <div className="codex-body">
                  <span className="name">{d.name}</span>
                  <span className="codex-values">
                    {d.hex} · rgb({d.rgb.r}, {d.rgb.g}, {d.rgb.b})<br />
                    hsl({Math.round(d.hsl.h)}, {Math.round(d.hsl.s * 100)}%, {Math.round(d.hsl.l * 100)}%)
                  </span>
                  <span className="muted" style={{ fontSize: '.78rem' }}>
                    {d.points} pts · difficulty {d.difficulty} · depth {d.depth}
                    {d.recipe !== 'Base colour' ? ` · ${d.recipe}` : ''}
                  </span>
                  <button type="button" className="copy-btn"
                    onClick={() => void handleCopy(d.id, d.hex)}
                    aria-label={`Copy hex ${d.hex} for ${d.name}`}>
                    {copied === d.id ? 'Copied ✓' : 'Copy hex'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
