import { useCallback, useEffect, useState } from 'react';
import { api, type HistoryState } from '../api';
import { toast } from './Toast';

const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);
const MOD = isMac ? 'Cmd' : 'Ctrl';

/**
 * Undo and Redo for any change on any page. Keyboard: Cmd+Z / Shift+Cmd+Z (Ctrl on other computers),
 * except while typing in a text box, where those keys undo the typing as usual.
 */
export default function UndoRedo() {
  const [state, setState] = useState<HistoryState | null>(null);
  const load = useCallback(() => api.history().then(setState).catch(() => undefined), []);

  const go = useCallback(async (which: 'undo' | 'redo') => {
    try {
      const before = await api.history();
      const label = which === 'undo' ? before.undoLabel : before.redoLabel;
      if (!label) return;
      setState(await (which === 'undo' ? api.undo() : api.redo()));
      window.dispatchEvent(new Event('history-changed'));
      window.dispatchEvent(new Event('tasks-changed'));
      window.dispatchEvent(new Event('braindump-changed'));
      toast(`${which === 'undo' ? 'Undone' : 'Redone'}: ${label}`);
    } catch (e) {
      toast((e as Error).message);
      load();
    }
  }, [load]);

  useEffect(() => {
    load();
    window.addEventListener('app-activity', load);
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' && e.key.toLowerCase() !== 'y') return;
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      go(e.key.toLowerCase() === 'y' || e.shiftKey ? 'redo' : 'undo');
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('app-activity', load);
      window.removeEventListener('keydown', onKey);
    };
  }, [load, go]);

  return (
    <div className="undo-redo" role="group" aria-label="Undo and redo">
      <button
        disabled={!state?.canUndo}
        onClick={() => go('undo')}
        data-tip={state?.canUndo ? `Undo: ${state.undoLabel} (${MOD}+Z)` : 'Nothing to undo'}
        aria-label="Undo"
      >
        ↶ Undo
      </button>
      <button
        disabled={!state?.canRedo}
        onClick={() => go('redo')}
        data-tip={state?.canRedo ? `Redo: ${state.redoLabel} (Shift+${MOD}+Z)` : 'Nothing to redo'}
        aria-label="Redo"
      >
        ↷ Redo
      </button>
    </div>
  );
}
