import { useEffect, useRef, useState } from 'react';

interface Props {
  soundOn: boolean;
  onToggleSound: () => void;
  colorBlind: boolean;
  onToggleColorBlind: () => void;
  onOpenShortcuts: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onResetConfirmed: () => void;
  discoveryCount: number;
  points: number;
}

export default function SettingsMenu(props: Props) {
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetText, setResetText] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const canReset = resetText === 'RESET';

  return (
    <div className="menu-wrap" ref={wrapRef}>
      <button type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((v) => !v)} aria-label="Settings menu" title="Settings">
        ⚙️
      </button>
      {open && (
        <div className="menu" role="menu" aria-label="Settings">
          <button type="button" role="menuitem" onClick={() => props.onToggleSound()}>
            <span>🔊 Sound effects</span><span aria-hidden="true">{props.soundOn ? 'On ✓' : 'Off'}</span>
          </button>
          <button type="button" role="menuitem" onClick={() => props.onToggleColorBlind()}>
            <span>🏷️ Always show names + hex</span><span aria-hidden="true">{props.colorBlind ? 'On ✓' : 'Off'}</span>
          </button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); props.onOpenShortcuts(); }}>
            <span>⌨️ Keyboard shortcuts</span><span aria-hidden="true">?</span>
          </button>
          <div className="menu-sep" role="separator" />
          <button type="button" role="menuitem" onClick={() => { setOpen(false); props.onExport(); }}>
            <span>⬇ Export progress (JSON)</span>
          </button>
          <button type="button" role="menuitem" onClick={() => fileRef.current?.click()}>
            <span>⬆ Import progress (JSON)</span>
          </button>
          <input
            ref={fileRef} type="file" accept="application/json,.json" hidden
            aria-label="Choose a progress JSON file to import"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) props.onImportFile(f);
              e.target.value = '';
              setOpen(false);
            }}
          />
          <div className="menu-sep" role="separator" />
          <button type="button" role="menuitem" className="menu-danger"
            onClick={() => { setOpen(false); setResetText(''); setConfirmReset(true); }}>
            <span>🗑️ Reset progress…</span>
          </button>
        </div>
      )}

      {confirmReset && (
        <div className="overlay" role="presentation" onClick={() => setConfirmReset(false)}>
          <div className="popup" role="alertdialog" aria-modal="true" aria-labelledby="reset-title"
            onClick={(e) => e.stopPropagation()}>
            <h2 id="reset-title">Reset all progress?</h2>
            <p className="muted">
              This permanently deletes your {props.discoveryCount} discoveries, {props.points} points,
              palette and streak. This cannot be undone.
            </p>
            <p className="muted" style={{ marginBottom: 4 }}>Type <kbd>RESET</kbd> to confirm:</p>
            <input className="text-input reset-input" value={resetText} autoFocus
              onChange={(e) => setResetText(e.target.value.toUpperCase())}
              aria-label="Type RESET to confirm resetting progress"
              placeholder="RESET" />
            <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
              <button type="button" className="btn" onClick={() => setConfirmReset(false)}>Cancel</button>
              <button type="button" className="btn btn-danger" disabled={!canReset}
                title={canReset ? 'Permanently reset everything' : 'Type RESET first'}
                onClick={() => { props.onResetConfirmed(); setConfirmReset(false); }}>
                Yes, reset everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
