import { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Pause,
  Play,
  SkipForward,
  CheckCircle2,
  CalendarClock,
  AlertTriangle,
  Zap,
  Repeat,
  Clock,
  Flag,
} from 'lucide-react';
import Alert from '../../../components/Alert';
import Modal from '../../../components/Modal';
import { useToast } from '../../../components/Toast';
import { categoryMeta, paymentLabel } from '../../../data/categories';
import {
  deleteRecurring,
  listRecurring,
  skipRecurring,
  updateRecurring,
  FREQUENCY_LABEL,
  type RecurringList,
  type RecurringPayment,
  type RecurringStatus,
} from '../../../api/recurring';
import type { BudgetAlert } from '../../../api/budgets';
import { errorMessage } from '../../../api/client';
import { formatDate, monthKey, monthLabel, useMoney } from '../../../utils/format';
import RecurringFormModal from './RecurringFormModal';
import PayModal from './PayModal';

/** "Due in 3 days", "Overdue by 2 days", "Due today"… */
export function dueText(p: Pick<RecurringPayment, 'status' | 'daysUntil' | 'endDate'>) {
  const d = p.daysUntil;
  if (p.status === 'ended') return 'Ended';
  if (p.status === 'paused') return 'Paused';
  if (d < 0) return `Overdue by ${-d} day${d === -1 ? '' : 's'}`;
  if (d === 0) return 'Due today';
  if (d === 1) return 'Due tomorrow';
  if (d < 14) return `Due in ${d} days`;
  if (d < 60) return `Due in ${Math.round(d / 7)} weeks`;
  return `Due in ${Math.round(d / 30.4)} months`;
}

const STATUS_ICON: Record<RecurringStatus, typeof Clock> = {
  overdue: AlertTriangle,
  due_today: Flag,
  due_soon: Clock,
  upcoming: CalendarClock,
  paused: Pause,
  ended: CheckCircle2,
};

export function DueBadge({ p }: { p: Pick<RecurringPayment, 'status' | 'daysUntil' | 'endDate'> }) {
  const Icon = STATUS_ICON[p.status];
  return (
    <span className={`rstatus rstatus--${p.status}`}>
      <Icon size={13} /> {dueText(p)}
    </span>
  );
}

