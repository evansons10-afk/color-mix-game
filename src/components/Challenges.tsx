import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../hooks/useGameState';
import { dailyTarget, randomTarget } from '../lib/challenges';
import { deltaE, mixWeighted, rgbToHex, textOn, todayKey } from '../lib/colorMath';
import { nameColor } from '../lib/naming';
import type { ChallengeOutcome, Ingredient, Rgb } from '../types';

interface Props {
  ingredients: Ingredient[];
}

function accuracyFor(dE: number): { pct: number; stars: number } {
  return {
    pct: Math.max(0, Math.min(100, Math.round(100 - dE * 2.2))),
    stars: dE < 3 ? 3 : dE < 9 ? 2 : dE < 18 ? 1 : 0,
  };
}
const starString = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

/** Live ΔE accuracy meter for the current bowl vs a target, with a star rating. */
function AccuracyMeter({ target, preview, label }: { target: Rgb; preview: Rgb | null; label: string }) {
  if (!preview) return <p className="muted">{label}: add colours in the Mix tab to see your accuracy.</p>;
  const dE = deltaE(preview, target);
  const { pct, stars } = accuracyFor(dE);
  return (
    <div style={{ marginTop: 10 }} role="status">
      <div className="row spread" style={{ marginBottom: 4 }}>
        <strong>
          <span aria-hidden="true">🎯</span> Accuracy {pct}%
          <span className="stars" aria-label={`${stars} of 3 stars`}> {starString(stars)}</span>
        </strong>
        <span className="muted">ΔE {dE.toFixed(1)}</span>
      </div>
      <div className="meter-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
        aria-label={`${label} accuracy ${pct} percent, delta E ${dE.toFixed(1)}`}>
        <i className="meter-fill" style={{ width: `${pct}%`, background: rgbToHex(target) }} />
      </div>
      <p className="muted" style={{ margin: '4px 0 0' }}>
        {stars === 3 ? 'Perfect-match territory (ΔE < 3)!' : stars === 2 ? 'Very close — a drop or two away.' : stars === 1 ? 'In winning range (ΔE < 18).' : 'Keep adjusting — walk the hue wheel toward the target.'}
      </p>
    </div>
  );
}

