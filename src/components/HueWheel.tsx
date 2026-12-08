import { hslToRgb, rgbToHex, TOTAL_BUCKETS } from '../lib/colorMath';
import type { Discovery } from '../types';

const SEGMENTS = 36; // 10° hue slices

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}
function ringSegment(cx: number, cy: number, rOuter: number, rInner: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, rOuter, a0);
  const [x1, y1] = polar(cx, cy, rOuter, a1);
  const [x2, y2] = polar(cx, cy, rInner, a1);
  const [x3, y3] = polar(cx, cy, rInner, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${x0} ${y0} A${rOuter} ${rOuter} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${rInner} ${rInner} 0 ${large} 0 ${x3} ${y3} Z`;
}

/** Hue wheel that fills a segment once any colour in that hue range is discovered. */
export default function HueWheel({ discoveries }: { discoveries: Discovery[] }) {
  const filled = new Array<boolean>(SEGMENTS).fill(false);
  for (const d of discoveries) {
    if (d.hsl.s < 0.08) continue; // neutrals don't fill hue segments
    filled[Math.floor((((d.hsl.h % 360) + 360) % 360) / 10) % SEGMENTS] = true;
  }
  const pct = ((discoveries.length / TOTAL_BUCKETS) * 100).toFixed(1);
  const huePct = Math.round((filled.filter(Boolean).length / SEGMENTS) * 100);
  return (
    <div>
      <div className="hue-wrap">
        <svg width="150" height="150" viewBox="0 0 150 150" role="img"
          aria-label={`Hue wheel: ${huePct}% of hue ranges discovered`}>
          <circle cx="75" cy="75" r="72" fill="var(--surface-2)" stroke="var(--line)" />
          {Array.from({ length: SEGMENTS }, (_, i) => {
            const a0 = (i / SEGMENTS) * 360 + 0.6;
            const a1 = ((i + 1) / SEGMENTS) * 360 - 0.6;
            const vivid = rgbToHex(hslToRgb({ h: i * 10 + 5, s: 0.65, l: 0.55 }));
            return (
              <path
                key={i}
                d={ringSegment(75, 75, 70, 38, a0, a1)}
                fill={filled[i] ? vivid : 'var(--surface)'}
                stroke="var(--line)"
                opacity={filled[i] ? 1 : 0.45}
              />
            );
          })}
          <circle cx="75" cy="75" r="34" fill="var(--surface)" stroke="var(--line)" />
          <text x="75" y="72" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--ink)">{pct}%</text>
          <text x="75" y="88" textAnchor="middle" fontSize="9" fill="var(--ink-2)">explored</text>
        </svg>
        <div style={{ width: '100%' }}>
          <h3 style={{ margin: '0 0 6px' }}>Colour-space progress</h3>
          <p className="muted" style={{ marginTop: 0 }}>
            {discoveries.length} of {TOTAL_BUCKETS.toLocaleString()} colour buckets discovered.
            Every distinct shade you mix fills the wheel — go hunt the rarer corners!
          </p>
          <div className="progress-track" role="progressbar" aria-valuenow={Number(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Colour space explored">
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="muted">Hue ranges found: {filled.filter(Boolean).length}/{SEGMENTS} ({huePct}%)</p>
        </div>
      </div>
    </div>
  );
}
