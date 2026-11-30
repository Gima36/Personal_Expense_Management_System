import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, ShieldOff, Ban, CircleCheck, LogOut, KeyRound, Trash2, Save, Mail, MessageSquare, Pencil, X } from 'lucide-react';
import Modal from '../../components/Modal';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import TextInput from '../../components/form/TextInput';
import {
  deleteAdminUser,
  forceLogoutUser,
  getAdminUser,
  sendUserReset,
  setUserRole,
  setUserStatus,
  updateAdminUser,
  type AdminUserDetail,
} from '../../api/admin';
import { ApiError, errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatMoney } from '../../utils/format';
import { LogLine, RoleBadge, StatusBadge, fullName, shortDate } from './adminShared';

type Confirm = null | 'make_admin' | 'remove_admin' | 'suspend' | 'reactivate' | 'logout' | 'reset' | 'delete';

interface Props {
  userId: string | null;
  onClose: () => void;
  /** Called after any change so the list can refresh. */
  onChanged: (message: string) => void;
}

export default function UserPanel({ userId, onClose, onChanged }: Props) {
  const { user: me } = useAuth();
  const [d, setD] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '' });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [typedEmail, setTypedEmail] = useState('');

  const load = (id: string) =>
    getAdminUser(id)
      .then((r) => {
        setD(r);
        setForm({ firstName: r.user.firstName, lastName: r.user.lastName, email: r.user.email, phone: r.user.phone ?? '' });
      })
      .catch((e) => setError(errorMessage(e)));

  useEffect(() => {
    if (!userId) return;
    setD(null);
    setError('');
    setMsg('');
    setEditing(false);
    setConfirm(null);
    load(userId);
  }, [userId]);

  if (!userId) return null;
  const u = d?.user;
  const isMe = !!u && u.id === me?.id;

  async function run(fn: () => Promise<{ message: string }>, after?: 'close') {
    setBusy(true);
    setError('');
    try {
      const r = await fn();
      setConfirm(null);
      onChanged(r.message);
      if (after === 'close') onClose();
      else {
        setMsg(r.message);
        await load(userId!);
      }
    } catch (e) {
      if (e instanceof ApiError && e.fields) setFieldErrors(e.fields);
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function saveDetails(e: FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    run(async () => {
      const r = await updateAdminUser(userId!, { ...form, phone: form.phone.trim() || null });
      setEditing(false);
      return r;
    });
  }

  const confirmBody = () => {
    if (!u) return null;
    switch (confirm) {
      case 'make_admin':
        return <p className="modal__text"><strong>{fullName(u)}</strong> will be able to manage every user, send announcements and see the admin area.</p>;
      case 'remove_admin':
        return <p className="modal__text"><strong>{fullName(u)}</strong> will become a standard user and lose access to the admin area.</p>;
      case 'suspend':
        return (
          <>
            <p className="modal__text"><strong>{fullName(u)}</strong> will be logged out everywhere and won't be able to log in until you reactivate the account. Their data is kept.</p>
            <div className="field-group">
              <label htmlFor="sus-reason">Reason (optional, for the activity log)</label>
              <textarea id="sus-reason" className="textarea" maxLength={200} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </>
        );
      case 'reactivate':
        return <p className="modal__text"><strong>{fullName(u)}</strong> will be able to log in again.</p>;
      case 'logout':
        return <p className="modal__text"><strong>{fullName(u)}</strong> will be logged out on every device and will need to log in again.</p>;
      case 'reset':
        return (
          <>
            <p className="modal__text">
              A 6-digit code will be sent to <strong>{fullName(u)}</strong>. They can use it on the "Forgot password" page to set a new password. You won't see the code.
            </p>
            <div className="send-code__btns">
              <button className={`btn ${channel === 'email' ? 'btn--soft' : 'btn--outline'}`} onClick={() => setChannel('email')}>
                <Mail size={15} /> Email
              </button>
              <button className={`btn ${channel === 'sms' ? 'btn--soft' : 'btn--outline'}`} onClick={() => setChannel('sms')} disabled={!u.phone} title={u.phone ? undefined : 'No phone number on this account'}>
                <MessageSquare size={15} /> SMS
              </button>
            </div>
          </>
        );
      case 'delete':
        return (
          <>
            <p className="modal__text">
              This permanently deletes <strong>{fullName(u)}</strong>'s account, profile picture and <strong>all of their financial data</strong>. It can't be undone.
            </p>
            <TextInput id="del-confirm" label={`Type ${u.email} to confirm`} value={typedEmail} onChange={(e) => setTypedEmail(e.target.value)} autoComplete="off" />
          </>
        );
      default:
        return null;
    }
  };

  const doConfirm = () => {
    if (!u) return;
    switch (confirm) {
      case 'make_admin':
        return run(() => setUserRole(u.id, 'admin'));
      case 'remove_admin':
        return run(() => setUserRole(u.id, 'user'));
      case 'suspend':
        return run(() => setUserStatus(u.id, 'suspended', reason));
      case 'reactivate':
        return run(() => setUserStatus(u.id, 'active'));
      case 'logout':
        return run(() => forceLogoutUser(u.id));
      case 'reset':
        return run(() => sendUserReset(u.id, channel));
      case 'delete':
        return run(() => deleteAdminUser(u.id, typedEmail), 'close');
    }
  };

  const titles: Record<Exclude<Confirm, null>, string> = {
    make_admin: 'Make this user an administrator?',
    remove_admin: 'Remove administrator rights?',
    suspend: 'Suspend this account?',
    reactivate: 'Reactivate this account?',
    logout: 'Log this user out everywhere?',
    reset: 'Send a password reset code?',
    delete: 'Delete this user permanently?',
  };
  const danger = confirm === 'suspend' || confirm === 'delete' || confirm === 'remove_admin';

  return (
    <>
      <Modal open={!confirm} title="User details" onClose={onClose} size="lg">
        {error && !confirm && <Alert tone="error">{error}</Alert>}
        {msg && <Alert tone="success">{msg}</Alert>}
        {!u || !d ? (
          !error && <div className="skeleton-list">{[0, 1, 2].map((i) => <span key={i} />)}</div>
        ) : (
          <div className="upanel">
            <div className="upanel__head">
              <Avatar user={u} size={64} />
              <div>
                <h3>{fullName(u)} {isMe && <span className="upanel__you">(you)</span>}</h3>
                <p>{u.email}{u.phone ? ` · ${u.phone}` : ''}</p>
                <div className="upanel__badges">
                  <RoleBadge role={u.role} />
                  <StatusBadge status={u.status} />
                </div>
              </div>
            </div>

            {u.status === 'suspended' && (
              <Alert tone="error">
                Suspended on {shortDate(u.suspendedAt)}{u.suspendedReason ? ` — ${u.suspendedReason}` : ''}.
              </Alert>
            )}

            <dl className="upanel__facts">
              <div><dt>Joined</dt><dd>{shortDate(u.createdAt)}</dd></div>
              <div><dt>Last login</dt><dd>{shortDate(u.lastLoginAt)}</dd></div>
              <div><dt>Transactions</dt><dd>{d.usage.transactions}</dd></div>
              <div><dt>Income recorded</dt><dd>{formatMoney(d.usage.income, u.currency)}</dd></div>
              <div><dt>Expenses recorded</dt><dd>{formatMoney(d.usage.expenses, u.currency)}</dd></div>
              <div><dt>Budgets · goals · bills</dt><dd>{d.usage.budgets} · {d.usage.savingsGoals} · {d.usage.activeRegularPayments}</dd></div>
            </dl>

            {editing ? (
              <form className="stack upanel__edit" onSubmit={saveDetails} noValidate>
                <div className="form-grid">
                  <TextInput id="a-first" label="First name" value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} error={fieldErrors.firstName} />
                  <TextInput id="a-last" label="Last name" value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} error={fieldErrors.lastName} />
                  <TextInput id="a-email" type="email" label="Email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} error={fieldErrors.email} />
                  <TextInput id="a-phone" type="tel" label="Phone" placeholder="+94771234567" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} error={fieldErrors.phone} />
                </div>
                <div className="modal__actions">
                  <button type="button" className="btn btn--outline" onClick={() => setEditing(false)}><X size={15} /> Cancel</button>
                  <button className="btn btn--blue" disabled={busy}>{busy ? <span className="spinner" /> : <Save size={15} />} Save details</button>
                </div>
              </form>
            ) : (
              <div className="upanel__actions">
                <button className="btn btn--outline" onClick={() => { setEditing(true); setMsg(''); }}><Pencil size={15} /> Edit details</button>
                <button className="btn btn--outline" onClick={() => setConfirm('reset')}><KeyRound size={15} /> Send reset code</button>
                {!isMe && (
                  <>
                    <button className="btn btn--outline" onClick={() => setConfirm('logout')}><LogOut size={15} /> Log out everywhere</button>
                    {u.role === 'admin' ? (
                      <button className="btn btn--outline" onClick={() => setConfirm('remove_admin')}><ShieldOff size={15} /> Remove admin</button>
                    ) : (
                      <button className="btn btn--outline" onClick={() => setConfirm('make_admin')}><ShieldCheck size={15} /> Make admin</button>
                    )}
                    {u.status === 'active' ? (
                      <button className="btn btn--outline upanel__warn" onClick={() => { setReason(''); setConfirm('suspend'); }}><Ban size={15} /> Suspend</button>
                    ) : (
                      <button className="btn btn--blue" onClick={() => setConfirm('reactivate')}><CircleCheck size={15} /> Reactivate</button>
                    )}
                    <button className="btn btn--danger" onClick={() => { setTypedEmail(''); setConfirm('delete'); }}><Trash2 size={15} /> Delete user</button>
                  </>
                )}
              </div>
            )}
            {isMe && <p className="field-hint">You can't change your own role, suspend or delete yourself here. Use My Profile and Settings for your own account.</p>}

            {d.adminHistory.length > 0 && (
              <div className="upanel__history">
                <h4>Admin history for this user</h4>
                <ul className="aloglist">{d.adminHistory.map((l) => <LogLine key={l.id} l={l} />)}</ul>
              </div>
            )}
            <p className="field-hint">For privacy, admins see totals only — never a user's individual transactions.</p>
          </div>
        )}
      </Modal>

      <Modal open={!!confirm} title={confirm ? titles[confirm] : ''} onClose={() => { setConfirm(null); setError(''); }} tone={danger ? 'danger' : 'default'}>
        <div className="stack">
          {confirmBody()}
          {error && <Alert tone="error">{error}</Alert>}
          <div className="modal__actions">
            <button className="btn btn--outline" onClick={() => { setConfirm(null); setError(''); }}>Cancel</button>
            <button
              className={`btn ${danger ? 'btn--danger' : 'btn--blue'}`}
              onClick={doConfirm}
              disabled={busy || (confirm === 'delete' && typedEmail.trim().toLowerCase() !== u?.email)}
            >
              {busy && <span className="spinner" />}
              {confirm === 'make_admin' ? 'Make admin' : confirm === 'remove_admin' ? 'Remove admin' : confirm === 'suspend' ? 'Suspend' : confirm === 'reactivate' ? 'Reactivate' : confirm === 'logout' ? 'Log out' : confirm === 'reset' ? 'Send code' : 'Delete forever'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
