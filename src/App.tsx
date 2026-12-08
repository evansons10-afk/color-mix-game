import { useState } from 'react';
import { GameProvider, useGame } from './hooks/useGameState';
import { useTheme } from './hooks/useTheme';
import { levelProgress } from './lib/scoring';
import { BASE_COLORS } from './lib/gameData';
import type { Ingredient, Tab } from './types';
import MixView from './components/MixView';
import Codex from './components/Codex';
import Challenges from './components/Challenges';
import AchievementsPanel from './components/AchievementsPanel';
import DiscoveryPopup from './components/DiscoveryPopup';
import ThemeToggle from './components/ThemeToggle';

const TABS: { id: Tab; label: string }[] = [
  { id: 'mix', label: '🥣 Mix' },
  { id: 'codex', label: '📖 Codex' },
  { id: 'challenges', label: '🎯 Challenges' },
  { id: 'achievements', label: '🏅 Achievements' },
];

function Shell() {
  const { state, level, lastPopup, clearPopup, toggleSound, reset } = useGame();
  const { theme, toggleTheme } = useTheme();
  const [tab, setTab] = useState<Tab>('mix');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [status, setStatus] = useState<{ text: string; kind: 'good' | 'warn' | '' }>({ text: '', kind: '' });
  const [confirmReset, setConfirmReset] = useState(false);

  const prog = levelProgress(state.points);
  const pct = prog.nextAt === null ? 100 : Math.round((prog.intoLevel / prog.span) * 100);
  const lockedBases = BASE_COLORS.filter((b) => b.unlockLevel > level);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <i style={{ background: '#E23B2E' }} /><i style={{ background: '#F2C230' }} /><i style={{ background: '#2E6BE6' }} />
          </span>
          <div>
            <h1>Colour Mix</h1>
            <small>Mix · Discover · Collect</small>
          </div>
        </div>

        <div className="stats">
          <span className="stat-chip" aria-label={`${state.points} points`}>⭐ {state.points} pts</span>
          <span className="stat-chip" aria-label={`${state.discoveries.length} colours discovered`}>
            🎨 {state.discoveries.length}
          </span>
          {state.combo > 1 && (
            <span className="stat-chip" aria-label={`Combo times ${state.combo}`}>⚡ Combo ×{state.combo}</span>
          )}
          <span className="stat-chip" aria-label={`Daily streak ${state.streak} days`}>🔥 {state.streak}d</span>
          <div className="level-wrap">
            <span className="stat-chip" style={{ boxShadow: 'none' }}>Level {level}</span>
            <div className="level-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
              aria-label={prog.nextAt ? `Level ${level}, ${prog.intoLevel} of ${prog.span} points to level ${level + 1}` : `Level ${level}, maximum`}>
              <i style={{ width: `${pct}%` }} />
            </div>
            <small className="muted">
              {prog.nextAt ? `${prog.intoLevel}/${prog.span} to Lv ${level + 1}` : 'Max level 🎉'}
            </small>
          </div>
          <button type="button" className="icon-btn" onClick={toggleSound} aria-pressed={state.soundOn}
            aria-label={state.soundOn ? 'Turn sound effects off' : 'Turn sound effects on'}
            title="Sound effects (Web Audio, no files)">
            {state.soundOn ? '🔊' : '🔇'}
          </button>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <button type="button" className="btn btn-small btn-danger" onClick={() => setConfirmReset(true)}>
            Reset
          </button>
        </div>
      </header>

      {lockedBases.length > 0 && (
        <p className="muted" role="status" style={{ marginBottom: 0 }}>
          🔒 Next unlocks: {lockedBases.map((b) => `${b.name} (Lv ${b.unlockLevel})`).join(', ')}
        </p>
      )}

      <nav className="tabs" role="tablist" aria-label="Game sections">
        {TABS.map((t) => (
          <button
            key={t.id} type="button" role="tab" id={`tab-${t.id}`}
            aria-selected={tab === t.id} aria-controls={`panel-${t.id}`}
            className="tab" onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main>
        {tab === 'mix' && (
          <div role="tabpanel" id="panel-mix" aria-labelledby="tab-mix">
            <MixView ingredients={ingredients} setIngredients={setIngredients} status={status} setStatus={setStatus} />
          </div>
        )}
        {tab === 'codex' && (
          <div role="tabpanel" id="panel-codex" aria-labelledby="tab-codex"><Codex /></div>
        )}
        {tab === 'challenges' && (
          <div role="tabpanel" id="panel-challenges" aria-labelledby="tab-challenges">
            <Challenges ingredients={ingredients} />
          </div>
        )}
        {tab === 'achievements' && (
          <div role="tabpanel" id="panel-achievements" aria-labelledby="tab-achievements">
            <AchievementsPanel />
          </div>
        )}
      </main>

      <footer className="footer-note">
        Progress auto-saves locally. Mixed in OKLab colour space · 4,096 discovery buckets ·
        keyboard accessible — every swatch is labelled by name.
      </footer>

      {lastPopup && <DiscoveryPopup discovery={lastPopup} onClose={clearPopup} />}

      {confirmReset && (
        <div className="overlay" role="presentation" onClick={() => setConfirmReset(false)}>
          <div className="popup" role="alertdialog" aria-modal="true" aria-labelledby="reset-title"
            onClick={(e) => e.stopPropagation()}>
            <h2 id="reset-title">Reset all progress?</h2>
            <p className="muted">
              This permanently deletes your {state.discoveries.length} discoveries, {state.points} points,
              palette and streak. This cannot be undone.
            </p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)} autoFocus>Cancel</button>
              <button type="button" className="btn btn-danger"
                onClick={() => { reset(); setIngredients([]); setConfirmReset(false); setStatus({ text: 'Progress reset. Fresh bowl, fresh colours!', kind: '' }); }}>
                Yes, reset everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <Shell />
    </GameProvider>
  );
}
