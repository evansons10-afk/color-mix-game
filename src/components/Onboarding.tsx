import { useState } from 'react';

const STEPS = [
  {
    icon: '🎨', title: '1 · Pick colours from the tray',
    body: 'Tap — or drag with mouse or finger — base colours into your bowl. Tap again for another drop. Red, yellow, blue, white and black are your starters.',
  },
  {
    icon: '🥣', title: '2 · Tune the drops in the bowl',
    body: 'Each drop is a dash of colour. Use the sliders or tap drop dots to remove one. The liquid blends live in OKLab space and predicts your result.',
  },
  {
    icon: '✨', title: '3 · Press Mix! to discover',
    body: 'Every new shade you create joins your Codex and earns points and XP. Save favourites to your palette, chain them, and chase Legendary colours!',
  },
];

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <div className="overlay" role="presentation">
      <div className="popup" role="dialog" aria-modal="true" aria-labelledby="onboard-title">
        <div style={{ fontSize: '3rem' }} aria-hidden="true">{current.icon}</div>
        <h2 id="onboard-title" style={{ margin: '6px 0' }}>{current.title}</h2>
        <p className="muted">{current.body}</p>
        <div className="onboard-steps" aria-hidden="true">
          {STEPS.map((_, i) => <i key={i} className={i === step ? 'on' : ''} />)}
        </div>
        <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" className="btn" onClick={onDone}>Skip tour</button>
          <button type="button" className="btn btn-primary" autoFocus
            onClick={() => (last ? onDone() : setStep(step + 1))}>
            {last ? 'Start mixing 🎉' : 'Next →'}
          </button>
        </div>
        <p className="muted" style={{ fontSize: '.78rem' }}>Step {step + 1} of {STEPS.length} · press ? any time for shortcuts</p>
      </div>
    </div>
  );
}
