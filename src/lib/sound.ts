/** Tiny Web Audio blips — no audio files, off unless the player enables sound. */
let ctx: AudioContext | null = null;

function audioCtx(): AudioContext | null {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = ctx ?? new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, at: number, dur = 0.18, type: OscillatorType = 'sine', vol = 0.1) {
  const ac = audioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const start = ac.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

/** Short liquid "blip" when a drop lands — pitch rises slightly with drop count. */
export function playDrop(dropIndex = 1): void {
  tone(320 + Math.min(dropIndex, 10) * 35, 0, 0.12, 'sine', 0.09);
  tone(640 + Math.min(dropIndex, 10) * 55, 0.03, 0.07, 'triangle', 0.04);
}

/** Swirl sweep while mixing. */
export function playMix(): void {
  const ac = audioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const start = ac.currentTime;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(200, start);
  osc.frequency.exponentialRampToValueAtTime(520, start + 0.35);
  osc.frequency.exponentialRampToValueAtTime(300, start + 0.65);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.09, start + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + 0.72);
}

export function playDiscovery(legendary = false): void {
  const notes = legendary ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99];
  notes.forEach((freq, i) => tone(freq, i * 0.09, 0.22, 'sine', 0.12));
}

export function playLevelUp(): void {
  [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.1, 0.28, 'triangle', 0.1));
}

export function playError(): void {
  tone(180, 0, 0.14, 'square', 0.05);
}
