import { useState } from 'react';
import { api, formatDate, formatNumber, todayIso, type GoalDetail } from '../../api';

type Props = { goal: GoalDetail; onChanged: (g: GoalDetail) => void; onError: (message: string) => void };

export default function ProgressLog({ goal, onChanged, onError }: Props) {
  const [date, setDate] = useState(todayIso());
  const [kind, setKind] = useState<'ADD' | 'SET'>('ADD');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const unit = goal.summary.metricUnit ?? '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (amount.trim() === '' || Number.isNaN(value)) return;
    try {
      onChanged(await api.logProgress(goal.summary.id, { date, kind, amount: value, note }));
      setAmount('');
      setNote('');
    } catch (err) {
      onError((err as Error).message);
    }
  };

  return (
    <div className="panel">
      <h2>Progress log</h2>
      <form className="add-row" onSubmit={submit}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        <select value={kind} onChange={(e) => setKind(e.target.value as 'ADD' | 'SET')} aria-label="Kind">
          <option value="ADD">Add</option>
          <option value="SET">Set total to</option>
        </select>
        <input className="narrow" inputMode="decimal" placeholder={unit || 'amount'} value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount" />
        <input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" className="primary">Log</button>
      </form>

      {goal.progress.length === 0 ? (
        <p className="empty">Nothing logged yet.</p>
      ) : (
        <table className="log">
          <thead>
            <tr><th>Date</th><th>Change</th><th>Total</th><th>Note</th><th /></tr>
          </thead>
          <tbody>
            {[...goal.progress].reverse().map((p) => (
              <tr key={p.id}>
                <td>{formatDate(p.date)}</td>
                <td>{p.kind === 'ADD' ? `${p.amount >= 0 ? '+' : ''}${formatNumber(p.amount)}` : `= ${formatNumber(p.amount)}`} {unit}</td>
                <td>{formatNumber(p.totalAfter)} {unit}</td>
                <td className="muted">{p.note}</td>
                <td>
                  <button className="row-tools-btn" aria-label="Delete entry" onClick={async () => {
                    try { onChanged(await api.deleteProgress(p.id)); } catch (err) { onError((err as Error).message); }
                  }}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
