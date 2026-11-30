import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AtSign, Mail, MessageSquare, Send, KeyRound } from 'lucide-react';
import AuthLayout from './AuthLayout';
import TextInput from '../../components/form/TextInput';
import PasswordInput, { StrengthMeter, isPasswordValid } from '../../components/form/PasswordInput';
import CodeInput from '../../components/form/CodeInput';
import Alert, { DevCodeNotice } from '../../components/Alert';
import { api, ApiError, errorMessage, type CodeResponse } from '../../api/client';

type Channel = 'email' | 'sms';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState<Channel>('email');
  const [sent, setSent] = useState<CodeResponse | null>(null);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    setError('');
    if (!identifier.trim()) {
      setError('Please enter the email or phone number on your account.');
      return;
    }
    setBusy(true);
    try {
      const r = await api<CodeResponse>('/auth/forgot-password', {
        method: 'POST',
        body: { identifier: identifier.trim(), channel },
      });
      setSent(r);
      setCode('');
      setStep(2);
      setCooldown(60);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(e: FormEvent) {
    e.preventDefault();
    setError('');
    const fe: Record<string, string> = {};
    if (code.length !== 6) fe.code = 'Enter the 6-digit code';
    if (!isPasswordValid(pw)) fe.newPassword = 'At least 8 characters with a letter and a number';
    if (confirm !== pw) fe.confirm = "Passwords don't match";
    setFieldErrors(fe);
    if (Object.keys(fe).length) return;

    setBusy(true);
    try {
      const r = await api<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: { identifier: identifier.trim(), code, newPassword: pw },
      });
      navigate('/login', { replace: true, state: { message: r.message } });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setFieldErrors(err.fields);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      side="reset"
      title={step === 1 ? 'Forgot your password?' : 'Check your messages'}
      subtitle={
        step === 1 ? (
          "Tell us where to send a reset code and we'll get you back in."
        ) : (
          <>
            {sent?.sentTo ? (
              <>
                We sent a 6-digit code to <strong>{sent.sentTo}</strong>.
              </>
            ) : (
              sent?.message
            )}{' '}
            It expires in 10 minutes.
          </>
        )
      }
    >
      <div className="steps-indicator" aria-hidden="true">
        <span className="on">1</span>
        <i className={step === 2 ? 'on' : ''} />
        <span className={step === 2 ? 'on' : ''}>2</span>
      </div>

      {step === 1 ? (
        <form className="auth-form" onSubmit={requestCode} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <TextInput
            id="identifier"
            label="Email or phone number"
            icon={<AtSign size={18} />}
            placeholder="you@gmail.com or +94771234567"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoFocus
          />

          <fieldset className="channel-pick">
            <legend>Send the code by</legend>
            <label className={`channel ${channel === 'email' ? 'channel--on channel--blue' : ''}`}>
              <input type="radio" name="channel" checked={channel === 'email'} onChange={() => setChannel('email')} />
              <Mail size={20} />
              <span>
                <strong>Email</strong>
                <small>To your Gmail / inbox</small>
              </span>
            </label>
            <label className={`channel ${channel === 'sms' ? 'channel--on channel--red' : ''}`}>
              <input type="radio" name="channel" checked={channel === 'sms'} onChange={() => setChannel('sms')} />
              <MessageSquare size={20} />
              <span>
                <strong>SMS</strong>
                <small>To your phone number</small>
              </span>
            </label>
          </fieldset>

          <button className="btn btn--red btn--block btn--lg" disabled={busy}>
            {busy ? <span className="spinner" /> : <Send size={18} />}
            {busy ? 'Sending…' : 'Send code'}
          </button>
          <p className="auth-form__foot">
            Remembered it? <Link to="/login">Back to log in</Link>
          </p>
        </form>
      ) : (
        <form className="auth-form" onSubmit={resetPassword} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <DevCodeNotice code={sent?.devCode} />

          <div className="field-group">
            <label>Verification code</label>
            <CodeInput value={code} onChange={setCode} error={!!fieldErrors.code} autoFocus />
            {fieldErrors.code && <p className="field-error">{fieldErrors.code}</p>}
            <div className="auth-form__row auth-form__row--between">
              <button type="button" className="auth-link" onClick={() => setStep(1)}>
                Change email / method
              </button>
              <button
                type="button"
                className="auth-link"
                disabled={cooldown > 0 || busy}
                onClick={() => requestCode()}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </div>

          <div>
            <PasswordInput
              id="newPassword"
              label="New password"
              autoComplete="new-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              error={fieldErrors.newPassword}
            />
            <StrengthMeter password={pw} />
          </div>
          <PasswordInput
            id="confirm"
            label="Confirm new password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={fieldErrors.confirm}
          />

          <button className="btn btn--red btn--block btn--lg" disabled={busy}>
            {busy ? <span className="spinner" /> : <KeyRound size={18} />}
            {busy ? 'Saving…' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
