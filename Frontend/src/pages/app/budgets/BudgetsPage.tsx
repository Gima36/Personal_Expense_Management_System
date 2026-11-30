import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Target,
  CheckCircle2,
  AlertTriangle,
  OctagonAlert,
  CalendarDays,
  Wallet,
} from 'lucide-react';
import Alert from '../../../components/Alert';
import Modal from '../../../components/Modal';
import { useToast } from '../../../components/Toast';
import { categoryMeta } from '../../../data/categories';
import { deleteBudget, listBudgets, type BudgetItem, type BudgetList, type BudgetStatus } from '../../../api/budgets';
import { errorMessage } from '../../../api/client';
import { monthKey, monthLabel, useMoney } from '../../../utils/format';
import BudgetFormModal from './BudgetFormModal';

const STATUS: Record<BudgetStatus, { label: string; icon: typeof CheckCircle2 }> = {
  ok: { label: 'On track', icon: CheckCircle2 },
  warning: { label: 'Close to limit', icon: AlertTriangle },
  over: { label: 'Over budget', icon: OctagonAlert },
};

function shiftMonth(key: string, by: number) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + by, 1));
}

/** Days left in the month including today (only meaningful for the current month). */
function daysLeftIn(key: string) {
  const [y, m] = key.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return last - new Date().getDate() + 1;
}

export function StatusBadge({ status }: { status: BudgetStatus }) {
  const s = STATUS[status];
  return (
    <span className={`bstatus bstatus--${status}`}>
      <s.icon size={14} /> {s.label}
    </span>
  );
}

/** Progress bar with a tick at the alert level. Width is capped at 100%; overspend shows as a full red bar. */
export function BudgetBar({ item }: { item: Pick<BudgetItem, 'percent' | 'status' | 'alertAt'> }) {
  return (
    <div className={`bbar bbar--${item.status}`} role="progressbar" aria-valuenow={Math.round(item.percent)} aria-valuemin={0} aria-valuemax={100} aria-label="Budget used">
      <span className="bbar__fill" style={{ width: `${Math.min(100, item.percent)}%` }} />
      <span className="bbar__tick" style={{ left: `${item.alertAt}%` }} title={`Alert at ${item.alertAt}%`} />
    </div>
  );
}

