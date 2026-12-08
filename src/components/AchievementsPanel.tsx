import { ACHIEVEMENTS, achievementProgress } from '../lib/achievements';
import { useGame } from '../hooks/useGameState';

export default function AchievementsPanel({ unlockDates }: { unlockDates?: Record<string, number> }) {
  const { state } = useGame();
  const earned = new Set(state.unlockedAchievements);
  return (
    <section className="panel" aria-labelledby="ach-heading">
      <h2 id="ach-heading" className="tray-label">
        🏅 Achievements ({earned.size}/{ACHIEVEMENTS.length})
      </h2>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const unlocked = earned.has(a.id);
          const { current, target } = achievementProgress(a.id, state);
          const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
          const date = unlockDates?.[a.id];
          return (
            <article key={a.id} className={`ach-card ${unlocked ? '' : 'locked'} ${unlocked ? 'ach-shine' : ''}`}>
              <span className="ach-icon" aria-hidden="true">{a.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{a.title}</strong>
                <div className="muted" style={{ fontSize: '.85rem' }}>{a.description}</div>
                <div className="ach-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
                  aria-label={`${a.title} progress ${current} of ${target}`}>
                  <i style={{ width: `${unlocked ? 100 : pct}%` }} />
                </div>
                <div className="muted" style={{ fontSize: '.76rem', fontWeight: 700, marginTop: 4 }}>
                  {unlocked
                    ? `✅ Unlocked${date ? ' · ' + new Date(date).toLocaleDateString() : ''}`
                    : `🔒 ${current}/${target}`}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
