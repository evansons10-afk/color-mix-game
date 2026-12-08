import { textOn } from '../lib/colorMath';
import { BASE_COLORS } from '../lib/gameData';
import type { BaseColor } from '../lib/gameData';

export default function LevelUpModal({ level, onClose }: { level: number; onClose: () => void }) {
  const unlocks: BaseColor[] = BASE_COLORS.filter((b) => b.unlockLevel === level);
  return (
    <div className="overlay" role="presentation" onClick={onClose}>
      <div className="popup" role="dialog" aria-modal="true" aria-labelledby="levelup-title"
        onClick={(e) => e.stopPropagation()}>
        <div style={{ fontSize: '3rem' }} aria-hidden="true">🎉</div>
        <h2 id="levelup-title" style={{ margin: '4px 0' }}>Level {level}!</h2>
        {unlocks.length > 0 ? (
          <>
            <p className="muted" style={{ marginTop: 0 }}>New base colour{unlocks.length > 1 ? 's' : ''} unlocked — find them in your tray:</p>
            <div className="unlock-reveal">
              {unlocks.map((b, i) => (
                <span key={b.id} className="reveal-item" style={{ animationDelay: `${i * 0.18}s` }}>
                  <span className="swatch-btn drop" style={{ background: b.hex, color: textOn(b.rgb), cursor: 'default' }} aria-hidden="true">
                    <span className="drop-shine" />
                    <span className="drop-name">{b.name}</span>
                  </span>
                  <span>{b.name}</span>
                </span>
              ))}
            </div>
          </>
        ) : (
          <p className="muted">Your colour mastery grows. Keep mixing toward the rarer corners of the wheel!</p>
        )}
        <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>Let’s mix →</button>
      </div>
    </div>
  );
}
