import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Phone, User as UserIcon, UserPlus } from 'lucide-react';
import AuthLayout from './AuthLayout';
import TextInput from '../../components/form/TextInput';
import PasswordInput, { StrengthMeter, isPasswordValid } from '../../components/form/PasswordInput';
import Alert from '../../components/Alert';
import { useAuth } from '../../context/AuthContext';
import { ApiError, errorMessage } from '../../api/client';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+[1-9]\d{7,14}$/;

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
  });
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: '' }));
  };

  function validate() {
    const er: Record<string, string> = {};
    if (!form.firstName.trim()) er.firstName = 'Required';
    if (!form.lastName.trim()) er.lastName = 'Required';
    if (!EMAIL_RE.test(form.email.trim())) er.email = 'Enter a valid email address';
    const phone = form.phone.replace(/[\s\-()]/g, '');
    if (phone && !PHONE_RE.test(phone)) er.phone = 'Use international format, e.g. +94771234567';
    if (!isPasswordValid(form.password)) er.password = 'At least 8 characters with a letter and a number';
    if (form.confirm !== form.password) er.confirm = "Passwords don't match";
    if (!agree) er.agree = 'Please accept the terms to continue';
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;
    setBusy(true);
    try {
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      navigate('/dashboard', { replace: true, state: { welcome: true } });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      side="register"
      title="Create your account"
      subtitle={
        <>
          Already have one? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}

        <div className="auth-form__two">
          <TextInput
            id="firstName"
            label="First name"
            icon={<UserIcon size={18} />}
            autoComplete="given-name"
            value={form.firstName}
            onChange={set('firstName')}
            error={errors.firstName}
            autoFocus
          />
          <TextInput
            id="lastName"
            label="Last name"
            icon={<UserIcon size={18} />}
            autoComplete="family-name"
            value={form.lastName}
            onChange={set('lastName')}
            error={errors.lastName}
          />
        </div>

        <TextInput
          id="email"
          type="email"
          label="Email"
          icon={<Mail size={18} />}
          placeholder="you@gmail.com"
          autoComplete="email"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />

        <TextInput
          id="phone"
          type="tel"
          label="Phone number (optional)"
          icon={<Phone size={18} />}
          placeholder="+94771234567"
          autoComplete="tel"
          value={form.phone}
          onChange={set('phone')}
          error={errors.phone}
          hint="Add it to receive password codes by SMS."
        />

        <div>
          <PasswordInput
            id="password"
            label="Password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            error={errors.password}
          />
          <StrengthMeter password={form.password} />
        </div>

        <PasswordInput
          id="confirm"
          label="Confirm password"
          placeholder="Type it again"
          autoComplete="new-password"
          value={form.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
        />

        <div className={`check ${errors.agree ? 'has-error' : ''}`}>
          <input
            id="agree"
            type="checkbox"
            checked={agree}
            onChange={(e) => {
              setAgree(e.target.checked);
              setErrors((er) => ({ ...er, agree: '' }));
            }}
          />
          <label htmlFor="agree">I agree to the Terms of Service and Privacy Policy.</label>
        </div>
        {errors.agree && <p className="field-error">{errors.agree}</p>}

        <button className="btn btn--red btn--block btn--lg" disabled={busy}>
          {busy ? <span className="spinner" /> : <UserPlus size={18} />}
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
