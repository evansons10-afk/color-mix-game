import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../hooks/useGameState';
import { rgbToOklab, hslToRgb, rgbToHex, textOn, TOTAL_BUCKETS } from '../lib/colorMath';
import { TIER_BADGE } from '../lib/scoring';
import { TIERS } from '../types';
import type { Discovery, Tier } from '../types';
import HueWheel from './HueWheel';

type SortKey = 'date' | 'points' | 'hue' | 'name';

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
    ctx.fillStyle = 'rgba(255,255,255,.92)';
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

function hueFamily(deg: number): string {
  if (deg < 15 || deg >= 345) return 'Reds';
  if (deg < 45) return 'Oranges';
  if (deg < 75) return 'Yellows';
  if (deg < 150) return 'Greens';
  if (deg < 200) return 'Teals';
  if (deg < 260) return 'Blues';
  if (deg < 320) return 'Purples';
  return 'Pinks';
}

function ProgressRing({ discovered }: { discovered: number }) {
  const pct = discovered / TOTAL_BUCKETS;
  const r = 34;
  const circumference = 2 * Math.PI * r;
  return (
    <svg width="92" height="92" viewBox="0 0 92 92" role="img"
      aria-label={`${discovered} of ${TOTAL_BUCKETS} colours discovered`}>
      <circle cx="46" cy="46" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="9" />
      <circle cx="46" cy="46" r={r} fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={circumference} strokeDashoffset={circumference * (1 - Math.min(pct, 1))}
        transform="rotate(-90 46 46)" style={{ transition: 'stroke-dashoffset .6s ease' }} />
      <text x="46" y="43" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--ink)">{discovered}</text>
      <text x="46" y="59" textAnchor="middle" fontSize="9" fill="var(--ink-2)">/ {TOTAL_BUCKETS}</text>
    </svg>
  );
}

