import { useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  History,
  PiggyBank,
  Trophy,
  CalendarClock,
  AlertTriangle,
  ArrowDownToLine,
  Target,
  Infinity as InfinityIcon,
} from 'lucide-react';
import Alert from '../../../components/Alert';
import Modal from '../../../components/Modal';
import { useToast } from '../../../components/Toast';
import { goalIcon } from '../../../data/goalIcons';
import { deleteGoal, listGoals, type Goal, type GoalList } from '../../../api/goals';
import { errorMessage } from '../../../api/client';
import { formatDate, useMoney } from '../../../utils/format';
import GoalFormModal from './GoalFormModal';
import ContributionModal from './ContributionModal';
import GoalHistoryModal from './GoalHistoryModal';

function timeLeft(days: number) {
  if (days <= 0) return 'Due today';
  if (days < 31) return `${days} day${days === 1 ? '' : 's'} left`;
  const months = Math.round(days / 30.4);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} left`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return `${years} yr${years === 1 ? '' : 's'}${rest ? ` ${rest} mo` : ''} left`;
}

export function GoalProgress({ goal }: { goal: Pick<Goal, 'percent' | 'status'> }) {
  return (
    <div className={`gbar gbar--${goal.status}`} role="progressbar" aria-valuenow={Math.round(goal.percent)} aria-valuemin={0} aria-valuemax={100} aria-label="Saved so far">
      <span className="gbar__now" style={{ width: `${goal.percent}%` }} />
    </div>
  );
}

export default function SavingsGoalsPage() {
  const money = useMoney();
  const { toast, showToast } = useToast();
  const [data, setData] = useState<GoalList | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [contrib, setContrib] = useState<{ goal: Goal; mode: 'deposit' | 'withdrawal' } | null>(null);
  const [history, setHistory] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [celebrate, setCelebrate] = useState<Goal | null>(null);

  useEffect(() => {
    let current = true;
    listGoals()
      .then((r) => current && setData(r))
      .catch((e) => current && setError(errorMessage(e)));
    return () => {
      current = false;
    };
  }, [refreshKey]);

  const refresh = (msg?: string) => {
    if (msg) showToast(msg);
    setRefreshKey((k) => k + 1);
  };

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const r = await deleteGoal(deleting.id);
      setDeleting(null);
      refresh(r.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDeleteBusy(false);
    }
  }

  const t = data?.totals;
  const overallPct = t && t.target > 0 ? Math.min(100, (t.saved / t.target) * 100) : 0;

  return (
    <div className="gpage">
      <div className="txp__head">
        <div>
          <h2>Savings goals</h2>
          <p>Put money aside for the things that matter and watch each goal fill up.</p>
        </div>
        <div className="txp__actions">
          <button className="btn btn--blue" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus size={18} /> New goal
          </button>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {data && data.items.length > 0 && t && (
        <section className="gsummary">
          <div className="gsummary__main">
            <span>Saved across all goals</span>
            <strong>{money(t.saved)}</strong>
            <small>of {money(t.target)} in total · {Math.floor(overallPct)}%</small>
            <div className="gsummary__bar">
              <span style={{ width: `${overallPct}%` }} />
            </div>
          </div>
          <div className="gsummary__stats">
            <div>
              <Target size={20} />
              <span><b>{t.active}</b> in progress</span>
            </div>
            <div>
              <Trophy size={20} />
              <span><b>{t.completed}</b> reached</span>
            </div>
          </div>
        </section>
      )}

      {!data && !error ? (
        <div className="skeleton-list">{[0, 1, 2].map((i) => <span key={i} />)}</div>
      ) : data && data.items.length === 0 ? (
        <div className="panel empty empty--big bempty">
          <PiggyBank size={36} />
          <h3>No savings goals yet</h3>
          <p>An emergency fund, a holiday, a new laptop — give it a name and a target, and add money whenever you can.</p>
          <button className="btn btn--blue" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus size={16} /> Create your first goal
          </button>
        </div>
      ) : (
        <div className="ggrid">
          {data?.items.map((g) => {
            const Icon = goalIcon(g.icon);
            return (
              <article key={g.id} className={`gcard gcard--${g.status}`}>
                <div className="gcard__head">
                  <span className="gcard__icon">
                    <Icon size={22} />
                  </span>
                  <div className="gcard__title">
                    <h3 title={g.name}>{g.name}</h3>
                    {g.status === 'completed' ? (
                      <span className="gtag gtag--done"><Trophy size={13} /> Goal reached</span>
                    ) : g.status === 'overdue' ? (
                      <span className="gtag gtag--late"><AlertTriangle size={13} /> Past target date</span>
                    ) : g.targetDate && g.daysLeft !== null ? (
                      <span className="gtag"><CalendarClock size={13} /> {timeLeft(g.daysLeft)}</span>
                    ) : (
                      <span className="gtag"><InfinityIcon size={13} /> No deadline</span>
                    )}
                  </div>
                  <div className="bcard__actions">
                    <button className="icon-action" onClick={() => setHistory(g)} aria-label={`History for ${g.name}`} title="History">
                      <History size={16} />
                    </button>
                    <button className="icon-action" onClick={() => { setEditing(g); setFormOpen(true); }} aria-label={`Edit ${g.name}`} title="Edit">
                      <Pencil size={16} />
                    </button>
                    <button className="icon-action icon-action--danger" onClick={() => setDeleting(g)} aria-label={`Delete ${g.name}`} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="gcard__nums">
                  <strong>{money(g.savedAmount)}</strong>
                  <span>of {money(g.targetAmount)}</span>
                  <em>{Math.floor(g.percent)}%</em>
                </div>
                <GoalProgress goal={g} />

                <p className="gcard__plan">
                  {g.status === 'completed'
                    ? `Reached${g.completedAt ? ` on ${new Date(g.completedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''} — well done!`
                    : g.status === 'overdue'
                      ? `${money(g.remaining)} still to go. The target date was ${formatDate(g.targetDate!)} — edit the goal to pick a new one.`
                      : g.monthlyNeeded !== null
                        ? <>Save <b>{money(g.monthlyNeeded)}</b> a month to reach it by {formatDate(g.targetDate!, { month: 'short', year: 'numeric' })}.</>
                        : `${money(g.remaining)} to go.`}
                </p>

                <div className="gcard__actions">
                  <button className="btn btn--blue" onClick={() => setContrib({ goal: g, mode: 'deposit' })}>
                    <ArrowDownToLine size={16} /> Add money
                  </button>
                  <button className="btn btn--outline" onClick={() => setContrib({ goal: g, mode: 'withdrawal' })} disabled={g.savedAmount <= 0}>
                    Withdraw
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="gnote">
        Savings goals track money you set aside. They don't change your income, expenses or balance.
      </p>

      <GoalFormModal open={formOpen} onClose={() => setFormOpen(false)} editing={editing} onSaved={refresh} />

      <ContributionModal
        goal={contrib?.goal ?? null}
        mode={contrib?.mode ?? 'deposit'}
        onClose={() => setContrib(null)}
        onSaved={(msg, justCompleted, goal) => {
          if (justCompleted) setCelebrate(goal);
          refresh(justCompleted ? undefined : msg);
        }}
      />

      <GoalHistoryModal goal={history} onClose={() => setHistory(null)} onChanged={(msg) => refresh(msg)} />

      <Modal open={!!deleting} title="Delete this goal?" onClose={() => setDeleting(null)} tone="danger">
        {deleting && (
          <>
            <p className="modal__text">
              <strong>{deleting.name}</strong> and its history ({money(deleting.savedAmount)} saved) will be removed. This
              can't be undone.
            </p>
            <div className="modal__actions">
              <button className="btn btn--outline" onClick={() => setDeleting(null)}>
                Keep it
              </button>
              <button className="btn btn--danger" onClick={confirmDelete} disabled={deleteBusy}>
                {deleteBusy ? <span className="spinner" /> : <Trash2 size={16} />} Delete
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={!!celebrate} title="Goal reached! 🎉" onClose={() => setCelebrate(null)}>
        {celebrate && (
          <div className="celebrate">
            <div className="celebrate__badge">
              <Trophy size={40} />
            </div>
            <p>
              You've saved <strong>{money(celebrate.savedAmount)}</strong> for <strong>{celebrate.name}</strong>. That's
              your full target — great work!
            </p>
            <div className="modal__actions">
              <button className="btn btn--blue" onClick={() => setCelebrate(null)}>
                Awesome
              </button>
            </div>
          </div>
        )}
      </Modal>
      {toast}
    </div>
  );
}
