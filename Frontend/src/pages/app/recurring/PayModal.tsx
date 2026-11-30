import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import Modal from '../../../components/Modal';
import Alert from '../../../components/Alert';
import { payRecurring, type RecurringPayment } from '../../../api/recurring';
import type { BudgetAlert } from '../../../api/budgets';
import { ApiError, errorMessage } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { formatDate, today, useMoney } from '../../../utils/format';

interface Props {
  payment: RecurringPayment | null;
  onClose: () => void;
  onPaid: (message: string, alert: BudgetAlert | null) => void;
}

/** Confirm a payment: the amount can differ (e.g. a utility bill) and the date defaults sensibly. */
export default function PayModal({ payment, onClose, onPaid }: Props) {
  const { user } = useAuth();
  const money = useMoney();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!payment) return;
    setAmount(String(payment.amount));
    setDate(payment.nextDueDate <= today() ? payment.nextDueDate : today());
    setErrors({});
    setError('');
  }, [payment]);

  if (!payment) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!payment) return;
    const n = Number(amount);
    const er: Record<string, string> = {};
    if (!amount || !Number.isFinite(n) || n <= 0) er.amount = 'Enter an amount greater than 0';
    if (!date) er.date = 'Choose a date';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    setError('');
    try {
      const r = await payRecurring(payment.id, { amount: Math.round(n * 100) / 100, date });
      onPaid(r.message, r.budgetAlert);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={`Pay ${payment.name}`} onClose={onClose}>
      <form className="tx-form tx-form--expense" onSubmit={onSubmit} noValidate>
        <p className="modal__text">
          Due {formatDate(payment.nextDueDate)}. This records an expense and moves the payment to its next due date.
        </p>
        {error && <Alert tone="error">{error}</Alert>}
        <div className={`field-group amount-field ${errors.amount ? 'has-error' : ''}`}>
          <label htmlFor="p-amount">Amount paid</label>
          <div className="amount-input">
            <span>−</span>
            <input id="p-amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
            <em>{user?.currency ?? 'USD'}</em>
          </div>
          {errors.amount && <p className="field-error">{errors.amount}</p>}
          {Number(amount) !== payment.amount && Number(amount) > 0 && (
            <p className="field-hint">Usually {money(payment.amount)}. The regular amount stays the same.</p>
          )}
        </div>
        <div className={`field-group ${errors.date ? 'has-error' : ''}`}>
          <label htmlFor="p-date">Paid on</label>
          <div className="input-wrap input-wrap--plain">
            <input id="p-date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </div>
          {errors.date && <p className="field-error">{errors.date}</p>}
        </div>
        <div className="modal__actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--red" disabled={busy}>
            {busy ? <span className="spinner" /> : <CheckCircle2 size={16} />} Mark as paid
          </button>
        </div>
      </form>
    </Modal>
  );
}
