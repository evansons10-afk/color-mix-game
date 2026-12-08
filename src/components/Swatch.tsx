import { textOn } from '../lib/colorMath';
import type { Rgb } from '../types';

interface Props {
  name: string;
  hex: string;
  rgb: Rgb;
  onClick?: () => void;
  locked?: boolean;
  unlockLevel?: number;
  draggableId?: string;
  onDragStart?: (id: string) => void;
  label?: string;
  className?: string;
}

/** A tappable/draggable colour chip. Name + hex are always in text, never colour alone. */
export default function Swatch({ name, hex, rgb, onClick, locked, unlockLevel, draggableId, onDragStart, label, className }: Props) {
  const fg = textOn(rgb);
  return (
    <button
      type="button"
      className={`swatch-btn ${locked ? 'locked' : ''} ${className ?? ''}`}
      style={{ background: hex, color: fg }}
      onClick={onClick}
      disabled={locked}
      draggable={!locked && !!draggableId}
      onDragStart={(e) => {
        if (draggableId) {
          e.dataTransfer.setData('text/plain', draggableId);
          e.dataTransfer.effectAllowed = 'copy';
          onDragStart?.(draggableId);
        }
      }}
      aria-label={label ?? (locked
        ? `${name}, unlocks at level ${unlockLevel ?? '?'}`
        : `Add ${name} (${hex}) to the mixing bowl`)}
      title={locked ? `Unlocks at level ${unlockLevel}` : `${name} ${hex} — tap or drag into the bowl`}
    >
      <span aria-hidden="true">{locked ? '🔒' : name}</span>
      {locked && <span className="lock" aria-hidden="true">🔒</span>}
    </button>
  );
}
