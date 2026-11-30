import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Mail, Phone, Save, Trash2, User as UserIcon, ShieldCheck, ChevronRight, CalendarDays } from 'lucide-react';
import Avatar from '../../components/Avatar';
import TextInput from '../../components/form/TextInput';
import Alert from '../../components/Alert';
import { useAuth } from '../../context/AuthContext';
import { api, ApiError, errorMessage, type User } from '../../api/client';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'LKR', 'INR', 'AUD', 'CAD', 'JPY', 'SGD', 'AED'];
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default function Profile() {
  const { user, setUser } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const initial = () => ({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    bio: user?.bio ?? '',
    currency: user?.currency ?? 'USD',
  });
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [photoMsg, setPhotoMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  if (!user) return null;

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => (form[k] ?? '') !== (initial()[k] ?? ''));

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: '' }));
    setMsg(null);
  };

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.firstName.trim()) er.firstName = 'Required';
    if (!form.lastName.trim()) er.lastName = 'Required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) er.email = 'Enter a valid email address';
    const phone = form.phone.replace(/[\s\-()]/g, '');
    if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) er.phone = 'Use international format, e.g. +94771234567';
    setErrors(er);
    if (Object.keys(er).length) return;

    setSaving(true);
    try {
      const r = await api<{ user: User; message: string }>('/users/me', {
        method: 'PATCH',
        body: { ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), phone },
      });
      setUser(r.user);
      setForm({
        firstName: r.user.firstName,
        lastName: r.user.lastName,
        email: r.user.email,
        phone: r.user.phone ?? '',
        bio: r.user.bio,
        currency: r.user.currency,
      });
      setMsg({ tone: 'success', text: r.message });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  async function onPickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoMsg(null);
    if (!TYPES.includes(file.type)) return setPhotoMsg({ tone: 'error', text: 'Please choose a JPG, PNG, WEBP or GIF image.' });
    if (file.size > MAX_BYTES) return setPhotoMsg({ tone: 'error', text: 'Image must be 2 MB or smaller.' });

    setPreview(URL.createObjectURL(file));
    setUploading(true);
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const r = await api<{ user: User; message: string }>('/users/me/avatar', { method: 'POST', body: fd });
      setUser(r.user);
      setPhotoMsg({ tone: 'success', text: r.message });
    } catch (err) {
      setPhotoMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setPreview(null);
      setUploading(false);
    }
  }

  async function onRemovePhoto() {
    setUploading(true);
    setPhotoMsg(null);
    try {
      const r = await api<{ user: User; message: string }>('/users/me/avatar', { method: 'DELETE' });
      setUser(r.user);
      setPhotoMsg({ tone: 'success', text: r.message });
    } catch (err) {
      setPhotoMsg({ tone: 'error', text: errorMessage(err) });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="page page--narrow">
      <section className="profile-card">
        <div className="profile-card__banner" />
        <div className="profile-card__body">
          <div className={`avatar-edit ${uploading ? 'is-busy' : ''}`}>
            <Avatar user={{ ...user, avatar: preview ?? user.avatar }} size={112} />
            <button
              className="avatar-edit__btn"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              aria-label="Upload profile picture"
            >
              {uploading ? <span className="spinner" /> : <Camera size={18} />}
            </button>
            <input ref={fileRef} type="file" accept={TYPES.join(',')} hidden onChange={onPickFile} />
          </div>
          <div className="profile-card__info">
            <h2>
              {user.firstName} {user.lastName}
            </h2>
            <p>{user.email}</p>
            <p className="profile-card__since">
              <CalendarDays size={14} /> Member since{' '}
              {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div className="profile-card__photo-actions">
            <button className="btn btn--soft" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Camera size={16} /> {user.avatar ? 'Change photo' : 'Upload photo'}
            </button>
            {user.avatar && (
              <button className="btn btn--outline" onClick={onRemovePhoto} disabled={uploading}>
                <Trash2 size={16} /> Remove
              </button>
            )}
          </div>
        </div>
        {photoMsg && (
          <div className="profile-card__msg">
            <Alert tone={photoMsg.tone}>{photoMsg.text}</Alert>
          </div>
        )}
        <p className="profile-card__hint">JPG, PNG, WEBP or GIF · up to 2 MB</p>
      </section>

      <form className="card" onSubmit={onSave} noValidate>
        <div className="card__head">
          <div>
            <h3>Personal details</h3>
            <p>Keep your details up to date so password codes reach you.</p>
          </div>
        </div>

        <div className="card__body form-grid">
          {msg && (
            <div className="span-2">
              <Alert tone={msg.tone}>{msg.text}</Alert>
            </div>
          )}
          <TextInput id="firstName" label="First name" icon={<UserIcon size={18} />} value={form.firstName} onChange={set('firstName')} error={errors.firstName} autoComplete="given-name" />
          <TextInput id="lastName" label="Last name" icon={<UserIcon size={18} />} value={form.lastName} onChange={set('lastName')} error={errors.lastName} autoComplete="family-name" />
          <TextInput id="email" type="email" label="Email" icon={<Mail size={18} />} value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
          <TextInput id="phone" type="tel" label="Phone number" icon={<Phone size={18} />} placeholder="+94771234567" value={form.phone} onChange={set('phone')} error={errors.phone} hint="Used to send password codes by SMS." autoComplete="tel" />

          {user.role !== 'admin' && (
          <div className="field-group">
            <label htmlFor="currency">Currency</label>
            <div className="input-wrap">
              <select id="currency" value={form.currency} onChange={set('currency')}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          )}

          <div className="field-group span-2">
            <label htmlFor="bio">About you</label>
            <textarea id="bio" className="textarea" maxLength={200} placeholder={user.role === 'admin' ? 'A short note about yourself' : 'A short note, e.g. your money goals for this year'} value={form.bio} onChange={set('bio')} />
            <p className="field-hint">{form.bio.length}/200</p>
          </div>
        </div>

        <div className="card__foot">
          <button type="button" className="btn btn--outline" disabled={!dirty || saving} onClick={() => { setForm(initial()); setErrors({}); }}>
            Cancel
          </button>
          <button className="btn btn--blue" disabled={!dirty || saving}>
            {saving ? <span className="spinner" /> : <Save size={16} />} {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      <Link to="/settings" className="card link-card">
        <ShieldCheck size={22} />
        <div>
          <strong>Password &amp; account</strong>
          <p>Change your password or delete your account</p>
        </div>
        <ChevronRight size={20} />
      </Link>
    </div>
  );
}
