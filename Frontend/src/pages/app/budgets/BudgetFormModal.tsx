import { useEffect, useState, type FormEvent } from 'react';
import { Lightbulb, Plus, Save } from 'lucide-react';
import Modal from '../../../components/Modal';
import Alert from '../../../components/Alert';
import { CATEGORIES, categoryMeta } from '../../../data/categories';
import { createBudget, updateBudget, type BudgetItem } from '../../../api/budgets';
import { ApiError, errorMessage } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { useMoney } from '../../../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  editing?: BudgetItem | null;
  /** Category to preselect (from "Set a budget" on unbudgeted spending). */
  presetCategory?: string;
  /** Categories that already have a budget (hidden when adding). */
  taken: string[];
  averages: Record<string, number>;
  /** What was spent this month per category, for context. */
  spentThisMonth: Record<string, number>;
}

export default function BudgetFormModal({ open, onClose, onSaved, editing, presetCategory, taken, averages, spentThisMonth }: Props) {
  const { user } = useAuth();
  const money = useMoney();
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [alertAt, setAlertAt] = useState(80);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError('');
    setCategory(editing?.category ?? presetCategory ?? '');
    setAmount(editing ? String(editing.amount) : '');
    setAlertAt(editing?.alertAt ?? 80);
  }, [open, editing, presetCategory]);

  const available = CATEGORIES.expense.filter((c) => editing || !taken.includes(c.key));
  const avg = category ? averages[category] : undefined;
  const spent = category ? spentThisMonth[category] : undefined;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    const er: Record<string, string> = {};
    if (!category) er.category = 'Choose a category';
    if (!amount || !Number.isFinite(n) || n < 1) er.amount = 'Enter a monthly limit of at least 1';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    setError('');
    try {
      const value = Math.round(n * 100) / 100;
      const r = editing ? await updateBudget(editing.id, { amount: value, alertAt }) : await createBudget({ category, amount: value, alertAt });
      onSaved(r.message);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const meta = category ? categoryMeta('expense', category) : null;

  return (
    <Modal open={open} title={editing ? `Edit ${meta?.label ?? ''} budget` : 'New budget'} onClose={onClose} size="lg">
      <form className="tx-form tx-form--expense budget-form" onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        {!editing && (
          <div className={`field-group ${errors.category ? 'has-error' : ''}`}>
            <label id="b-cat-label">Category</label>
            {available.length ? (
              <div className="cat-grid" role="radiogroup" aria-labelledby="b-cat-label">
                {available.map((c) => (
                  <button
                    type="button"
                    key={c.key}
                    role="radio"
                    aria-checked={category === c.key}
                    className={`cat-chip ${category === c.key ? 'on' : ''}`}
                    onClick={() => {
                      setCategory(c.key);
                      setErrors((x) => ({ ...x, category: '' }));
                    }}
                  >
                    <c.icon size={18} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="field-hint">Every expense category already has a budget.</p>
            )}
            {errors.category && <p className="field-error">{errors.category}</p>}
          </div>
        )}

        <div className={`field-group amount-field ${errors.amount ? 'has-error' : ''}`}>
          <label htmlFor="b-amount">Monthly limit</label>
          <div className="amount-input">
            <input
              id="b-amount"
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setErrors((x) => ({ ...x, amount: '' }));
              }}
              autoFocus={!!editing || !!presetCategory}
            />
            <em>{user?.currency ?? 'USD'} / month</em>
          </div>
          {errors.amount && <p className="field-error">{errors.amount}</p>}
        </div>

        {category && (avg !== undefined || spent !== undefined) && (
          <div className="budget-hint">
            <Lightbulb size={18} />
            <div>
              {avg !== undefined && (
                <p>
                  You spent about <strong>{money(avg)}</strong> a month on {meta?.label.toLowerCase()} over the last 3 months.
                </p>
              )}
              {spent !== undefined && (
                <p>
                  So far this month: <strong>{money(spent)}</strong>.
                </p>
              )}
              {avg !== undefined && !amount && (
                <button type="button" className="auth-link" onClick={() => setAmount(String(Math.ceil(avg)))}>
                  Use {money(Math.ceil(avg))} as my limit
                </button>
              )}
            </div>
          </div>
        )}

        <div className="field-group">
          <label htmlFor="b-alert">
            Warn me at <strong className="alert-value">{alertAt}%</strong> of the limit
          </label>
          <input
            id="b-alert"
            type="range"
            min={50}
            max={100}
            step={5}
            value={alertAt}
            onChange={(e) => setAlertAt(Number(e.target.value))}
            className="range range--red"
            style={{ ['--p' as string]: `${((alertAt - 50) / 50) * 100}%` }}
          />
          <p className="field-hint">
            {amount && Number(amount) > 0
              ? `You'll get a warning once you've spent ${money((Number(amount) * alertAt) / 100)}.`
              : "You'll get a warning when spending reaches this level."}{' '}
            Budgets repeat every month.
          </p>
        </div>

        <div className="modal__actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--blue" disabled={busy || (!editing && !available.length)}>
            {busy ? <span className="spinner" /> : editing ? <Save size={16} /> : <Plus size={16} />}
            {editing ? 'Save changes' : 'Create budget'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