export default function RegularPaymentsPage() {
  const money = useMoney();
  const { toast, showToast } = useToast();
  const [data, setData] = useState<RecurringList | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringPayment | null>(null);
  const [paying, setPaying] = useState<RecurringPayment | null>(null);
  const [deleting, setDeleting] = useState<RecurringPayment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    listRecurring()
      .then((r) => {
        if (!current) return;
        setData(r);
        if (r.autoAdded > 0) showToast(`${r.autoAdded} regular payment${r.autoAdded === 1 ? ' was' : 's were'} added to your expenses automatically.`);
      })
      .catch((e) => current && setError(errorMessage(e)));
    return () => {
      current = false;
    };
  }, [refreshKey, showToast]);

  const refresh = (msg?: string) => {
    if (msg) showToast(msg);
    setRefreshKey((k) => k + 1);
  };

  const afterPay = (msg: string, alert: BudgetAlert | null) => {
    if (alert) {
      const label = categoryMeta('expense', alert.category).label;
      const when = alert.month === monthKey() ? 'this month' : `in ${monthLabel(alert.month, 'long')}`;
      showToast(
        alert.status === 'over'
          ? `${msg} You're now over your ${label} budget ${when}.`
          : `${msg} You've used ${alert.percent}% of your ${label} budget ${when}.`,
        'warning',
      );
      setRefreshKey((k) => k + 1);
    } else refresh(msg);
  };

  async function run(id: string, fn: () => Promise<{ message: string }>) {
    setBusyId(id);
    setError('');
    try {
      refresh((await fn()).message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    await run(deleting.id, () => deleteRecurring(deleting.id));
    setDeleting(null);
  }

  const t = data?.totals;
  const attention = data?.items.filter((p) => ['overdue', 'due_today', 'due_soon'].includes(p.status)) ?? [];
  const rest = data?.items.filter((p) => !['overdue', 'due_today', 'due_soon'].includes(p.status)) ?? [];

  const row = (p: RecurringPayment) => {
    const meta = categoryMeta('expense', p.category);
    const busy = busyId === p.id;
    const canPay = p.active;
    return (
      <li key={p.id} className={`rrow rrow--${p.status}`}>
        <span className="rrow__icon" aria-hidden="true">
          <meta.icon size={20} />
        </span>
        <div className="rrow__main">
          <div className="rrow__title">
            <strong title={p.name}>{p.name}</strong>
            {p.autoAdd && p.active && (
              <span className="rauto" title="Added to expenses automatically on the due date">
                <Zap size={12} /> Auto
              </span>
            )}
          </div>
          <small>
            {meta.label} · {FREQUENCY_LABEL[p.frequency].every.toLowerCase()} · {paymentLabel(p.paymentMethod)}
          </small>
          <div className="rrow__due">
            <DueBadge p={p} />
            {p.status !== 'ended' && <span className="rrow__date">{formatDate(p.nextDueDate, { weekday: 'short', day: 'numeric', month: 'short' })}</span>}
            {p.endDate && p.status !== 'ended' && <span className="rrow__date">· ends {formatDate(p.endDate)}</span>}
          </div>
        </div>
        <div className="rrow__amount">
          <b>{money(p.amount)}</b>
          <small>{FREQUENCY_LABEL[p.frequency].per}</small>
        </div>
        <div className="rrow__actions">
          {canPay && (
            <button className="btn btn--red btn--sm" onClick={() => setPaying(p)} disabled={busy}>
              <CheckCircle2 size={15} /> Paid
            </button>
          )}
          {canPay && (
            <button className="icon-action" onClick={() => run(p.id, () => skipRecurring(p.id))} disabled={busy} aria-label={`Skip this ${p.name} payment`} title="Skip this one">
              <SkipForward size={16} />
            </button>
          )}
          {p.status !== 'ended' && (
            <button
              className="icon-action"
              onClick={() => run(p.id, () => updateRecurring(p.id, { active: !p.active }))}
              disabled={busy}
              aria-label={p.active ? `Pause ${p.name}` : `Resume ${p.name}`}
              title={p.active ? 'Pause' : 'Resume'}
            >
              {p.active ? <Pause size={16} /> : <Play size={16} />}
            </button>
          )}
          <button className="icon-action" onClick={() => { setEditing(p); setFormOpen(true); }} aria-label={`Edit ${p.name}`} title="Edit">
            <Pencil size={16} />
          </button>
          <button className="icon-action icon-action--danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`} title="Delete">
            <Trash2 size={16} />
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="rpage">
      <div className="txp__head">
        <div>
          <h2>Regular payments</h2>
          <p>Rent, bills and subscriptions that repeat. Mark them as paid — or let MoneyMate add them for you.</p>
        </div>
        <div className="txp__actions">
          <button className="btn btn--red" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus size={18} /> New regular payment
          </button>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {data && data.items.length > 0 && t && (
        <section className="rsummary">
          <div className="rsummary__main">
            <span>Regular payments cost you</span>
            <strong>
              {money(t.monthly)} <em>/ month</em>
            </strong>
            <small>
              That's {money(t.yearly)} a year across {t.active} active payment{t.active === 1 ? '' : 's'}.
            </small>
          </div>
          <div className="rsummary__facts">
            <div>
              <CalendarClock size={18} />
              <span>
                <b>{money(t.next30Days)}</b> due in the next 30 days
              </span>
            </div>
            {t.overdue > 0 ? (
              <div className="is-alert">
                <AlertTriangle size={18} />
                <span>
                  <b>{t.overdue}</b> overdue
                </span>
              </div>
            ) : (
              <div>
                <CheckCircle2 size={18} />
                <span>Nothing overdue</span>
              </div>
            )}
          </div>
        </section>
      )}

      {!data && !error ? (
        <div className="skeleton-list">{[0, 1, 2].map((i) => <span key={i} />)}</div>
      ) : data && data.items.length === 0 ? (
        <div className="panel empty empty--big bempty">
          <Repeat size={34} />
          <h3>No regular payments yet</h3>
          <p>Add your rent, phone plan or subscriptions once, and MoneyMate will remind you when each one is due.</p>
          <button className="btn btn--red" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus size={16} /> Add your first payment
          </button>
        </div>
      ) : (
        <div className="rlayout">
          <div className="rlayout__main">
            {attention.length > 0 && (
              <section className="panel rpanel rpanel--attention">
                <div className="panel__head">
                  <h3>Needs attention</h3>
                  <span className="panel__sub">{attention.length} due soon or overdue</span>
                </div>
                <ul className="rlist">{attention.map(row)}</ul>
              </section>
            )}
            {rest.length > 0 && (
              <section className="panel rpanel">
                <div className="panel__head">
                  <h3>{attention.length ? 'Everything else' : 'All regular payments'}</h3>
                  <span className="panel__sub">{rest.length}</span>
                </div>
                <ul className="rlist">{rest.map(row)}</ul>
              </section>
            )}
          </div>

          <aside className="panel rcal">
            <div className="panel__head">
              <h3>Next 30 days</h3>
            </div>
            {data && data.upcoming.length ? (
              <ol className="rcal__list">
                {data.upcoming.map((u, i) => {
                  const meta = categoryMeta('expense', u.category);
                  const d = new Date(`${u.date}T00:00:00`);
                  return (
                    <li key={`${u.id}-${u.date}-${i}`}>
                      <span className="rcal__date">
                        <b>{d.getDate()}</b>
                        <small>{d.toLocaleDateString('en-US', { month: 'short' })}</small>
                      </span>
                      <span className="rcal__name">
                        <meta.icon size={14} /> {u.name}
                        {u.autoAdd && <Zap size={12} className="rcal__auto" aria-label="Added automatically" />}
                      </span>
                      <b className="rcal__amt">{money(u.amount)}</b>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="field-hint">Nothing due in the next 30 days.</p>
            )}
          </aside>
        </div>
      )}

      <RecurringFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        onSaved={(msg, autoAdded) =>
          refresh(autoAdded > 0 ? `${msg} ${autoAdded} past payment${autoAdded === 1 ? ' was' : 's were'} added to your expenses.` : msg)
        }
      />
      <PayModal payment={paying} onClose={() => setPaying(null)} onPaid={afterPay} />

      <Modal open={!!deleting} title="Delete this regular payment?" onClose={() => setDeleting(null)} tone="danger">
        {deleting && (
          <>
            <p className="modal__text">
              <strong>{deleting.name}</strong> will stop repeating. Expenses it already recorded stay in your
              transactions.
            </p>
            <div className="modal__actions">
              <button className="btn btn--outline" onClick={() => setDeleting(null)}>
                Keep it
              </button>
              <button className="btn btn--danger" onClick={confirmDelete} disabled={busyId === deleting.id}>
                {busyId === deleting.id ? <span className="spinner" /> : <Trash2 size={16} />} Delete
              </button>
            </div>
          </>
        )}
      </Modal>
      {toast}
    </div>
  );
}
