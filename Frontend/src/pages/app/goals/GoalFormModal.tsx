import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Save, Calculator } from 'lucide-react';
import Modal from '../../../components/Modal';
import Alert from '../../../components/Alert';
import { GOAL_ICONS } from '../../../data/goalIcons';
import { createGoal, updateGoal, type Goal } from '../../../api/goals';
import { ApiError, errorMessage } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { parseISODate, today, useMoney } from '../../../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  editing?: Goal | null;
}

/** Rough months between today and a YYYY-MM-DD date (at least 1). */
function monthsUntil(dateStr: string) {
  const d = parseISODate(dateStr);
  const now = new Date();
  let m = (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth());
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  if (d.getDate() < now.getDate() && d.getDate() !== lastDay) m -= 1;
  return Math.max(1, m);
}

export default function GoalFormModal({ open, onClose, onSaved, editing }: Props) {
  const { user } = useAuth();
  const money = useMoney();
  const [form, setForm] = useState({ name: '', icon: 'other', target: '', date: '', start: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError('');
    setForm(
      editing
        ? { name: editing.name, icon: editing.icon, target: String(editing.targetAmount), date: editing.targetDate ?? '', start: '' }
        : { name: '', icon: 'other', target: '', date: '', start: '' },
    );
  }, [open, editing]);

  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const target = Number(form.target);
  const already = editing ? editing.savedAmount : Number(form.start) || 0;
  const plan =
    form.date && form.date > today() && target > already ? (target - already) / monthsUntil(form.date) : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.name.trim()) er.name = 'Give your goal a name';
    if (!form.target || !Number.isFinite(target) || target < 1) er.target = 'Enter a target of at least 1';
    if (form.date && !editing && form.date <= today()) er.date = 'Choose a date in the future';
    const start = Number(form.start);
    if (form.start && (!Number.isFinite(start) || start < 0)) er.start = 'Enter 0 or more';
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    setError('');
    const body = {
      name: form.name.trim(),
      icon: form.icon,
      targetAmount: Math.round(target * 100) / 100,
      targetDate: form.date || null,
      ...(editing ? {} : { initialAmount: form.start ? Math.round(start * 100) / 100 : 0 }),
    };
    try {
      const r = editing ? await updateGoal(editing.id, body) : await createGoal(body);
      onSaved(r.message);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors({ ...err.fields, ...(err.fields.targetAmount ? { target: err.fields.targetAmount } : {}), ...(err.fields.targetDate ? { date: err.fields.targetDate } : {}) });
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={editing ? 'Edit savings goal' : 'New savings goal'} onClose={onClose} size="lg">
      <form className="tx-form tx-form--income goal-form" onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <div className={`field-group ${errors.name ? 'has-error' : ''}`}>
          <label htmlFor="g-name">What are you saving for?</label>
          <div className="input-wrap input-wrap--plain">
            <input id="g-name" maxLength={60} placeholder="e.g. Trip to Japan" value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          </div>
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>

        <div className="field-group">
          <label id="g-icon-label">Icon</label>
          <div className="icon-grid" role="radiogroup" aria-labelledby="g-icon-label">
            {GOAL_ICONS.map((g) => (
              <button
                type="button"
                key={g.key}
                role="radio"
                aria-checked={form.icon === g.key}
                aria-label={g.label}
                title={g.label}
                className={`icon-pick ${form.icon === g.key ? 'on' : ''}`}
                onClick={() => set('icon', g.key)}
              >
                <g.icon size={20} />
              </button>
            ))}
          </div>
        </div>

        <div className={`field-group amount-field ${errors.target ? 'has-error' : ''}`}>
          <label htmlFor="g-target">Target amount</label>
          <div className="amount-input">
            <input id="g-target" type="number" inputMode="decimal" min="1" step="0.01" placeholder="0.00" value={form.target} onChange={(e) => set('target', e.target.value)} />
            <em>{user?.currency ?? 'USD'}</em>
          </div>
          {errors.target && <p className="field-error">{errors.target}</p>}
        </div>

        <div className="form-grid">
          <div className={`field-group ${errors.date ? 'has-error' : ''}`}>
            <label htmlFor="g-date">Target date (optional)</label>
            <div className="input-wrap input-wrap--plain">
              <input id="g-date" type="date" min={editing ? undefined : today()} value={form.date} onChange={(e) => set('date', e.target.value)} />
            </div>
            {errors.date ? (
              <p className="field-error">{errors.date}</p>
            ) : form.date ? (
              <button type="button" className="auth-link" onClick={() => set('date', '')}>
                Remove date
              </button>
            ) : null}
          </div>
          {!editing && (
            <div className={`field-group ${errors.start ? 'has-error' : ''}`}>
              <label htmlFor="g-start">Already saved (optional)</label>
              <div className="input-wrap input-wrap--plain">
                <input id="g-start" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={form.start} onChange={(e) => set('start', e.target.value)} />
              </div>
              {errors.start && <p className="field-error">{errors.start}</p>}
            </div>
          )}
        </div>

        {plan !== null && (
          <div className="budget-hint">
            <Calculator size={18} />
            <p>
              To reach it by {parseISODate(form.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}, save about{' '}
              <strong>{money(plan)}</strong> a month.
            </p>
          </div>
        )}

        <div className="modal__actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--blue" disabled={busy}>
            {busy ? <span className="spinner" /> : editing ? <Save size={16} /> : <Plus size={16} />}
            {editing ? 'Save changes' : 'Create goal'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
