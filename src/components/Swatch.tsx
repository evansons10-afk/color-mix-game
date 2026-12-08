import type { MouseEvent as ReactMouseEvent } from 'react';
import { textOn } from '../lib/colorMath';
import type { Rgb } from '../types';

interface Props {
  name: string;
  hex: string;
  rgb: Rgb;
  onClick?: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  locked?: boolean;
  unlockLevel?: number;
  /** drag handled by the parent wrapper via Pointer Events (see MixView) */
  draggableId?: string;
  onDragStart?: (id: string) => void;
  label?: string;
  className?: string;
  /** colour-blind-friendly mode: always render name + hex under the drop */
  showLabels?: boolean;
  /** small keyboard hint number (1–9) shown on tray swatches */
  hotkey?: string;
}

/** A glossy paint-drop swatch. Name + hex are always available to AT; visible
 *  labels appear in colour-blind mode or when `showLabels` is set. */
export default function Swatch({ name, hex, rgb, onClick, locked, unlockLevel, label, className, showLabels, hotkey }: Props) {
  const fg = textOn(rgb);
  return (
    <button
      type="button"
      className={`swatch-btn drop ${locked ? 'locked' : ''} ${className ?? ''}`}
      style={locked ? undefined : { background: hex, color: fg }}
      onClick={onClick}
      disabled={locked}
      aria-label={label ?? (locked
        ? `${name}, unlocks at level ${unlockLevel ?? '?'}`
        : `Add ${name} (${hex}) to the mixing bowl`)}
      title={locked ? `Unlocks at level ${unlockLevel}` : `${name} ${hex} — tap or drag into the bowl`}
    >
      <span className="drop-shine" aria-hidden="true" />
      <span className="drop-name" aria-hidden="true">
        {locked ? '🔒' : name}
      </span>
      {locked && (
        <span className="drop-lock-note" aria-hidden="true">Unlocks at Lv {unlockLevel}</span>
      )}
      {showLabels && !locked && (
        <span className="drop-hex" aria-hidden="true">{hex}</span>
      )}
      {hotkey && !locked && <span className="hotkey-badge" aria-hidden="true">{hotkey}</span>}
    </button>
  );
}