function useCountdownToMidnight(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const ms = Math.max(0, end.getTime() - now.getTime());
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), s = Math.floor((ms % 60_000) / 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function TargetCard({ title, target, subtitle, played, disabledReason, onSubmit, result, preview }: {
  title: string;
  target: Rgb;
  subtitle: string;
  played?: boolean;
  disabledReason?: string;
  onSubmit: () => ChallengeOutcome | null;
  result: ChallengeOutcome | null;
  preview: Rgb | null;
}) {
  const hex = rgbToHex(target);
  const name = nameColor(target);
  const animClass = result ? (result.won ? 'challenge-ok' : 'challenge-no') : '';
  return (
    <section className={`panel ${animClass}`} aria-labelledby={`${title}-heading`}>
      <h2 id={`${title}-heading`} className="tray-label" style={{ marginBottom: 4 }}>{title}</h2>
      <p className="muted" style={{ marginTop: 0 }}>{subtitle}</p>
      <div className="vs-swatch" style={{ background: hex, color: textOn(target) }} role="img"
        aria-label={`Target colour ${name}, ${hex}`}>
        <span className="drop-shine" aria-hidden="true" style={{ width: '18%', height: '26%' }} />
        <span>🎯 {name}<br /><small>{hex}</small></span>
      </div>
      <AccuracyMeter target={target} preview={preview} label={title} />
      {played && <p className="muted" role="status">✅ Daily completed — come back tomorrow for a new colour.</p>}
      <div style={{ marginTop: 10 }}>
        <button type="button" className="btn btn-primary" onClick={() => onSubmit()}
          disabled={!!played || !!disabledReason}
          title={disabledReason ?? 'Submit the colours currently in your bowl'}>
          Submit my mix
        </button>
      </div>
      {disabledReason && <p className="muted">{disabledReason}</p>}
      {result && (
        <p role="status" style={{ fontWeight: 700, marginTop: 12 }}>
          <span className="stars" aria-hidden="true">{starString(result.perfect ? 3 : result.won ? 2 : result.deltaE < 30 ? 1 : 0)}</span>{' '}
          ΔE {result.deltaE} · {result.perfect ? '🎯 Perfect match! ' : result.won ? '🏆 Close enough to win! ' : 'Not quite — adjust and retry. '}
          +{result.points} pts
        </p>
      )}
    </section>
  );
}

export default function Challenges({ ingredients }: Props) {
  const { state, playChallenge } = useGame();
  const [freeTarget, setFreeTarget] = useState<Rgb>(() => randomTarget());
  const [freeResult, setFreeResult] = useState<ChallengeOutcome | null>(null);
  const [dailyResult, setDailyResult] = useState<ChallengeOutcome | null>(null);
  const countdown = useCountdownToMidnight();
  const today = todayKey();
  const daily = useMemo(() => dailyTarget(today), [today]);
  const dailyDone = state.lastDailyDate === today;

  const preview = ingredients.length
    ? mixWeighted(ingredients.map((i) => ({ rgb: i.rgb, weight: i.drops })))
    : null;

  const needMix = ingredients.length < 2
    ? 'Add at least 2 colours in the Mix tab first, then come back to submit.'
    : undefined;

  const nextMilestone = state.streak < 3 ? `Next streak reward at 3 days (On a Roll 🔥)` :
    state.streak < 7 ? `Next streak reward at 7 days (Week of Colour 📅)` : 'All streak rewards unlocked 👑';

  return (
    <div className="view">
      <section className="panel" aria-labelledby="how-heading">
        <h2 id="how-heading" className="tray-label">How challenges work</h2>
        <p className="muted" style={{ marginBottom: 0 }}>
          Build a mix in the Mix tab, then submit it here. The accuracy meter updates live as
          you tune drops (ΔE in OKLab — under 3 is a perfect match ★★★). Score = accuracy
          minus a small cost per drop used.
        </p>
        {preview && (
          <p role="status" style={{ fontWeight: 700 }}>
            Current bowl: {nameColor(preview)} ({rgbToHex(preview)}) ·{' '}
            {ingredients.reduce((s, i) => s + i.drops, 0)} drops
          </p>
        )}
      </section>

      <div className="mix-layout">
        <TargetCard
          title="🎯 Target Challenge"
          target={freeTarget}
          subtitle="A fresh target every time you roll. Retry as often as you like — each attempt scores."
          disabledReason={needMix}
          result={freeResult}
          preview={preview}
          onSubmit={() => {
            if (ingredients.length < 2) return null;
            const out = playChallenge(freeTarget, ingredients, false);
            setFreeResult(out);
            return out;
          }}
        />
        <TargetCard
          title="📅 Daily Challenge"
          target={daily}
          subtitle={`Same colour for everyone today (${today}). Streak: ${state.streak} day${state.streak === 1 ? '' : 's'} 🔥 — ${nextMilestone}. New daily in ${countdown}.`}
          played={dailyDone}
          disabledReason={needMix}
          result={dailyResult}
          preview={preview}
          onSubmit={() => {
            if (ingredients.length < 2 || dailyDone) return null;
            const out = playChallenge(daily, ingredients, true);
            setDailyResult(out);
            return out;
          }}
        />
      </div>

      <div className="row">
        <button type="button" className="btn" onClick={() => { setFreeTarget(randomTarget()); setFreeResult(null); }}>
          🎲 New random target
        </button>
        <span className="muted">
          Challenges played: {state.challengesPlayed} · won: {state.challengesWon} · perfect: {state.perfectMatches}
        </span>
      </div>
    </div>
  );
}
