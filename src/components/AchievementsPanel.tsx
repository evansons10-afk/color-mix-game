import { ACHIEVEMENTS } from '../lib/achievements';
import { useGame } from '../hooks/useGameState';

export default function AchievementsPanel() {
  const { state } = useGame();
  const earned = new Set(state.unlockedAchievements);
  return (
    <section className="panel" aria-labelledby="ach-heading">
      <h2 id="ach-heading" className="tray-label">
        Achievements ({earned.size}/{ACHIEVEMENTS.length})
      </h2>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const unlocked = earned.has(a.id);
          return (
            <article key={a.id} className={`ach-card ${unlocked ? '' : 'locked'}`}>
              <span className="ach-icon" aria-hidden="true">{a.icon}</span>
              <div>
                <strong>{a.title}</strong>
                <div className="muted" style={{ fontSize: '.85rem' }}>{a.description}</div>
                <div className="muted" style={{ fontSize: '.75rem', fontWeight: 700 }}>
                  {unlocked ? '✅ Unlocked' : '🔒 Locked'}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
