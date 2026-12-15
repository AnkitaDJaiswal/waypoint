import { useEffect, useRef, useState } from 'react';

type Props = {
  text: string;
  /** Saves the new text. Only called when it really changed and isn't empty. */
  onSave: (text: string) => void;
  className?: string;
  label: string;
};

/**
 * In plain words: a piece of text you can double-click to edit, the same way everywhere in the app.
 * Double-click → it turns into a box. Enter (or clicking away) saves, Esc cancels.
 */
export default function EditableText({ text, onSave, className = 'task-title', label }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(text);
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => setValue(text), [text]);
  useEffect(() => {
    if (editing) box.current?.select();
  }, [editing]);

  const save = () => {
    setEditing(false);
    const t = value.trim();
    if (t && t !== text) onSave(t);
    else setValue(text);
  };

  if (editing) {
    return (
      <input ref={box} className="task-edit" value={value} aria-label={label}
        onChange={(e) => setValue(e.target.value)} onBlur={save}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') { setValue(text); setEditing(false); }
        }} />
    );
  }
  return (
    <span className={className} title="Double-click to edit"
      onDoubleClick={(e) => { e.stopPropagation(); setEditing(true); }}>
      {text}
    </span>
  );
}
