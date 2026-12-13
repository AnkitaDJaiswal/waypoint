/**
 * In plain words: the ☰ icon that hides or shows the Backlog Tasks List, like the menu icon in a chat app.
 * It is light blue while the list is shown. Used on the Backlog Planning tab and in the Open Week window.
 */
export default function BacklogToggle({ hidden, onToggle }: { hidden: boolean; onToggle: () => void }) {
  const tip = hidden ? 'Show Backlog Tasks List' : 'Hide Backlog Tasks List';
  return (
    <button type="button" className={`backlog-toggle ${hidden ? '' : 'on'}`} onClick={onToggle}
      title={tip} aria-label={tip} aria-pressed={!hidden}>
      ☰
    </button>
  );
}
