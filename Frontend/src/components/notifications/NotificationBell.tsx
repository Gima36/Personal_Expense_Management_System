import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, BellOff } from 'lucide-react';
import NotificationItem from './NotificationItem';
import {
  getUnread,
  markAllRead,
  markNotification,
  announceNotificationsChanged,
  NOTIFICATIONS_CHANGED,
  type AppNotification,
} from '../../api/notifications';

const POLL_MS = 60_000;

/** Shared unread count: refreshes on page change, every minute, and when told something changed. */
export function useUnreadCount() {
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const [latest, setLatest] = useState<AppNotification[]>([]);

  const refresh = useCallback(() => {
    getUnread()
      .then((r) => {
        setUnread(r.unread);
        setLatest(r.latest);
      })
      .catch(() => {});
  }, []);

  useEffect(refresh, [refresh, location.pathname]);
  useEffect(() => {
    const t = setInterval(refresh, POLL_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
    };
  }, [refresh]);

  return { unread, latest, refresh };
}

export default function NotificationBell({ unread, latest, refresh }: ReturnType<typeof useUnreadCount>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function openItem(n: AppNotification) {
    setOpen(false);
    if (!n.read) {
      await markNotification(n.id, true).catch(() => {});
      announceNotificationsChanged();
    }
    navigate(n.link ?? '/notifications');
  }

  async function readAll() {
    await markAllRead().catch(() => {});
    refresh();
    announceNotificationsChanged();
  }

  return (
    <div className="nbell" ref={ref}>
      <button
        className={`icon-btn nbell__btn ${open ? 'is-open' : ''}`}
        onClick={() => {
          setOpen((o) => !o);
          if (!open) refresh();
        }}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell size={20} />
        {unread > 0 && <span className="nbell__badge">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className="nbell__panel" role="dialog" aria-label="Recent notifications">
          <div className="nbell__head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button className="auth-link" onClick={readAll}>
                <CheckCheck size={14} /> Mark all as read
              </button>
            )}
          </div>
          {latest.length ? (
            <ul className="nlist nlist--compact">
              {latest.map((n) => (
                <NotificationItem key={n.id} n={n} onOpen={openItem} compact />
              ))}
            </ul>
          ) : (
            <div className="nbell__empty">
              <BellOff size={22} />
              <p>You're all caught up.</p>
            </div>
          )}
          <Link to="/notifications" className="nbell__all">
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
