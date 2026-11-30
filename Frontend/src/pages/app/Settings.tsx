import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Mail, MessageSquare, Bell, AlertTriangle, Trash2 } from 'lucide-react';
import PasswordInput, { StrengthMeter, isPasswordValid } from '../../components/form/PasswordInput';
import CodeInput from '../../components/form/CodeInput';
import Alert, { DevCodeNotice } from '../../components/Alert';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { api, ApiError, errorMessage, type CodeResponse, type User } from '../../api/client';

/* ---------------- Change password ---------------- */
function ChangePassword() {
  const { user, setToken } = useAuth();
  const [sent, setSent] = useState<(CodeResponse & { channel: 'email' | 'sms' }) | null>(null);
  const [form, setForm] = useState({ current: '', code: '', next: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<'' | 'email' | 'sms' | 'save'>('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function sendCode(channel: 'email' | 'sms') {
    setBusy(channel);
    setMsg(null);
    try {
      const r = await api<CodeResponse>('/users/me/password/code', { method: 'POST', body: { channel } });
      setSent({ ...r, channel });
      setForm((f) => ({ ...f, code: '' }));
      setCooldown(60);
    } catch (err) {
      setMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setBusy('');
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.current) er.currentPassword = 'Enter your current password';
    if (form.code.length !== 6) er.code = 'Enter the 6-digit code';
    if (!isPasswordValid(form.next)) er.newPassword = 'At least 8 characters with a letter and a number';
    else if (form.next === form.current) er.newPassword = 'Must be different from your current password';
    if (form.confirm !== form.next) er.confirm = "Passwords don't match";
    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy('save');
    setMsg(null);
    try {
      const r = await api<{ message: string; token: string }>('/users/me/password', {
        method: 'PATCH',
        body: { currentPassword: form.current, code: form.code, newPassword: form.next },
      });
      setToken(r.token);
      setForm({ current: '', code: '', next: '', confirm: '' });
      setSent(null);
      setMsg({ tone: 'success', text: `${r.message} Other devices have been logged out.` });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="card">
      <div className="card__head">
        <span className="card__icon card__icon--blue">
          <KeyRound size={20} />
        </span>
        <div>
          <h3>Change password</h3>
          <p>For your security we'll send a verification code before changing it.</p>
        </div>
      </div>

      <div className="card__body">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

        {!sent ? (
          <div className="send-code">
            <p>Where should we send your code?</p>
            <div className="send-code__btns">
              <button className="btn btn--soft" onClick={() => sendCode('email')} disabled={!!busy}>
                {busy === 'email' ? <span className="spinner" /> : <Mail size={16} />} Email me a code
              </button>
              <button
                className="btn btn--outline"
                onClick={() => sendCode('sms')}
                disabled={!!busy || !user?.phone}
                title={user?.phone ? undefined : 'Add a phone number in My Profile first'}
              >
                {busy === 'sms' ? <span className="spinner" /> : <MessageSquare size={16} />} Text me a code
              </button>
            </div>
            {!user?.phone && <p className="field-hint">Add a phone number in My Profile to receive codes by SMS.</p>}
          </div>
        ) : (
          <form className="stack" onSubmit={onSubmit} noValidate>
            <Alert tone="info">
              Code sent by {sent.channel === 'sms' ? 'SMS' : 'email'} to <strong>{sent.sentTo}</strong>. It expires in 10
              minutes.
            </Alert>
            <DevCodeNotice code={sent.devCode} />

            <div className="field-group">
              <label>Verification code</label>
              <CodeInput value={form.code} onChange={(code) => setForm((f) => ({ ...f, code }))} error={!!errors.code} />
              {errors.code && <p className="field-error">{errors.code}</p>}
              <div className="auth-form__row auth-form__row--between">
                <button type="button" className="auth-link" onClick={() => setSent(null)}>
                  Use a different method
                </button>
                <button type="button" className="auth-link" disabled={cooldown > 0 || !!busy} onClick={() => sendCode(sent.channel)}>
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </div>

            <PasswordInput id="current" label="Current password" autoComplete="current-password" value={form.current} onChange={(e) => setForm((f) => ({ ...f, current: e.target.value }))} error={errors.currentPassword} />
            <div className="form-grid">
              <div>
                <PasswordInput id="next" label="New password" autoComplete="new-password" value={form.next} onChange={(e) => setForm((f) => ({ ...f, next: e.target.value }))} error={errors.newPassword} />
                <StrengthMeter password={form.next} />
              </div>
              <PasswordInput id="confirmNext" label="Confirm new password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} error={errors.confirm} />
            </div>
            <div className="card__foot card__foot--inline">
              <button className="btn btn--blue" disabled={!!busy}>
                {busy === 'save' ? <span className="spinner" /> : <KeyRound size={16} />} Update password
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

/* ---------------- Notification preferences ---------------- */
function Preferences() {
  const { user, setUser } = useAuth();
  const [error, setError] = useState('');
  if (!user) return null;

  const items: { key: keyof User['preferences']; label: string; text: string }[] = [
    { key: 'budgetAlerts', label: 'Budget alerts', text: 'Warn me when a budget is close to its limit or over it.' },
    { key: 'paymentReminders', label: 'Bill reminders', text: 'Remind me before regular payments are due, and tell me when one is overdue or added automatically.' },
    { key: 'goalUpdates', label: 'Savings goal updates', text: 'Celebrate when I reach a savings goal.' },
    { key: 'weeklySummary', label: 'Weekly summary', text: 'A short recap of last week’s income and spending every Monday.' },
    { key: 'emailNotifications', label: 'Security emails', text: 'Also email me when my password is changed or reset.' },
  ];

  // Budget, bill, goal and weekly-summary alerts are about personal finances, which admins don't track.
  const shown = user.role === 'admin' ? items.filter((i) => i.key === 'emailNotifications') : items;

  async function toggle(key: keyof User['preferences']) {
    if (!user) return;
    const prev = user;
    const next = { ...user, preferences: { ...user.preferences, [key]: !user.preferences[key] } };
    setUser(next); // optimistic
    setError('');
    try {
      const r = await api<{ user: User }>('/users/me', { method: 'PATCH', body: { preferences: next.preferences } });
      setUser(r.user);
    } catch (err) {
      setUser(prev);
      setError(errorMessage(err));
    }
  }

  return (
    <section className="card">
      <div className="card__head">
        <span className="card__icon card__icon--grad">
          <Bell size={20} />
        </span>
        <div>
          <h3>Notifications</h3>
          <p>Choose what MoneyMate tells you about.</p>
        </div>
      </div>
      <div className="card__body">
        {error && <Alert tone="error">{error}</Alert>}
        <ul className="toggles">
          {shown.map((it) => (
            <li key={it.key}>
              <div>
                <strong>{it.label}</strong>
                <p>{it.text}</p>
              </div>
              <label className="switch" aria-label={it.label}>
                <input type="checkbox" checked={user.preferences[it.key]} onChange={() => toggle(it.key)} />
                <span />
              </label>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Delete account ---------------- */
function DangerZone() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [understand, setUnderstand] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    setOpen(false);
    setPassword('');
    setUnderstand(false);
    setError('');
  };

  async function onDelete(e: FormEvent) {
    e.preventDefault();
    if (!password) return setError('Please enter your password.');
    setBusy(true);
    setError('');
    try {
      const r = await api<{ message: string }>('/users/me', { method: 'DELETE', body: { password } });
      logout();
      navigate('/login', { replace: true, state: { message: r.message } });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <section className="card card--danger">
      <div className="card__head">
        <span className="card__icon card__icon--red">
          <AlertTriangle size={20} />
        </span>
        <div>
          <h3>Delete account</h3>
          <p>Permanently remove your account, profile picture and all your data.</p>
        </div>
        <button className="btn btn--danger card__head-action" onClick={() => setOpen(true)}>
          <Trash2 size={16} /> Delete account
        </button>
      </div>

      <Modal open={open} title="Delete your account?" onClose={close} tone="danger">
        <form onSubmit={onDelete} className="stack">
          <p className="modal__text">
            This <strong>cannot be undone</strong>. Your profile, photo and all financial records will be permanently
            deleted.
          </p>
          {error && <Alert tone="error">{error}</Alert>}
          <PasswordInput id="deletePassword" label="Enter your password to confirm" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="check">
            <input id="understand" type="checkbox" checked={understand} onChange={(e) => setUnderstand(e.target.checked)} />
            <label htmlFor="understand">I understand that my account will be deleted permanently.</label>
          </div>
          <div className="modal__actions">
            <button type="button" className="btn btn--outline" onClick={close}>
              Keep my account
            </button>
            <button className="btn btn--danger" disabled={!understand || busy}>
              {busy ? <span className="spinner" /> : <Trash2 size={16} />} Delete forever
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

export default function Settings() {
  return (
    <div className="page page--narrow">
      <div className="page__intro">
        <h2>Settings</h2>
        <p>Manage your password, notifications and account.</p>
      </div>
      <ChangePassword />
      <Preferences />
      <DangerZone />
    </div>
  );
}

