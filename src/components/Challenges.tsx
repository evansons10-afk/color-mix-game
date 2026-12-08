import { useState } from 'react';
import { useGame } from '../hooks/useGameState';
import { dailyTarget, randomTarget } from '../lib/challenges';
import { mixWeighted, rgbToHex, textOn, todayKey } from '../lib/colorMath';
import { nameColor } from '../lib/naming';
import type { ChallengeOutcome, Ingredient, Rgb } from '../types';

interface Props {
  ingredients: Ingredient[];
}

function TargetCard({ title, target, subtitle, played, disabledReason, onSubmit, result }: {
  title: string;
  target: Rgb;
  subtitle: string;
  played?: boolean;
  disabledReason?: string;
  onSubmit: () => ChallengeOutcome | null;
  result: ChallengeOutcome | null;
}) {
  const hex = rgbToHex(target);
  const name = nameColor(target);
  const handle = () => onSubmit();
  return (
    <section className="panel" aria-labelledby={`${title}-heading`}>
      <h2 id={`${title}-heading`} className="tray-label" style={{ marginBottom: 4 }}>{title}</h2>
      <p className="muted" style={{ marginTop: 0 }}>{subtitle}</p>
      <div className="vs-swatch" style={{ background: hex, color: textOn(target) }} role="img"
        aria-label={`Target colour ${name}, ${hex}`}>
        <span>🎯 {name}<br /><small>{hex}</small></span>
      </div>
      {played && <p className="muted" role="status">✅ Daily completed — come back tomorrow for a new colour.</p>}
      <button type="button" className="btn btn-primary" onClick={handle}
        disabled={!!played || !!disabledReason}>
        Submit my mix
      </button>
      {disabledReason && <p className="muted">{disabledReason}</p>}
      {result && (
        <p role="status" style={{ fontWeight: 700, marginTop: 12 }}>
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
  const today = todayKey();
  const daily = dailyTarget(today);
  const dailyDone = state.lastDailyDate === today;

  const preview = ingredients.length
    ? mixWeighted(ingredients.map((i) => ({ rgb: i.rgb, weight: i.drops })))
    : null;

  const needMix = ingredients.length < 2
    ? 'Add at least 2 colours in the Mix tab first, then come back to submit.'
    : undefined;

  return (
    <div className="view">
      <section className="panel" aria-labelledby="how-heading">
        <h2 id="how-heading" className="tray-label">How challenges work</h2>
        <p className="muted" style={{ marginBottom: 0 }}>
          Build a mix in the Mix tab, then submit it here. Score comes from accuracy (ΔE in
          OKLab space — lower is closer) minus a small cost per drop used. A ΔE under 3 is a
          perfect match. Your current bowl preview matches what will be submitted.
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
          subtitle={`Same colour for everyone today (${today}). Streak: ${state.streak} day${state.streak === 1 ? '' : 's'} 🔥`}
          played={dailyDone}
          disabledReason={needMix}
          result={dailyResult}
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
