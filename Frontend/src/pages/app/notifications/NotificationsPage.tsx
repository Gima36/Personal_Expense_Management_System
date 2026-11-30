import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCheck, Trash2, BellOff, Mail, MailOpen, Settings as SettingsIcon, ChevronDown } from 'lucide-react';
import Alert from '../../../components/Alert';
import { useToast } from '../../../components/Toast';
import NotificationItem from '../../../components/notifications/NotificationItem';
import {
  clearRead,
  deleteNotification,
  listNotifications,
  markAllRead,
  markNotification,
  announceNotificationsChanged,
  NOTIFICATIONS_CHANGED,
  type AppNotification,
} from '../../../api/notifications';
import { errorMessage } from '../../../api/client';

function groupLabel(iso: string) {
  const d = new Date(iso).toDateString();
  if (d === new Date().toDateString()) return 'Today';
  if (d === new Date(Date.now() - 86_400_000).toDateString()) return 'Yesterday';
  if (Date.now() - new Date(iso).getTime() < 7 * 86_400_000) return 'This week';
  return 'Earlier';
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { toast, showToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let current = true;
    setError('');
    listNotifications(filter, 1)
      .then((r) => {
        if (!current) return;
        setItems(r.items);
        setUnread(r.unread);
        setPage(1);
        setPages(r.pages);
      })
      .catch((e) => current && setError(errorMessage(e)));
    return () => {
      current = false;
    };
  }, [filter, refreshKey]);

  // The bell's dropdown can also change things — stay in sync with it.
  useEffect(() => {
    const onChange = () => setRefreshKey((k) => k + 1);
    window.addEventListener(NOTIFICATIONS_CHANGED, onChange);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, onChange);
  }, []);

  async function loadMore() {
    const next = page + 1;
    try {
      const r = await listNotifications(filter, next);
      setItems((list) => [...(list ?? []), ...r.items]);
      setPage(next);
      setPages(r.pages);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  /** Applies a change locally first, then tells the bell. */
  async function act(fn: () => Promise<unknown>, local: (list: AppNotification[]) => AppNotification[], msg?: string) {
    setError('');
    const before = items;
    setItems((list) => (list ? local(list) : list));
    try {
      await fn();
      if (msg) showToast(msg);
      announceNotificationsChanged();
    } catch (e) {
      setItems(before);
      setError(errorMessage(e));
    }
  }

  async function open(n: AppNotification) {
    if (!n.read) await markNotification(n.id, true).catch(() => {});
    announceNotificationsChanged();
    if (n.link) navigate(n.link);
  }

  const toggleRead = (n: AppNotification) => {
    setUnread((u) => u + (n.read ? 1 : -1));
    return act(
      () => markNotification(n.id, !n.read),
      (list) => (filter === 'unread' && !n.read ? list.filter((x) => x.id !== n.id) : list.map((x) => (x.id === n.id ? { ...x, read: !x.read } : x))),
    );
  };

  const remove = (n: AppNotification) => {
    if (!n.read) setUnread((u) => u - 1);
    return act(() => deleteNotification(n.id), (list) => list.filter((x) => x.id !== n.id), 'Notification removed.');
  };

  async function readAll() {
    setBusy(true);
    await act(markAllRead, (list) => (filter === 'unread' ? [] : list.map((x) => ({ ...x, read: true }))), 'All notifications marked as read.');
    setUnread(0);
    setBusy(false);
  }

  async function clear() {
    setBusy(true);
    try {
      const r = await clearRead();
      showToast(r.message);
      announceNotificationsChanged();
      setRefreshKey((k) => k + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const groups: { label: string; items: AppNotification[] }[] = [];
  for (const n of items ?? []) {
    const label = groupLabel(n.createdAt);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }
  const hasRead = (items ?? []).some((n) => n.read);

  return (
    <div className="npage">
      <div className="txp__head">
        <div>
          <h2>Notifications</h2>
          <p>Budget alerts, bill reminders, goal milestones and account security in one place.</p>
        </div>
        <div className="txp__actions">
          <button className="btn btn--outline" onClick={clear} disabled={busy || !hasRead}>
            <Trash2 size={16} /> Clear read
          </button>
          <button className="btn btn--blue" onClick={readAll} disabled={busy || unread === 0}>
            <CheckCheck size={16} /> Mark all as read
          </button>
        </div>
      </div>

      <div className="filters npage__filters">
        <div className="seg" role="radiogroup" aria-label="Show">
          <button role="radio" aria-checked={filter === 'all'} className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
            All
          </button>
          <button role="radio" aria-checked={filter === 'unread'} className={filter === 'unread' ? 'on' : ''} onClick={() => setFilter('unread')}>
            Unread {unread > 0 && <span className="npage__count">{unread}</span>}
          </button>
        </div>
        <Link to="/settings" className="npage__prefs">
          <SettingsIcon size={15} /> Notification settings
        </Link>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!items ? (
        <div className="skeleton-list">{[0, 1, 2, 3].map((i) => <span key={i} />)}</div>
      ) : items.length === 0 ? (
        <div className="panel empty empty--big bempty">
          <BellOff size={34} />
          <h3>{filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}</h3>
          <p>
            {filter === 'unread'
              ? "You're all caught up."
              : "We'll let you know when a budget is running low, a bill is due or you reach a savings goal."}
          </p>
        </div>
      ) : (
        <div className="panel npage__list">
          {groups.map((g) => (
            <section key={g.label} className="ngroup">
              <h4>{g.label}</h4>
              <ul className="nlist">
                {g.items.map((n) => (
                  <NotificationItem
                    key={n.id}
                    n={n}
                    onOpen={open}
                    actions={
                      <>
                        <button className="icon-action" onClick={() => toggleRead(n)} aria-label={n.read ? 'Mark as unread' : 'Mark as read'} title={n.read ? 'Mark as unread' : 'Mark as read'}>
                          {n.read ? <Mail size={16} /> : <MailOpen size={16} />}
                        </button>
                        <button className="icon-action icon-action--danger" onClick={() => remove(n)} aria-label="Remove notification" title="Remove">
                          <Trash2 size={16} />
                        </button>
                      </>
                    }
                  />
                ))}
              </ul>
            </section>
          ))}
          {page < pages && (
            <button className="btn btn--outline npage__more" onClick={loadMore}>
              <ChevronDown size={16} /> Show older
            </button>
          )}
        </div>
      )}
      {toast}
    </div>
  );
}
