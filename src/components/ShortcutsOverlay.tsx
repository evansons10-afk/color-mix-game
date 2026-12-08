export default function ShortcutsOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay" role="presentation" onClick={onClose}>
      <div className="popup" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title"
        onClick={(e) => e.stopPropagation()} style={{ textAlign: 'left' }}>
        <h2 id="shortcuts-title" style={{ marginTop: 0 }}>⌨️ Keyboard shortcuts</h2>
        <table className="shortcuts-table">
          <tbody>
            <tr><td><kbd>Space</kbd> / <kbd>Enter</kbd></td><td>Mix the bowl</td></tr>
            <tr><td><kbd>1</kbd>–<kbd>9</kbd></td><td>Add tray colour by number</td></tr>
            <tr><td><kbd>Backspace</kbd></td><td>Undo bowl change</td></tr>
            <tr><td><kbd>C</kbd></td><td>Clear the bowl</td></tr>
            <tr><td><kbd>?</kbd></td><td>This help</td></tr>
            <tr><td><kbd>Esc</kbd></td><td>Close dialogs</td></tr>
          </tbody>
        </table>
        <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>Got it</button>
        </div>
      </div>
    </div>
  );
}
