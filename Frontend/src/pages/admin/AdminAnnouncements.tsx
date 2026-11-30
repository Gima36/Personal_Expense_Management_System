import { useEffect, useState, type FormEvent } from 'react';
import { Megaphone, Send, Users } from 'lucide-react';
import Alert from '../../components/Alert';
import Modal from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { createAnnouncement, getAdminStats, listAnnouncements, type Announcement } from '../../api/admin';
import { ApiError, errorMessage } from '../../api/client';

export default function AdminAnnouncements() {
  const { toast, showToast } = useToast();
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [activeUsers, setActiveUsers] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => {
    listAnnouncements().then((r) => setItems(r.items)).catch((e) => setError(errorMessage(e)));
    getAdminStats().then((s) => setActiveUsers(s.users.total - s.users.suspended)).catch(() => {});
  };
  useEffect(load, []);

  function review(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!title.trim()) er.title = 'Add a title';
    if (!message.trim()) er.message = 'Write a message';
    setErrors(er);
    if (!Object.keys(er).length) setConfirming(true);
  }

  async function send() {
    setBusy(true);
    setError('');
    try {
      const r = await createAnnouncement({ title: title.trim(), message: message.trim() });
      setTitle('');
      setMessage('');
      setConfirming(false);
      showToast(r.message);
      load();
    } catch (e) {
      if (e instanceof ApiError && e.fields) setErrors(e.fields);
      setError(errorMessage(e));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="apage apage--narrow">
      <div className="txp__head">
        <div>
          <h2>Announcements</h2>
          <p>Send a message to every active user. It appears in their notifications.</p>
        </div>
      </div>

      <form className="card" onSubmit={review} noValidate>
        <div className="card__head">
          <span className="card__icon card__icon--grad"><Megaphone size={20} /></span>
          <div>
            <h3>New announcement</h3>
            <p>Keep it short — for example planned maintenance or a new feature.</p>
          </div>
        </div>
        <div className="card__body">
          {error && <Alert tone="error">{error}</Alert>}
          <div className={`field-group ${errors.title ? 'has-error' : ''}`}>
            <label htmlFor="an-title">Title</label>
            <div className="input-wrap input-wrap--plain">
              <input id="an-title" maxLength={100} placeholder="e.g. Scheduled maintenance on Sunday" value={title} onChange={(e) => { setTitle(e.target.value); setErrors((x) => ({ ...x, title: '' })); }} />
            </div>
            {errors.title && <p className="field-error">{errors.title}</p>}
          </div>
          <div className={`field-group ${errors.message ? 'has-error' : ''}`}>
            <label htmlFor="an-msg">Message</label>
            <textarea id="an-msg" className="textarea" maxLength={400} rows={4} placeholder="What should everyone know?" value={message} onChange={(e) => { setMessage(e.target.value); setErrors((x) => ({ ...x, message: '' })); }} />
            {errors.message ? <p className="field-error">{errors.message}</p> : <p className="field-hint">{message.length}/400</p>}
          </div>
        </div>
        <div className="card__foot">
          <button className="btn btn--blue" disabled={busy}>
            <Send size={16} /> Review &amp; send
          </button>
        </div>
      </form>

      <section className="panel">
        <div className="panel__head">
          <h3>Sent announcements</h3>
        </div>
        {!items ? (
          <div className="skeleton-list">{[0, 1].map((i) => <span key={i} />)}</div>
        ) : items.length === 0 ? (
          <p className="field-hint">Nothing sent yet.</p>
        ) : (
          <ul className="annlist">
            {items.map((a) => (
              <li key={a.id}>
                <strong>{a.title}</strong>
                <p>{a.message}</p>
                <small>
                  <Users size={13} /> {a.recipients} recipient{a.recipients === 1 ? '' : 's'} · by {a.createdByName} ·{' '}
                  {new Date(a.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                </small>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={confirming} title="Send this announcement?" onClose={() => setConfirming(false)}>
        <div className="stack">
          <p className="modal__text">
            It will go to {activeUsers === null ? 'every active user' : <strong>{activeUsers} active user{activeUsers === 1 ? '' : 's'}</strong>} (including you) and can't be unsent.
          </p>
          <div className="annpreview">
            <span className="nitem__icon"><Megaphone size={18} /></span>
            <div>
              <strong>{title}</strong>
              <p>{message}</p>
            </div>
          </div>
          <div className="modal__actions">
            <button className="btn btn--outline" onClick={() => setConfirming(false)}>Keep editing</button>
            <button className="btn btn--blue" onClick={send} disabled={busy}>
              {busy ? <span className="spinner" /> : <Send size={16} />} Send now
            </button>
          </div>
        </div>
      </Modal>
      {toast}
    </div>
  );
}
