import { useMemo } from 'react';
import { textOn } from '../lib/colorMath';
import { TIER_BADGE } from '../lib/scoring';
import type { Discovery } from '../types';

const CONFETTI_COLORS = ['#F44336', '#FF9800', '#FFEB3B', '#4CAF50', '#2196F3', '#9C27B0'];

export default function DiscoveryPopup({ discovery, onClose }: { discovery: Discovery; onClose: () => void }) {
  // CSS-only confetti-lite: 24 absolutely-positioned bars with staggered fall delays.
  const pieces = useMemo(
    () => Array.from({ length: 24 }, (_, i) => ({
      left: `${(i * 37 + 11) % 100}%`,
      background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      animationDelay: `${(i % 8) * 0.09}s`,
    })),
    [],
  );
  return (
    <div className="overlay" role="presentation" onClick={onClose}>
      <div
        className="popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="confetti" aria-hidden="true">
          {pieces.map((p, i) => (
            <i key={i} style={{ left: p.left, background: p.background, animationDelay: p.animationDelay }} />
          ))}
        </div>
        <h2 id="popup-title" style={{ margin: '0 0 4px' }}>🎉 Discovery!</h2>
        <div
          className="popup-swatch"
          style={{ background: discovery.hex, color: textOn(discovery.rgb) }}
          aria-label={`New colour ${discovery.name}, ${discovery.hex}`}
        >
          <span>{discovery.hex}</span>
        </div>
        <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>{discovery.name}</div>
        <p className="muted" style={{ margin: '6px 0' }}>{discovery.recipe}</p>
        <span className="badge" style={{ background: TIER_BADGE[discovery.tier] }}>
          {discovery.tier} · Difficulty {discovery.difficulty}/100
        </span>
        <div className="popup-points">+{discovery.points} pts</div>
        <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>
          Keep mixing
        </button>
      </div>
    </div>
  );
}
