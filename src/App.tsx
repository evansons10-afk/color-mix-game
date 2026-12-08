import { useEffect, useRef, useState } from 'react';
import { GameProvider, useGame } from './hooks/useGameState';
import { useTheme } from './hooks/useTheme';
import { useLocalStorage } from './hooks/useLocalStorage';
import { ToastProvider, useToasts } from './components/Toasts';
import { levelProgress } from './lib/scoring';
import { BASE_COLORS } from './lib/gameData';
import { ACHIEVEMENTS } from './lib/achievements';
import { playLevelUp } from './lib/sound';
import type { Ingredient, Tab } from './types';
import MixView from './components/MixView';
import Codex from './components/Codex';
import Challenges from './components/Challenges';
import AchievementsPanel from './components/AchievementsPanel';
import DiscoveryPopup from './components/DiscoveryPopup';
import ThemeToggle from './components/ThemeToggle';
import SettingsMenu from './components/SettingsMenu';
import Onboarding from './components/Onboarding';
import LevelUpModal from './components/LevelUpModal';
import ShortcutsOverlay from './components/ShortcutsOverlay';

const TABS: { id: Tab; label: string }[] = [
  { id: 'mix', label: '🥣 Mix' },
  { id: 'codex', label: '📖 Codex' },
  { id: 'challenges', label: '🎯 Challenges' },
  { id: 'achievements', label: '🏅 Achievements' },
];

