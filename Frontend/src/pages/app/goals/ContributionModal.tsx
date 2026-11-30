import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Plus, Minus } from 'lucide-react';
import Modal from '../../../components/Modal';
import Alert from '../../../components/Alert';
import { addContribution, type Goal } from '../../../api/goals';
import { ApiError, errorMessage } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { today, useMoney } from '../../../utils/format';

interface Props {
  goal: Goal | null;
  mode: 'deposit' | 'withdrawal';
  onClose: () => void;
  onSaved: (message: string, justCompleted: boolean, goal: Goal) => void;
}

export default function ContributionModal({ goal, mode: initialMode, onClose, onSaved }: Props) {
  const { user } = useAuth();
  const money = useMoney();
  const [mode, setMode] = useState(initialMode);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!goal) return;
    setMode(initialMode);
    setAmount('');
    setDate(today());
    setNote('');
    setErrors({});
    setError('');
  }, [goal, initialMode]);

  if (!goal) return null;

  const n = Number(amount) || 0;
  const after = Math.max(0, mode === 'deposit' ? goal.savedAmount + n : goal.savedAmount - n);
  const afterPct = Math.min(100, (after / goal.targetAmount) * 100);
  const isDeposit = mode === 'deposit';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!goal) return;
    const er: Record<string, string> = {};
    if (!amount || !Number.isFinite(n) || n <= 0) er.amount = 'Enter an amount greater than 0';
    else if (!isDeposit && n > goal.savedAmount) er.amount = `You can withdraw at most ${money(goal.savedAmount)}`;
    if (!date) er.date = 'Choose a date';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    setError('');
    try {
      const r = await addContribution(goal.id, { type: mode, amount: Math.round(n * 100) / 100, date, note: note.trim() });
      onSaved(r.message, r.justCompleted, r.goal);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={goal.name} onClose={onClose}>
      <form className={`tx-form ${isDeposit ? 'tx-form--income' : 'tx-form--expense'}`} onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <div className="type-switch" role="radiogroup" aria-label="Add or withdraw">
          <button type="button" role="radio" aria-checked={isDeposit} className={isDeposit ? 'on income' : ''} onClick={() => setMode('deposit')}>
            <ArrowDownToLine size={18} /> Add money
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!isDeposit}
            className={!isDeposit ? 'on expense' : ''}
            onClick={() => setMode('withdrawal')}
            disabled={goal.savedAmount <= 0}
            title={goal.savedAmount <= 0 ? 'Nothing saved yet' : undefined}
          >
            <ArrowUpFromLine size={18} /> Withdraw
          </button>
        </div>

        <div className={`field-group amount-field ${errors.amount ? 'has-error' : ''}`}>
          <label htmlFor="c-amount">Amount</label>
          <div className="amount-input">
            <span>{isDeposit ? '+' : '−'}</span>
            <input id="c-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={(e) => { setAmount(e.target.value); setErrors((x) => ({ ...x, amount: '' })); }} autoFocus />
            <em>{user?.currency ?? 'USD'}</em>
          </div>
          {errors.amount && <p className="field-error">{errors.amount}</p>}
          {isDeposit && goal.remaining > 0 && (
            <button type="button" className="auth-link" onClick={() => setAmount(String(goal.remaining))}>
              Add the remaining {money(goal.remaining)}
            </button>
          )}
        </div>

        <div className="cprev">
          <div className="cprev__row">
            <span>After this</span>
            <b>
              {money(after)} <em>of {money(goal.targetAmount)}</em>
            </b>
          </div>
          <div className="gbar">
            <span className="gbar__now" style={{ width: `${Math.min(100, goal.percent)}%` }} />
            <span className={`gbar__after ${isDeposit ? '' : 'gbar__after--down'}`} style={{ width: `${afterPct}%` }} />
          </div>
          {isDeposit && after >= goal.targetAmount && goal.savedAmount < goal.targetAmount && <p className="cprev__win">🎉 This completes your goal!</p>}
        </div>

        <div className="form-grid">
          <div className={`field-group ${errors.date ? 'has-error' : ''}`}>
            <label htmlFor="c-date">Date</label>
            <div className="input-wrap input-wrap--plain">
              <input id="c-date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
            </div>
            {errors.date && <p className="field-error">{errors.date}</p>}
          </div>
          <div className="field-group">
            <label htmlFor="c-note">Note (optional)</label>
            <div className="input-wrap input-wrap--plain">
              <input id="c-note" maxLength={120} placeholder={isDeposit ? 'e.g. Monthly transfer' : 'e.g. Paid for flights'} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="modal__actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button className={`btn ${isDeposit ? 'btn--blue' : 'btn--red'}`} disabled={busy}>
            {busy ? <span className="spinner" /> : isDeposit ? <Plus size={16} /> : <Minus size={16} />}
            {isDeposit ? 'Add money' : 'Withdraw'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
