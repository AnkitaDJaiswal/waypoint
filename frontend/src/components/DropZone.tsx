import { useState, type ReactNode } from 'react';

type Props = { onDropTask: (taskId: number) => void; className?: string; label: string; children: ReactNode };

/** An area you can drag a task onto. */
export default function DropZone({ onDropTask, className, label, children }: Props) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={`drop-zone ${over ? 'over' : ''} ${className ?? ''}`}
      aria-label={label}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('text/task-id')) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const id = Number(e.dataTransfer.getData('text/task-id'));
        if (id) onDropTask(id);
      }}
    >
      {children}
    </div>
  );
}
