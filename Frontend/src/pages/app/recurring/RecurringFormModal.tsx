import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Save, Zap } from 'lucide-react';
import Modal from '../../../components/Modal';
import Alert from '../../../components/Alert';
import { CATEGORIES, PAYMENT_METHODS } from '../../../data/categories';
import { createRecurring, updateRecurring, FREQUENCY_LABEL, type Frequency, type RecurringPayment } from '../../../api/recurring';
import { ApiError, errorMessage } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { today, toISODate, useMoney } from '../../../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string, autoAdded: number) => void;
  editing?: RecurringPayment | null;
}

const FREQS: Frequency[] = ['weekly', 'monthly', 'quarterly', 'yearly'];
const PER_MONTH: Record<Frequency, number> = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
const oldestAllowed = () => toISODate(new Date(Date.now() - 60 * 86_400_000));

const empty = () => ({
  name: '',
  amount: '',
  category: '',
  frequency: 'monthly' as Frequency,
  nextDueDate: today(),
  endDate: '',
  paymentMethod: 'card',
  note: '',
  autoAdd: false,
  remindDays: 3,
});

export default function RecurringFormModal({ open, onClose, onSaved, editing }: Props) {
  const { user } = useAuth();
  const money = useMoney();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError('');
    setForm(
      editing
        ? {
            name: editing.name,
            amount: String(editing.amount),
            category: editing.category,
            frequency: editing.frequency,
            nextDueDate: editing.nextDueDate,
            endDate: editing.endDate ?? '',
            paymentMethod: editing.paymentMethod,
            note: editing.note,
            autoAdd: editing.autoAdd,
            remindDays: editing.remindDays,
          }
        : empty(),
    );
  }, [open, editing]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const amount = Number(form.amount);
  const isPastDue = form.nextDueDate && form.nextDueDate < today();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.name.trim()) er.name = 'Give it a name';
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) er.amount = 'Enter an amount greater than 0';
    if (!form.category) er.category = 'Choose a category';
    if (!form.nextDueDate) er.nextDueDate = 'Choose a date';
    else if (form.nextDueDate < oldestAllowed()) er.nextDueDate = "Can't be more than 60 days ago";
    if (form.endDate && form.endDate < form.nextDueDate) er.endDate = 'Must be after the next due date';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    setError('');
    const body = {
      name: form.name.trim(),
      amount: Math.round(amount * 100) / 100,
      category: form.category,
      frequency: form.frequency,
      nextDueDate: form.nextDueDate,
      endDate: form.endDate || null,
      paymentMethod: form.paymentMethod,
      note: form.note.trim(),
      autoAdd: form.autoAdd,
      remindDays: form.remindDays,
    };
    try {
      const r = editing ? await updateRecurring(editing.id, body) : await createRecurring(body);
      onSaved(r.message, r.autoAdded ?? 0);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={editing ? 'Edit regular payment' : 'New regular payment'} onClose={onClose} size="lg">
      <form className="tx-form tx-form--expense" onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <div className={`field-group ${errors.name ? 'has-error' : ''}`}>
          <label htmlFor="r-name">Name</label>
          <div className="input-wrap input-wrap--plain">
            <input id="r-name" maxLength={60} placeholder="e.g. Rent, Phone plan, Netflix" value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          </div>
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>

        <div className={`field-group amount-field ${errors.amount ? 'has-error' : ''}`}>
          <label htmlFor="r-amount">Amount</label>
          <div className="amount-input">
            <span>−</span>
            <input id="r-amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={form.amount} onChange={(e) => set('amount', e.target.value)} />
            <em>{user?.currency ?? 'USD'}</em>
          </div>
          {errors.amount && <p className="field-error">{errors.amount}</p>}
        </div>

        <div className="field-group">
          <label id="r-freq-label">How often?</label>
          <div className="seg seg--full" role="radiogroup" aria-labelledby="r-freq-label">
            {FREQS.map((f) => (
              <button type="button" key={f} role="radio" aria-checked={form.frequency === f} className={form.frequency === f ? 'on' : ''} onClick={() => set('frequency', f)}>
                {f === 'quarterly' ? 'Quarterly' : f[0].toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          {amount > 0 && form.frequency !== 'monthly' && (
            <p className="field-hint">
              {FREQUENCY_LABEL[form.frequency].every} · about {money(amount * PER_MONTH[form.frequency])} a month
            </p>
          )}
        </div>

        <div className={`field-group ${errors.category ? 'has-error' : ''}`}>
          <label id="r-cat-label">Category</label>
          <div className="cat-grid" role="radiogroup" aria-labelledby="r-cat-label">
            {CATEGORIES.expense.map((c) => (
              <button type="button" key={c.key} role="radio" aria-checked={form.category === c.key} className={`cat-chip ${form.category === c.key ? 'on' : ''}`} onClick={() => set('category', c.key)}>
                <c.icon size={18} />
                <span>{c.label}</span>
              </button>
            ))}
          </div>
          {errors.category && <p className="field-error">{errors.category}</p>}
        </div>

        <div className="form-grid">
          <div className={`field-group ${errors.nextDueDate ? 'has-error' : ''}`}>
            <label htmlFor="r-due">{editing ? 'Next due date' : 'First due date'}</label>
            <div className="input-wrap input-wrap--plain">
              <input id="r-due" type="date" min={oldestAllowed()} value={form.nextDueDate} onChange={(e) => set('nextDueDate', e.target.value)} />
            </div>
            {errors.nextDueDate && <p className="field-error">{errors.nextDueDate}</p>}
          </div>
          <div className={`field-group ${errors.endDate ? 'has-error' : ''}`}>
            <label htmlFor="r-end">Ends on (optional)</label>
            <div className="input-wrap input-wrap--plain">
              <input id="r-end" type="date" min={form.nextDueDate || undefined} value={form.endDate} onChange={(e) => set('endDate', e.target.value)} />
            </div>
            {errors.endDate && <p className="field-error">{errors.endDate}</p>}
          </div>
          <div className="field-group">
            <label htmlFor="r-method">Paid with</label>
            <div className="input-wrap">
              <select id="r-method" value={form.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value)}>
                {PAYMENT_METHODS.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="field-group">
            <label htmlFor="r-remind">Remind me</label>
            <div className="input-wrap">
              <select id="r-remind" value={form.remindDays} onChange={(e) => set('remindDays', Number(e.target.value))}>
                {[0, 1, 2, 3, 5, 7, 14].map((d) => (
                  <option key={d} value={d}>{d === 0 ? 'On the due date' : `${d} day${d === 1 ? '' : 's'} before`}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <label className="auto-toggle">
          <span className="auto-toggle__icon"><Zap size={18} /></span>
          <span className="auto-toggle__text">
            <strong>Add to expenses automatically</strong>
            <small>
              {form.autoAdd
                ? isPastDue && !editing
                  ? 'Payments due since the first due date will be added straight away.'
                  : 'Recorded on each due date. Turn off for bills that change every time.'
                : "You'll mark it as paid yourself — handy when the amount changes."}
            </small>
          </span>
          <span className="switch">
            <input type="checkbox" checked={form.autoAdd} onChange={(e) => set('autoAdd', e.target.checked)} />
            <span />
          </span>
        </label>

        <div className="field-group">
          <label htmlFor="r-note">Note (optional)</label>
          <div className="input-wrap input-wrap--plain">
            <input id="r-note" maxLength={120} placeholder="e.g. Account number ends 4421" value={form.note} onChange={(e) => set('note', e.target.value)} />
          </div>
        </div>

        <div className="modal__actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--red" disabled={busy}>
            {busy ? <span className="spinner" /> : editing ? <Save size={16} /> : <Plus size={16} />}
            {editing ? 'Save changes' : 'Add payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