export default function Codex({ focusId }: { focusId?: string }) {
  const { state, favourites, toggleFavourite } = useGame();
  const [tierFilter, setTierFilter] = useState<'All' | Tier>('All');
  const [sort, setSort] = useState<SortKey>('date');
  const [query, setQuery] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState<string>('');
  const [exportNote, setExportNote] = useState('');

  useEffect(() => {
    if (focusId) {
      setSelectedId(focusId);
      setQuery('');
      setTierFilter('All');
      setFavOnly(false);
    }
  }, [focusId]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = state.discoveries.filter((d) => {
      if (tierFilter !== 'All' && d.tier !== tierFilter) return false;
      if (favOnly && !favourites.includes(d.id)) return false;
      if (q && !`${d.name} ${d.hex} ${d.recipe}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === 'points') return b.points - a.points;
      if (sort === 'hue') return a.hsl.s - b.hsl.s || a.hsl.h - b.hsl.h;
      if (sort === 'name') return a.name.localeCompare(b.name);
      return b.discoveredAt - a.discoveredAt;
    });
  }, [state.discoveries, tierFilter, sort, query, favOnly, favourites]);

  const selected: Discovery | undefined = state.discoveries.find((d) => d.id === selectedId);

  const missingHues = useMemo(() => {
    const filled = new Set<number>();
    for (const d of state.discoveries) {
      if (d.hsl.s >= 0.08) filled.add(Math.floor((((d.hsl.h % 360) + 360) % 360) / 10) % 36);
    }
    return Array.from({ length: 36 }, (_, i) => i).filter((i) => !filled.has(i));
  }, [state.discoveries]);

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(key);
      window.setTimeout(() => setCopied(''), 1500);
    }
  };

  const handleExport = async (kind: 'css' | 'json' | 'png') => {
    const ok = await exportPalette(state, kind);
    setExportNote(ok ? `Palette exported as ${kind.toUpperCase()} ✓` : 'Export failed in this browser.');
  };

  const okLab = selected ? rgbToOklab(selected.rgb) : null;

  return (
    <div className="view">
      <section className="panel" aria-labelledby="progress-heading">
        <div className="ring-wrap">
          <ProgressRing discovered={state.discoveries.length} />
          <div style={{ flex: '1 1 260px', minWidth: 240 }}>
            <h2 id="progress-heading" className="tray-label">Discovery progress</h2>
            <p className="muted" style={{ marginTop: 0 }}>
              {state.discoveries.length} / {TOTAL_BUCKETS.toLocaleString()} buckets discovered.
              Yellows and neutrals fill fast — deep blues and vivid magentas are the slow hunt.
            </p>
          </div>
        </div>
        <HueWheel discoveries={state.discoveries} />
      </section>

      <section className="panel" aria-labelledby="codex-heading">
        <div className="row spread">
          <h2 id="codex-heading" className="tray-label" style={{ margin: 0 }}>
            📖 Colour Codex ({visible.length})
          </h2>
        </div>

        <div className="row" style={{ marginTop: 14 }}>
          <label className="field" style={{ flex: '1 1 180px' }}>Search
            <input className="text-input" type="search" value={query} placeholder="Name, hex or recipe…"
              onChange={(e) => setQuery(e.target.value)} aria-label="Search discovered colours" />
          </label>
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
              <option value="name">Name</option>
            </select>
          </label>
          <button type="button" className="btn btn-small" aria-pressed={favOnly}
            onClick={() => setFavOnly((v) => !v)} style={{ marginTop: 18 }}>
            {favOnly ? '★ Favourites only' : '☆ Favourites'}
          </button>
        </div>

        <div className="row" style={{ margin: '12px 0' }}>
          <span className="muted">Export palette ({state.palette.length ? 'saved colours' : 'discoveries'}):</span>
          <button type="button" className="btn btn-small" onClick={() => void handleExport('css')}>CSS variables</button>
          <button type="button" className="btn btn-small" onClick={() => void handleExport('json')}>JSON</button>
          <button type="button" className="btn btn-small" onClick={() => void handleExport('png')}>PNG swatches</button>
          {exportNote && <span className="muted" role="status">{exportNote}</span>}
        </div>

        {selected && (
          <div className="detail-drawer" role="region" aria-label={`Details for ${selected.name}`}>
            <div className="row spread">
              <strong style={{ fontSize: '1.1rem' }}>
                <span aria-hidden="true"
                  style={{ display: 'inline-block', width: 22, height: 22, borderRadius: '50%', background: selected.hex, verticalAlign: '-5px', marginRight: 8, border: '2px solid var(--line)' }} />
                {selected.name}
              </strong>
              <span className="row">
                <span className="badge" style={{ background: TIER_BADGE[selected.tier] }}>{selected.tier}</span>
                <button type="button" className="copy-btn" aria-pressed={favourites.includes(selected.id)}
                  onClick={() => toggleFavourite(selected.id)}
                  aria-label={`${favourites.includes(selected.id) ? 'Remove' : 'Add'} ${selected.name} ${favourites.includes(selected.id) ? 'from' : 'to'} favourites`}>
                  {favourites.includes(selected.id) ? '★ Favourited' : '☆ Favourite'}
                </button>
                <button type="button" className="copy-btn" onClick={() => setSelectedId(null)} aria-label="Close details">✕ Close</button>
              </span>
            </div>
            <div className="detail-values">
              <span>Recipe: {selected.recipe}</span>
              <span>HEX {selected.hex}</span>
              <span>RGB rgb({selected.rgb.r}, {selected.rgb.g}, {selected.rgb.b})</span>
              <span>HSL hsl({Math.round(selected.hsl.h)}, {Math.round(selected.hsl.s * 100)}%, {Math.round(selected.hsl.l * 100)}%)</span>
              {okLab && <span>OKLab okL({okLab.l.toFixed(3)}, {okLab.a.toFixed(3)}, {okLab.b.toFixed(3)})</span>}
              <span>{selected.points} pts · difficulty {selected.difficulty}/100 · depth {selected.depth}</span>
            </div>
            <div className="row">
              <button type="button" className="copy-btn" onClick={() => void handleCopy('h', selected.hex)}>
                {copied === 'h' ? 'Copied ✓' : 'Copy HEX'}
              </button>
              <button type="button" className="copy-btn" onClick={() => void handleCopy('r', `rgb(${selected.rgb.r}, ${selected.rgb.g}, ${selected.rgb.b})`)}>
                {copied === 'r' ? 'Copied ✓' : 'Copy RGB'}
              </button>
              <button type="button" className="copy-btn" onClick={() => void handleCopy('s', `hsl(${Math.round(selected.hsl.h)}, ${Math.round(selected.hsl.s * 100)}%, ${Math.round(selected.hsl.l * 100)}%)`)}>
                {copied === 's' ? 'Copied ✓' : 'Copy HSL'}
              </button>
              {okLab && (
                <button type="button" className="copy-btn" onClick={() => void handleCopy('o', `oklab(${okLab.l.toFixed(3)} ${okLab.a.toFixed(3)} ${okLab.b.toFixed(3)})`)}>
                  {copied === 'o' ? 'Copied ✓' : 'Copy OKLab'}
                </button>
              )}
            </div>
          </div>
        )}

        {visible.length === 0 ? (
          <p className="muted">No colours match — clear the search, or head to Mix and experiment!</p>
        ) : (
          <div className="codex-grid" style={{ marginTop: 14 }}>
            {visible.map((d) => (
              <article key={d.id} className="codex-card">
                <button type="button" className="codex-swatch"
                  style={{ background: d.hex, color: textOn(d.rgb) }}
                  onClick={() => setSelectedId(d.id)}
                  aria-label={`View details for ${d.name}, ${d.hex}, ${d.tier}`}>
                  <span className="drop-shine" aria-hidden="true" />
                  <span className="badge" style={{ background: TIER_BADGE[d.tier] }}>{d.tier}</span>
                  {favourites.includes(d.id) && <span aria-hidden="true" style={{ position: 'absolute', top: 7, right: 9 }}>★</span>}
                  <span style={{ position: 'absolute', bottom: -2, right: 0, left: 0, height: 14, background: `linear-gradient(180deg, transparent, ${rgbToHex(hslToRgb({ h: d.hsl.h, s: d.hsl.s, l: Math.max(0, d.hsl.l - 0.18) }))})` }} aria-hidden="true" />
                </button>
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
                  <span className="row">
                    <button type="button" className="copy-btn"
                      onClick={() => void handleCopy(d.id, d.hex)}
                      aria-label={`Copy hex ${d.hex} for ${d.name}`}>
                      {copied === d.id ? 'Copied ✓' : 'Copy hex'}
                    </button>
                    <button type="button" className="copy-btn" aria-pressed={favourites.includes(d.id)}
                      onClick={() => toggleFavourite(d.id)}
                      aria-label={`${favourites.includes(d.id) ? 'Remove' : 'Add'} ${d.name} ${favourites.includes(d.id) ? 'from' : 'to'} favourites`}>
                      {favourites.includes(d.id) ? '★' : '☆'}
                    </button>
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}

        {missingHues.length > 0 && (
          <div style={{ marginTop: 22 }}>
            <h3 className="tray-label">🌑 Still undiscovered hue ranges ({missingHues.length})</h3>
            <p className="muted" style={{ marginTop: 0 }}>Dark silhouettes mark hues with no discovery yet — mix toward them!</p>
            <div className="silhouette-grid" aria-label="Undiscovered hue ranges">
              {missingHues.map((i) => (
                <div key={i} className="silhouette-card">
                  <div className="silhouette-ball" aria-hidden="true">?</div>
                  <div style={{ fontWeight: 700, fontSize: '.8rem' }}>{hueFamily(i * 10 + 5)}</div>
                  <div className="muted" style={{ fontSize: '.72rem' }}>{i * 10}°–{i * 10 + 10}°</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
