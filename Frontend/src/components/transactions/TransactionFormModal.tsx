import { useEffect, useState, type FormEvent } from 'react';
import { TrendingDown, TrendingUp, Save, Plus } from 'lucide-react';
import Modal from '../Modal';
import Alert from '../Alert';
import { CATEGORIES, PAYMENT_METHODS, type TxType } from '../../data/categories';
import { createTransaction, updateTransaction, type Transaction } from '../../api/transactions';
import { ApiError, errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { BudgetAlert } from '../../api/budgets';
import { today } from '../../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (tx: Transaction, message: string, budgetAlert?: BudgetAlert | null) => void;
  /** Transaction to edit; omit to add a new one. */
  editing?: Transaction | null;
  defaultType?: TxType;
  /** Hide the income/expense switch (used on the Income and Expenses pages). */
  lockType?: boolean;
}

const empty = (type: TxType) => ({
  type,
  amount: '',
  title: '',
  category: '',
  date: today(),
  paymentMethod: 'cash',
  note: '',
});

export default function TransactionFormModal({ open, onClose, onSaved, editing, defaultType = 'expense', lockType }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => empty(defaultType));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Reset whenever the modal opens.
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError('');
    setForm(
      editing
        ? { ...editing, amount: String(editing.amount), note: editing.note ?? '' }
        : empty(defaultType),
    );
  }, [open, editing, defaultType]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const switchType = (type: TxType) => {
    if (type === form.type) return;
    setForm((f) => ({ ...f, type, category: '' }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount);
    const er: Record<string, string> = {};
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) er.amount = 'Enter an amount greater than 0';
    else if (amount > 1_000_000_000) er.amount = 'Amount is too large';
    if (!form.title.trim()) er.title = 'Add a short description';
    if (!form.category) er.category = 'Choose a category';
    if (!form.date) er.date = 'Choose a date';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    setError('');
    const body = {
      type: form.type,
      amount: Math.round(amount * 100) / 100,
      title: form.title.trim(),
      category: form.category,
      date: form.date,
      paymentMethod: form.paymentMethod,
      note: form.note.trim(),
    };
    try {
      const r = editing ? await updateTransaction(editing.id, body) : await createTransaction(body);
      onSaved(r.transaction, r.message, r.budgetAlert);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const isIncome = form.type === 'income';
  const title = editing ? 'Edit transaction' : lockType ? (isIncome ? 'Add income' : 'Add expense') : 'Add transaction';

  return (
    <Modal open={open} title={title} onClose={onClose} size="lg">
      <form className={`tx-form tx-form--${form.type}`} onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        {!lockType && (
          <div className="type-switch" role="radiogroup" aria-label="Transaction type">
            <button type="button" role="radio" aria-checked={!isIncome} className={!isIncome ? 'on expense' : ''} onClick={() => switchType('expense')}>
              <TrendingDown size={18} /> Expense
            </button>
            <button type="button" role="radio" aria-checked={isIncome} className={isIncome ? 'on income' : ''} onClick={() => switchType('income')}>
              <TrendingUp size={18} /> Income
            </button>
          </div>
        )}

        <div className={`field-group amount-field ${errors.amount ? 'has-error' : ''}`}>
          <label htmlFor="tx-amount">Amount</label>
          <div className="amount-input">
            <span>{isIncome ? '+' : '−'}</span>
            <input
              id="tx-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => set('amount', e.target.value)}
              autoFocus
            />
            <em>{user?.currency ?? 'USD'}</em>
          </div>
          {errors.amount && <p className="field-error">{errors.amount}</p>}
        </div>

        <div className={`field-group ${errors.title ? 'has-error' : ''}`}>
          <label htmlFor="tx-title">Description</label>
          <div className="input-wrap input-wrap--plain">
            <input
              id="tx-title"
              maxLength={80}
              placeholder={isIncome ? 'e.g. November salary' : 'e.g. Weekly groceries'}
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
            />
          </div>
          {errors.title && <p className="field-error">{errors.title}</p>}
        </div>

        <div className={`field-group ${errors.category ? 'has-error' : ''}`}>
          <label id="tx-cat-label">Category</label>
          <div className="cat-grid" role="radiogroup" aria-labelledby="tx-cat-label">
            {CATEGORIES[form.type].map((c) => (
              <button
                type="button"
                key={c.key}
                role="radio"
                aria-checked={form.category === c.key}
                className={`cat-chip ${form.category === c.key ? 'on' : ''}`}
                onClick={() => set('category', c.key)}
              >
                <c.icon size={18} />
                <span>{c.label}</span>
              </button>
            ))}
          </div>
          {errors.category && <p className="field-error">{errors.category}</p>}
        </div>

        <div className="form-grid">
          <div className={`field-group ${errors.date ? 'has-error' : ''}`}>
            <label htmlFor="tx-date">Date</label>
            <div className="input-wrap input-wrap--plain">
              <input id="tx-date" type="date" value={form.date} max="2100-12-31" onChange={(e) => set('date', e.target.value)} />
            </div>
            {errors.date && <p className="field-error">{errors.date}</p>}
          </div>
          <div className="field-group">
            <label htmlFor="tx-method">{isIncome ? 'Received by' : 'Paid with'}</label>
            <div className="input-wrap">
              <select id="tx-method" value={form.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value)}>
                {PAYMENT_METHODS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="tx-note">Note (optional)</label>
          <textarea id="tx-note" className="textarea" maxLength={300} rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} />
        </div>

        <div className="modal__actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button className={`btn ${isIncome ? 'btn--blue' : 'btn--red'}`} disabled={busy}>
            {busy ? <span className="spinner" /> : editing ? <Save size={16} /> : <Plus size={16} />}
            {editing ? 'Save changes' : isIncome ? 'Add income' : 'Add expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
