import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Trash2, History } from 'lucide-react';
import Modal from '../../../components/Modal';
import Alert from '../../../components/Alert';
import { deleteContribution, listContributions, type Contribution, type Goal } from '../../../api/goals';
import { errorMessage } from '../../../api/client';
import { formatDate, useMoney } from '../../../utils/format';

interface Props {
  goal: Goal | null;
  onClose: () => void;
  /** Called after an entry is removed so the page can refresh its totals. */
  onChanged: (message: string) => void;
}

export default function GoalHistoryModal({ goal, onClose, onChanged }: Props) {
  const money = useMoney();
  const [items, setItems] = useState<Contribution[] | null>(null);
  const [error, setError] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!goal) return;
    let current = true;
    setItems(null);
    setError('');
    setConfirmId(null);
    listContributions(goal.id)
      .then((r) => current && setItems(r.items))
      .catch((e) => current && setError(errorMessage(e)));
    return () => {
      current = false;
    };
  }, [goal]);

  if (!goal) return null;

  async function remove(c: Contribution) {
    if (!goal) return;
    setBusyId(c.id);
    setError('');
    try {
      const r = await deleteContribution(goal.id, c.id);
      setItems((list) => list?.filter((x) => x.id !== c.id) ?? null);
      setConfirmId(null);
      onChanged(r.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Modal open title={`${goal.name} — history`} onClose={onClose} size="lg">
      {error && <Alert tone="error">{error}</Alert>}
      {!items ? (
        <div className="skeleton-list">{[0, 1, 2].map((i) => <span key={i} />)}</div>
      ) : items.length === 0 ? (
        <div className="empty">
          <History size={26} />
          <p>No money added yet.</p>
        </div>
      ) : (
        <ul className="ghist">
          {items.map((c) => (
            <li key={c.id} className={`ghist__item ghist__item--${c.type}`}>
              <span className="ghist__icon" aria-hidden="true">
                {c.type === 'deposit' ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />}
              </span>
              <div className="ghist__main">
                <strong>{c.note || (c.type === 'deposit' ? 'Added money' : 'Withdrew money')}</strong>
                <small>{formatDate(c.date)}</small>
              </div>
              <b className="ghist__amount">
                {c.type === 'deposit' ? '+' : '−'}
                {money(c.amount)}
              </b>
              {confirmId === c.id ? (
                <span className="ghist__confirm">
                  <button className="btn btn--danger btn--xs" onClick={() => remove(c)} disabled={busyId === c.id}>
                    {busyId === c.id ? <span className="spinner" /> : 'Remove'}
                  </button>
                  <button className="btn btn--outline btn--xs" onClick={() => setConfirmId(null)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button className="icon-action icon-action--danger" onClick={() => setConfirmId(c.id)} aria-label="Remove this entry" title="Remove">
                  <Trash2 size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="modal__actions">
        <button className="btn btn--outline" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
