import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Plus,
  CheckCircle2,
  Circle,
  ArrowRight,
  BarChart3,
  Target,
  ArrowLeftRight,
  PartyPopper,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  CalendarClock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSummary, type Summary } from '../../api/transactions';
import { listBudgets, type BudgetList } from '../../api/budgets';
import { listGoals, type GoalList } from '../../api/goals';
import { goalIcon } from '../../data/goalIcons';
import { GoalProgress } from './goals/SavingsGoalsPage';
import { listRecurring, type RecurringList } from '../../api/recurring';
import { DueBadge } from './recurring/RegularPaymentsPage';
import { BudgetBar, StatusBadge } from './budgets/BudgetsPage';
import { categoryMeta } from '../../data/categories';
import { errorMessage } from '../../api/client';
import Alert from '../../components/Alert';
import MonthlyChart from '../../components/charts/MonthlyChart';
import CategoryBars from '../../components/charts/CategoryBars';
import { TxRow } from '../../components/transactions/TransactionList';
import { monthKey, monthLabel, pctChange, useMoney } from '../../utils/format';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function Change({ now, before, goodWhenUp }: { now: number; before: number; goodWhenUp: boolean }) {
  const c = pctChange(now, before);
  if (c === null) return <small>No data for last month</small>;
  const good = goodWhenUp ? c >= 0 : c <= 0;
  return (
    <small className={good ? 'is-good' : 'is-bad'}>
      {c >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      {Math.abs(c).toFixed(0)}% vs last month
    </small>
  );
}

export default function DashboardHome() {
  const { user } = useAuth();
  const money = useMoney();
  const location = useLocation();
  const welcome = (location.state as { welcome?: boolean } | null)?.welcome;
  const [s, setS] = useState<Summary | null>(null);
  const [budgets, setBudgets] = useState<BudgetList | null>(null);
  const [goals, setGoals] = useState<GoalList | null>(null);
  const [recurring, setRecurring] = useState<RecurringList | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getSummary(monthKey())
      .then(setS)
      .catch((e) => setError(errorMessage(e)));
    listBudgets(monthKey())
      .then(setBudgets)
      .catch(() => {});
    listGoals()
      .then(setGoals)
      .catch(() => {});
    listRecurring()
      .then(setRecurring)
      .catch(() => {});
  }, []);

  if (!user) return null;

  const hasData = !!s && s.counts.all > 0;
  const savedRate = s && s.thisMonth.income > 0 ? (s.thisMonth.net / s.thisMonth.income) * 100 : null;

  const checklist = [
    { done: true, label: 'Create your MoneyMate account', to: '/profile' },
    { done: !!user.avatar, label: 'Add a profile picture', to: '/profile' },
    { done: !!user.phone, label: 'Add your phone number for SMS codes', to: '/profile' },
    { done: !!s && s.allTime.income > 0, label: 'Record your first income', to: '/income?add=1' },
    { done: !!s && s.allTime.expense > 0, label: 'Record your first expense', to: '/expenses?add=1' },
    { done: !!budgets && budgets.items.length > 0, label: 'Set a monthly budget', to: '/budgets' },
    { done: !!goals && goals.items.length > 0, label: 'Create a savings goal', to: '/savings-goals' },
  ];
  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div className="dash">
      {welcome && (
        <div className="welcome-banner">
          <PartyPopper size={22} />
          <p>
            <strong>Welcome to MoneyMate, {user.firstName}!</strong> Your account is ready. Follow the checklist below
            to get set up.
          </p>
        </div>
      )}

      <section className="dash__hero">
        <div>
          <p className="dash__date">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h2>
            {greeting()}, {user.firstName} 👋
          </h2>
          <p className="dash__sub">Here's where your money stands this month.</p>
        </div>
        <div className="dash__quick">
          <Link to="/income?add=1" className="btn btn--blue">
            <Plus size={18} /> Add income
          </Link>
          <Link to="/expenses?add=1" className="btn btn--red">
            <Plus size={18} /> Add expense
          </Link>
        </div>
      </section>

      {error && <Alert tone="error">{error}</Alert>}

      {recurring && recurring.totals.overdue > 0 && (
        <div className="dash-alert" role="alert">
          <AlertTriangle size={20} />
          <span>
            {recurring.totals.overdue} regular payment{recurring.totals.overdue === 1 ? ' is' : 's are'} overdue.
          </span>
          <Link to="/regular-payments">Review</Link>
        </div>
      )}

      <section className={`summary ${s ? '' : 'is-loading'}`}>
        <article className="summary-card summary-card--dark">
          <div className="summary-card__top">
            <span>Total balance</span>
            <Wallet size={20} />
          </div>
          <strong>{money(s?.balance ?? 0)}</strong>
          <small>All income minus all expenses</small>
        </article>
        <Link to="/income" className="summary-card summary-card--blue">
          <div className="summary-card__top">
            <span>Income this month</span>
            <TrendingUp size={20} />
          </div>
          <strong>{money(s?.thisMonth.income ?? 0)}</strong>
          {s ? <Change now={s.thisMonth.income} before={s.lastMonth.income} goodWhenUp /> : <small>&nbsp;</small>}
        </Link>
        <Link to="/expenses" className="summary-card summary-card--red">
          <div className="summary-card__top">
            <span>Expenses this month</span>
            <TrendingDown size={20} />
          </div>
          <strong>{money(s?.thisMonth.expense ?? 0)}</strong>
          {s ? <Change now={s.thisMonth.expense} before={s.lastMonth.expense} goodWhenUp={false} /> : <small>&nbsp;</small>}
        </Link>
        <article className="summary-card summary-card--grad">
          <div className="summary-card__top">
            <span>Saved this month</span>
            <PiggyBank size={20} />
          </div>
          <strong className={s && s.thisMonth.net < 0 ? 'is-neg' : ''}>{money(s?.thisMonth.net ?? 0)}</strong>
          <small>
            {savedRate === null
              ? 'Income − expenses'
              : savedRate >= 0
                ? `You kept ${savedRate.toFixed(0)}% of your income`
                : 'You spent more than you earned'}
          </small>
        </article>
      </section>

      <div className="dash__grid">
        <section className="panel panel--chart">
          <div className="panel__head">
            <h3>Income vs expenses</h3>
            <span className="panel__sub">Last 6 months</span>
          </div>
          {hasData ? (
            <MonthlyChart data={s!.series} />
          ) : (
            <div className="empty-chart">
              <div className="empty-chart__bars" aria-hidden="true">
                {[38, 55, 42, 70, 48, 62].map((h, i) => (
                  <div key={i}>
                    <span style={{ height: `${h}%` }} />
                    <span style={{ height: `${h * 0.7}%` }} />
                  </div>
                ))}
              </div>
              <div className="empty-chart__msg">
                <BarChart3 size={28} />
                <p>Your chart will appear here once you add transactions.</p>
                <Link to="/transactions?add=1" className="btn btn--soft">
                  <Plus size={16} /> Add a transaction
                </Link>
              </div>
            </div>
          )}
        </section>

        <section className="panel panel--checklist">
          <div className="panel__head">
            <h3>Getting started</h3>
            <span className="badge">
              {doneCount}/{checklist.length}
            </span>
          </div>
          <div className="progress">
            <span style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
          </div>
          <ul className="checklist">
            {checklist.map((c) => (
              <li key={c.label} className={c.done ? 'is-done' : ''}>
                <Link to={c.to}>
                  {c.done ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                  <span>{c.label}</span>
                  {!c.done && <ArrowRight size={16} className="checklist__go" />}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h3>Recent transactions</h3>
            <Link to="/transactions" className="panel__link">
              View all
            </Link>
          </div>
          {s && s.recent.length ? (
            <ul className="tx-list tx-list--compact">
              {s.recent.map((tx) => (
                <TxRow key={tx.id} tx={tx} compact />
              ))}
            </ul>
          ) : (
            <div className="empty">
              <ArrowLeftRight size={26} />
              <p>No transactions yet.</p>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <h3>Spending by category</h3>
            <Link to="/expenses" className="panel__link">
              {s ? monthLabel(s.month, 'long') : 'Details'}
            </Link>
          </div>
          {s && s.byCategory.expense.length ? (
            <CategoryBars type="expense" rows={s.byCategory.expense} max={5} />
          ) : (
            <div className="empty">
              <TrendingDown size={26} />
              <p>No expenses this month yet.</p>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <h3>Budgets</h3>
            <Link to="/budgets" className="panel__link">
              Manage
            </Link>
          </div>
          {budgets && budgets.items.length ? (
            <ul className="dbudgets">
              {[...budgets.items]
                .sort((a, b) => b.percent - a.percent)
                .slice(0, 4)
                .map((b) => {
                  const meta = categoryMeta('expense', b.category);
                  return (
                    <li key={b.id}>
                      <div className="dbudgets__row">
                        <span>
                          <meta.icon size={15} /> {meta.label}
                        </span>
                        <b>
                          {money(b.spent)} <em>/ {money(b.amount)}</em>
                        </b>
                      </div>
                      <BudgetBar item={b} />
                      {b.status !== 'ok' && <StatusBadge status={b.status} />}
                    </li>
                  );
                })}
            </ul>
          ) : (
            <div className="empty">
              <Target size={26} />
              <p>Set a budget to see how much you have left to spend.</p>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <h3>Upcoming payments</h3>
            <Link to="/regular-payments" className="panel__link">
              {recurring && recurring.items.length ? 'Manage' : 'Add one'}
            </Link>
          </div>
          {recurring && recurring.items.some((p) => p.active) ? (
            <ul className="dupcoming">
              {recurring.items
                .filter((p) => p.active)
                .slice(0, 4)
                .map((p) => {
                  const meta = categoryMeta('expense', p.category);
                  return (
                    <li key={p.id}>
                      <span className="tx-row__icon" style={{ background: 'var(--red-100)', color: 'var(--red-600)', width: 34, height: 34, borderRadius: 10 }}>
                        <meta.icon size={16} />
                      </span>
                      <div className="dupcoming__name">
                        <strong title={p.name}>{p.name}</strong>
                        <DueBadge p={p} />
                      </div>
                      <b>{money(p.amount)}</b>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <div className="empty">
              <CalendarClock size={26} />
              <p>Add rent, bills and subscriptions to see what's due next.</p>
            </div>
          )}
        </section>

        <section className="panel panel--wide">
          <div className="panel__head">
            <h3>Savings goals</h3>
            <Link to="/savings-goals" className="panel__link">
              {goals && goals.items.length ? 'View all' : 'Create one'}
            </Link>
          </div>
          {goals && goals.items.length ? (
            <ul className="dgoals dgoals--wide">
              {goals.items.slice(0, 3).map((g) => {
                const Icon = goalIcon(g.icon);
                return (
                  <li key={g.id}>
                    <div className="dgoals__row">
                      <Icon size={16} />
                      <span title={g.name}>{g.name}</span>
                      <b>
                        {money(g.savedAmount)} <em>/ {money(g.targetAmount)}</em>
                      </b>
                    </div>
                    <GoalProgress goal={g} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="empty">
              <PiggyBank size={26} />
              <p>Create a goal and watch it fill up in blue.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
