import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, UserPlus, Activity, Ban, ShieldCheck, ArrowLeftRight, Target, PiggyBank, CalendarClock, ArrowRight } from 'lucide-react';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import { getAdminStats, type AdminStats } from '../../api/admin';
import { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { monthLabel } from '../../utils/format';
import { LogLine, RoleBadge, StatusBadge, fullName, shortDate } from './adminShared';

export default function AdminOverview() {
  const { user } = useAuth();
  const [s, setS] = useState<AdminStats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getAdminStats().then(setS).catch((e) => setError(errorMessage(e)));
  }, []);

  const maxSignups = s ? Math.max(1, ...s.signups.map((m) => m.count)) : 1;

  return (
    <div className="apage">
      <div className="txp__head">
        <div>
          <h2>Admin overview</h2>
          <p>Welcome, {user?.firstName}. Here's how MoneyMate is being used.</p>
        </div>
        <div className="txp__actions">
          <Link to="/admin/users" className="btn btn--blue">
            <Users size={16} /> Manage users
          </Link>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!s ? (
        !error && <div className="skeleton-list">{[0, 1, 2].map((i) => <span key={i} />)}</div>
      ) : (
        <>
          <section className="akpis">
            <article className="akpi akpi--blue">
              <Users size={20} />
              <strong>{s.users.total}</strong>
              <span>Total users</span>
            </article>
            <article className="akpi akpi--grad">
              <UserPlus size={20} />
              <strong>{s.users.newThisMonth}</strong>
              <span>Joined this month</span>
            </article>
            <article className="akpi akpi--green">
              <Activity size={20} />
              <strong>{s.users.activeLast30Days}</strong>
              <span>Logged in, last 30 days</span>
            </article>
            <article className="akpi akpi--red">
              <Ban size={20} />
              <strong>{s.users.suspended}</strong>
              <span>Suspended</span>
            </article>
            <article className="akpi akpi--dark">
              <ShieldCheck size={20} />
              <strong>{s.users.admins}</strong>
              <span>Administrators</span>
            </article>
          </section>

          <div className="rep__grid">
            <section className="panel">
              <div className="panel__head">
                <h3>New sign-ups</h3>
                <span className="panel__sub">Last 6 months</span>
              </div>
              <div className="sbars" role="img" aria-label={`Sign-ups per month: ${s.signups.map((m) => `${monthLabel(m.month, 'long')} ${m.count}`).join(', ')}`}>
                {s.signups.map((m) => (
                  <div key={m.month} className="sbars__col" title={`${monthLabel(m.month, 'long')}: ${m.count} sign-up${m.count === 1 ? '' : 's'}`}>
                    <span className="sbars__val">{m.count}</span>
                    <div className="sbars__track">
                      <span style={{ height: `${(m.count / maxSignups) * 100}%` }} />
                    </div>
                    <span className="sbars__label">{monthLabel(m.month)}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <div className="panel__head">
                <h3>What people are tracking</h3>
              </div>
              <ul className="ausage">
                <li><ArrowLeftRight size={18} /> <span>Transactions recorded</span> <b>{s.activity.transactions.toLocaleString()}</b></li>
                <li><Target size={18} /> <span>Budgets set</span> <b>{s.activity.budgets.toLocaleString()}</b></li>
                <li><PiggyBank size={18} /> <span>Savings goals</span> <b>{s.activity.savingsGoals.toLocaleString()}</b></li>
                <li><CalendarClock size={18} /> <span>Active regular payments</span> <b>{s.activity.activeRegularPayments.toLocaleString()}</b></li>
              </ul>
              <p className="field-hint">Counts only — users keep their money in different currencies, so amounts aren't added together.</p>
            </section>
          </div>

          <div className="rep__grid rep__grid--even">
            <section className="panel">
              <div className="panel__head">
                <h3>Newest users</h3>
                <Link to="/admin/users" className="panel__link">All users</Link>
              </div>
              <ul className="anew">
                {s.recentUsers.map((u) => (
                  <li key={u.id}>
                    <Link to={`/admin/users?open=${u.id}`}>
                      <Avatar user={u} size={36} />
                      <span className="anew__name">
                        <strong>{fullName(u)}</strong>
                        <small>{u.email}</small>
                      </span>
                      <span className="anew__meta">
                        <RoleBadge role={u.role} />
                        {u.status === 'suspended' && <StatusBadge status={u.status} />}
                        <small>{shortDate(u.createdAt)}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel">
              <div className="panel__head">
                <h3>Recent admin activity</h3>
                <Link to="/admin/activity" className="panel__link">Full log <ArrowRight size={13} /></Link>
              </div>
              {s.recentActivity.length ? (
                <ul className="aloglist">{s.recentActivity.map((l) => <LogLine key={l.id} l={l} />)}</ul>
              ) : (
                <p className="field-hint">No admin actions yet. Changes you make to users will be recorded here.</p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