export default function BudgetsPage() {
  const money = useMoney();
  const { toast, showToast } = useToast();
  const thisMonth = monthKey();
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState<BudgetList | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [preset, setPreset] = useState<string | undefined>();
  const [deleting, setDeleting] = useState<BudgetItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    let current = true;
    setError('');
    listBudgets(month)
      .then((r) => current && setData(r))
      .catch((e) => current && setError(errorMessage(e)));
    return () => {
      current = false;
    };
  }, [month, refreshKey]);

  const spentThisMonth = useMemo(() => {
    const out: Record<string, number> = {};
    data?.items.forEach((i) => (out[i.category] = i.spent));
    data?.unbudgeted.forEach((u) => (out[u.category] = u.spent));
    return out;
  }, [data]);

  const openAdd = (category?: string) => {
    setEditing(null);
    setPreset(category);
    setFormOpen(true);
  };

  async function confirmDelete() {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      const r = await deleteBudget(deleting.id);
      showToast(r.message);
      setDeleting(null);
      setRefreshKey((k) => k + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDeletingBusy(false);
    }
  }

  const isCurrent = month === thisMonth;
  const daysLeft = isCurrent ? daysLeftIn(month) : 0;
  const t = data?.totals;
  const overallPct = t && t.budgeted > 0 ? (t.spent / t.budgeted) * 100 : 0;
  const overallStatus: BudgetStatus = !t ? 'ok' : t.spent > t.budgeted ? 'over' : overallPct >= 80 ? 'warning' : 'ok';
  const perDay = isCurrent && t && t.remaining > 0 ? t.remaining / daysLeft : 0;
  // Sort: over budget first, then closest to the limit.
  const items = [...(data?.items ?? [])].sort((a, b) => b.percent - a.percent);

  return (
    <div className="bpage">
      <div className="txp__head">
        <div>
          <h2>Budgets</h2>
          <p>Monthly spending limits for each category. They repeat every month.</p>
        </div>
        <div className="txp__actions">
          <div className="month-nav" aria-label="Month">
            <button className="icon-btn" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous month">
              <ChevronLeft size={18} />
            </button>
            <span>{monthLabel(month, 'long')}</span>
            <button
              className="icon-btn"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              aria-label="Next month"
              disabled={month >= thisMonth}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <button className="btn btn--blue" onClick={() => openAdd()}>
            <Plus size={18} /> New budget
          </button>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {data && data.items.length > 0 && t && (
        <section className={`bsummary bsummary--${overallStatus}`}>
          <div className="bsummary__main">
            <span>{isCurrent ? 'Left to spend this month' : `Left in ${monthLabel(month, 'long')}`}</span>
            <strong>{t.remaining >= 0 ? money(t.remaining) : `−${money(-t.remaining)}`}</strong>
            <small>
              {money(t.spent)} spent of {money(t.budgeted)} budgeted
            </small>
            <div className="bsummary__bar">
              <span style={{ width: `${Math.min(100, overallPct)}%` }} />
            </div>
          </div>
          <div className="bsummary__facts">
            {isCurrent && (
              <div>
                <CalendarDays size={18} />
                <span>
                  <b>{daysLeft}</b> day{daysLeft === 1 ? '' : 's'} left
                </span>
              </div>
            )}
            {isCurrent && (
              <div>
                <Wallet size={18} />
                {t.remaining > 0 ? (
                  <span>
                    <b>{money(perDay)}</b> a day to stay on budget
                  </span>
                ) : (
                  <span>No budget left this month</span>
                )}
              </div>
            )}
            <div className="bsummary__counts">
              <span className="bstatus bstatus--ok"><CheckCircle2 size={14} /> {data.counts.ok} on track</span>
              <span className="bstatus bstatus--warning"><AlertTriangle size={14} /> {data.counts.warning} close</span>
              <span className="bstatus bstatus--over"><OctagonAlert size={14} /> {data.counts.over} over</span>
            </div>
          </div>
        </section>
      )}

      {!data && !error ? (
        <div className="skeleton-list">{[0, 1, 2].map((i) => <span key={i} />)}</div>
      ) : data && data.items.length === 0 ? (
        <div className="panel empty empty--big bempty">
          <Target size={34} />
          <h3>No budgets yet</h3>
          <p>Pick a category you'd like to keep an eye on — like food or shopping — and set a monthly limit.</p>
          <button className="btn btn--blue" onClick={() => openAdd()}>
            <Plus size={16} /> Create your first budget
          </button>
        </div>
      ) : (
        <div className="bgrid">
          {items.map((b) => {
            const meta = categoryMeta('expense', b.category);
            return (
              <article key={b.id} className={`bcard bcard--${b.status}`}>
                <div className="bcard__head">
                  <span className="bcard__icon">
                    <meta.icon size={20} />
                  </span>
                  <div>
                    <h3>{meta.label}</h3>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="bcard__actions">
                    <button className="icon-action" onClick={() => { setEditing(b); setPreset(undefined); setFormOpen(true); }} aria-label={`Edit ${meta.label} budget`} title="Edit">
                      <Pencil size={16} />
                    </button>
                    <button className="icon-action icon-action--danger" onClick={() => setDeleting(b)} aria-label={`Delete ${meta.label} budget`} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="bcard__nums">
                  <strong>{money(b.spent)}</strong>
                  <span>of {money(b.amount)}</span>
                </div>
                <BudgetBar item={b} />
                <div className="bcard__foot">
                  <span>{Math.round(b.percent)}% used</span>
                  <span className={b.remaining < 0 ? 'is-over' : ''}>
                    {b.remaining >= 0 ? `${money(b.remaining)} left` : `${money(-b.remaining)} over`}
                  </span>
                </div>
                <Link to="/expenses" className="bcard__link">
                  {b.count} expense{b.count === 1 ? '' : 's'} this month
                </Link>
              </article>
            );
          })}
        </div>
      )}

      {data && data.unbudgeted.length > 0 && (
        <section className="panel">
          <div className="panel__head">
            <h3>Spending without a budget</h3>
            <span className="panel__sub">{money(data.totals.unbudgetedSpent)} in {monthLabel(month, 'long')}</span>
          </div>
          <ul className="unbudgeted">
            {data.unbudgeted.map((u) => {
              const meta = categoryMeta('expense', u.category);
              return (
                <li key={u.category}>
                  <span className="tx-row__icon tx-row__icon--neutral">
                    <meta.icon size={18} />
                  </span>
                  <div>
                    <strong>{meta.label}</strong>
                    <small>
                      {u.count} expense{u.count === 1 ? '' : 's'}
                    </small>
                  </div>
                  <b>{money(u.spent)}</b>
                  <button className="btn btn--soft" onClick={() => openAdd(u.category)}>
                    <Plus size={15} /> Set budget
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <BudgetFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        presetCategory={preset}
        taken={data?.items.map((i) => i.category) ?? []}
        averages={data?.averages ?? {}}
        spentThisMonth={spentThisMonth}
        onSaved={(msg) => {
          showToast(msg);
          setRefreshKey((k) => k + 1);
        }}
      />

      <Modal open={!!deleting} title="Delete this budget?" onClose={() => setDeleting(null)} tone="danger">
        {deleting && (
          <>
            <p className="modal__text">
              Your <strong>{categoryMeta('expense', deleting.category).label}</strong> budget of {money(deleting.amount)} a
              month will be removed. Your expenses stay as they are.
            </p>
            <div className="modal__actions">
              <button className="btn btn--outline" onClick={() => setDeleting(null)}>
                Keep it
              </button>
              <button className="btn btn--danger" onClick={confirmDelete} disabled={deletingBusy}>
                {deletingBusy ? <span className="spinner" /> : <Trash2 size={16} />} Delete
              </button>
            </div>
          </>
        )}
      </Modal>
      {toast}
    </div>
  );
}