/** Points counter that counts up smoothly (instant under reduced-motion). */
function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  useEffect(() => {
    const from = fromRef.current;
    if (from === value) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const dur = 650;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - (1 - p) ** 3;
      const current = Math.round(from + (value - from) * eased);
      setDisplay(current);
      if (p < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{display}</>;
}

function Shell() {
  const { state, level, lastPopup, clearPopup, toggleSound, reset, importState } = useGame();
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToasts();
  const [tab, setTab] = useState<Tab>('mix');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [status, setStatus] = useState<{ text: string; kind: 'good' | 'warn' | '' }>({ text: '', kind: '' });
  const [codexFocus, setCodexFocus] = useState<string | undefined>(undefined);
  const [levelUpFor, setLevelUpFor] = useState<number | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [colorBlind, setColorBlind] = useLocalStorage<boolean>('colormix-cb-labels-v1', false);
  const [onboarded, setOnboarded] = useLocalStorage<boolean>('colormix-onboarded-v1', false);
  const [unlockDates, setUnlockDates] = useLocalStorage<Record<string, number>>('colormix-achievement-dates-v1', {});

  const prevLevelRef = useRef(level);
  const prevAchRef = useRef<Set<string>>(new Set(state.unlockedAchievements));

  /* Level-up celebration (never on first load). */
  useEffect(() => {
    const prev = prevLevelRef.current;
    prevLevelRef.current = level;
    if (level > prev) {
      setLevelUpFor(level);
      if (state.soundOn) playLevelUp();
      try { navigator.vibrate?.([20, 40, 20]); } catch { /* unsupported */ }
    }
  }, [level, state.soundOn]);

  /* Achievement unlock toasts + unlock dates (only stamps genuinely new unlocks). */
  useEffect(() => {
    const fresh = state.unlockedAchievements.filter((id) => !prevAchRef.current.has(id));
    if (fresh.length > 0) {
      const now = Date.now();
      setUnlockDates((prev) => {
        const next = { ...prev };
        for (const id of fresh) if (!next[id]) next[id] = now;
        return next;
      });
      for (const id of fresh) {
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) pushToast({ icon: def.icon, title: `Achievement: ${def.title}`, body: def.description });
      }
    }
    prevAchRef.current = new Set(state.unlockedAchievements);
  }, [state.unlockedAchievements, pushToast, setUnlockDates]);

  const prog = levelProgress(state.points);
  const pct = prog.nextAt === null ? 100 : Math.round((prog.intoLevel / prog.span) * 100);
  const lockedBases = BASE_COLORS.filter((b) => b.unlockLevel > level);
  const flameSize = 1 + Math.min(state.streak, 14) * 0.09;

  const goToCodex = (id: string) => {
    setCodexFocus(id);
    setTab('codex');
    clearPopup();
  };

  const handleExport = () => {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'colour-mix-progress.json';
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ icon: '⬇', title: 'Progress exported', body: 'colour-mix-progress.json downloaded' });
    } catch {
      pushToast({ icon: '⚠️', title: 'Export failed' });
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (importState(parsed)) {
        setIngredients([]);
        pushToast({ icon: '⬆', title: 'Progress imported', body: 'Your save has been restored.' });
      } else {
        pushToast({ icon: '⚠️', title: 'Import failed', body: 'That file is not a Colour Mix save.' });
      }
    } catch {
      pushToast({ icon: '⚠️', title: 'Import failed', body: 'Could not read that file.' });
    }
  };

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
          <span className="stat-chip" aria-label={`${state.points} points`}>⭐ <AnimatedNumber value={state.points} /> pts</span>
          <span className="stat-chip" aria-label={`${state.discoveries.length} colours discovered`}>
            🎨 {state.discoveries.length}
          </span>
          {state.combo > 1 && (
            <span className="stat-chip" aria-label={`Combo times ${state.combo}`}>⚡ Combo ×{state.combo}</span>
          )}
          <span className="stat-chip" aria-label={`Daily streak ${state.streak} days`}
            title={state.streak >= 7 ? 'Week of Colour achieved! 📅' : state.streak >= 3 ? 'On a Roll! Next: 7 days 📅' : 'Complete the daily to grow your streak'}>
            <span className="flame" style={{ fontSize: `${flameSize}rem` }} aria-hidden="true">🔥</span> {state.streak}d
          </span>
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
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <SettingsMenu
            soundOn={state.soundOn}
            onToggleSound={toggleSound}
            colorBlind={colorBlind}
            onToggleColorBlind={() => setColorBlind((v) => !v)}
            onOpenShortcuts={() => setShowShortcuts(true)}
            onExport={handleExport}
            onImportFile={(f) => void handleImportFile(f)}
            discoveryCount={state.discoveries.length}
            points={state.points}
            onResetConfirmed={() => {
              reset();
              setIngredients([]);
              setStatus({ text: 'Progress reset. Fresh bowl, fresh colours!', kind: '' });
              pushToast({ icon: '🧹', title: 'Progress reset', body: 'A fresh bowl awaits.' });
            }}
          />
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

      <main key={tab}>
        {tab === 'mix' && (
          <div role="tabpanel" id="panel-mix" aria-labelledby="tab-mix">
            <MixView ingredients={ingredients} setIngredients={setIngredients} status={status} setStatus={setStatus}
              colorBlind={colorBlind} onGoCodex={goToCodex} />
          </div>
        )}
        {tab === 'codex' && (
          <div role="tabpanel" id="panel-codex" aria-labelledby="tab-codex"><Codex focusId={codexFocus} /></div>
        )}
        {tab === 'challenges' && (
          <div role="tabpanel" id="panel-challenges" aria-labelledby="tab-challenges">
            <Challenges ingredients={ingredients} />
          </div>
        )}
        {tab === 'achievements' && (
          <div role="tabpanel" id="panel-achievements" aria-labelledby="tab-achievements">
            <AchievementsPanel unlockDates={unlockDates} />
          </div>
        )}
      </main>

      <footer className="footer-note">
        Progress auto-saves locally · export/import in ⚙️ Settings · press <kbd>?</kbd> for shortcuts ·
        mixed in OKLab over 4,096 buckets.
      </footer>

      {lastPopup && <DiscoveryPopup discovery={lastPopup} onClose={clearPopup} onViewCodex={goToCodex} />}
      {levelUpFor !== null && <LevelUpModal level={levelUpFor} onClose={() => setLevelUpFor(null)} />}
      {showShortcuts && (
        <ShortcutsOverlay onClose={() => setShowShortcuts(false)} />
      )}
      {!onboarded && <Onboarding onDone={() => setOnboarded(true)} />}
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </GameProvider>
  );
}
