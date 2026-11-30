import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AtSign, LogIn } from 'lucide-react';
import AuthLayout from './AuthLayout';
import TextInput from '../../components/form/TextInput';
import PasswordInput from '../../components/form/PasswordInput';
import Alert from '../../components/Alert';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../api/client';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; message?: string } | null;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter your email (or phone) and password.');
      return;
    }
    setBusy(true);
    try {
      const u = await login(identifier.trim(), password);
      const home = u.role === 'admin' ? '/admin' : '/dashboard';
      const from = state?.from && state.from !== '/login' && (u.role === 'admin' || !state.from.startsWith('/admin')) ? state.from : null;
      navigate(from ?? home, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      side="login"
      title="Log in"
      subtitle={
        <>
          New to MoneyMate? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {state?.message && !error && <Alert tone="success">{state.message}</Alert>}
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

        <div>
          <PasswordInput
            id="password"
            label="Password"
            placeholder="Your password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="auth-form__row">
            <Link to="/forgot-password" className="auth-link">
              Forgot password?
            </Link>
          </div>
        </div>

        <button className="btn btn--red btn--block btn--lg" disabled={busy}>
          {busy ? <span className="spinner" /> : <LogIn size={18} />}
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthLayout>
  );
}
