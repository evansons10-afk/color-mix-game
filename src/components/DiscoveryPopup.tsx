import { useMemo } from 'react';
import { colorMixFallback, textOn } from '../lib/colorMath';
import { TIER_BADGE } from '../lib/scoring';
import type { Discovery } from '../types';

interface Props {
  discovery: Discovery;
  onClose: () => void;
  onViewCodex?: (id: string) => void;
}

export default function DiscoveryPopup({ discovery, onClose, onViewCodex }: Props) {
  // CSS-only confetti-lite in the discovered colour (+ white/gold sparkle).
  const pieces = useMemo(() => {
    const palette = [discovery.hex, '#FFFFFF', colorMixFallback(discovery.hex), '#FFD54F'];
    return Array.from({ length: 26 }, (_, i) => ({
      left: `${(i * 37 + 11) % 100}%`,
      background: palette[i % palette.length],
      animationDelay: `${(i % 8) * 0.09}s`,
    }));
  }, [discovery.hex]);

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
        <div style={{ fontSize: '1.35rem', fontWeight: 900, fontFamily: 'var(--font-display)' }} id="popup-title">
          ✨ New colour discovered!
        </div>
        <div
          className="popup-swatch result-pop"
          style={{ background: discovery.hex, color: textOn(discovery.rgb) }}
          aria-label={`New colour ${discovery.name}, ${discovery.hex}`}
        >
          <span className="drop-shine" aria-hidden="true" />
          <span>{discovery.hex}</span>
        </div>
        <div style={{ fontSize: '1.3rem', fontWeight: 800 }}>{discovery.name}</div>
        <p className="muted" style={{ margin: '6px 0' }}>{discovery.recipe} → {discovery.hex}</p>
        <span className="badge" style={{ background: TIER_BADGE[discovery.tier] }}>
          {discovery.tier} · Difficulty {discovery.difficulty}/100
        </span>
        <div className="popup-points">+{discovery.points} XP · +{discovery.points} pts</div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>
            Keep mixing
          </button>
          {onViewCodex && (
            <button type="button" className="btn" onClick={() => onViewCodex(discovery.id)}>
              View in Codex
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
