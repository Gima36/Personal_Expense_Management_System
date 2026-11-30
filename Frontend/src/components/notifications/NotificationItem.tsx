import type { ReactNode } from 'react';
import {
  Sparkles,
  AlertTriangle,
  OctagonAlert,
  CalendarClock,
  Zap,
  Trophy,
  ShieldCheck,
  BarChart3,
  Megaphone,
  type LucideIcon,
} from 'lucide-react';
import type { AppNotification, NotificationType } from '../../api/notifications';

export const TYPE_META: Record<NotificationType, { icon: LucideIcon; tone: string; label: string }> = {
  welcome: { icon: Sparkles, tone: 'grad', label: 'Welcome' },
  budget_warning: { icon: AlertTriangle, tone: 'amber', label: 'Budget' },
  budget_over: { icon: OctagonAlert, tone: 'red', label: 'Budget' },
  payment_due: { icon: CalendarClock, tone: 'amber', label: 'Bill reminder' },
  payment_overdue: { icon: AlertTriangle, tone: 'red', label: 'Overdue bill' },
  payment_auto: { icon: Zap, tone: 'blue', label: 'Regular payment' },
  goal_reached: { icon: Trophy, tone: 'grad', label: 'Savings goal' },
  security: { icon: ShieldCheck, tone: 'blue', label: 'Security' },
  weekly_summary: { icon: BarChart3, tone: 'blue', label: 'Weekly summary' },
  announcement: { icon: Megaphone, tone: 'grad', label: 'Announcement' },
};

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "Tue, Nov 24". */
export function timeAgo(iso: string) {
  const then = new Date(iso);
  const mins = Math.floor((Date.now() - then.getTime()) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  const sameDay = then.toDateString() === new Date().toDateString();
  if (sameDay) return `${hours} h ago`;
  const yesterday = new Date(Date.now() - 86_400_000).toDateString() === then.toDateString();
  if (yesterday) return 'Yesterday';
  return then.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

interface Props {
  n: AppNotification;
  onOpen: (n: AppNotification) => void;
  actions?: ReactNode;
  compact?: boolean;
}

export default function NotificationItem({ n, onOpen, actions, compact }: Props) {
  const meta = TYPE_META[n.type] ?? TYPE_META.welcome;
  return (
    <li className={`nitem nitem--${meta.tone} ${n.read ? '' : 'is-unread'} ${compact ? 'nitem--compact' : ''}`}>
      <button className="nitem__body" onClick={() => onOpen(n)}>
        <span className="nitem__icon" aria-hidden="true">
          <meta.icon size={compact ? 16 : 18} />
        </span>
        <span className="nitem__text">
          <span className="nitem__top">
            <strong>{n.title}</strong>
            {!n.read && <span className="nitem__dot" aria-label="Unread" />}
          </span>
          {n.message && <span className="nitem__msg">{n.message}</span>}
          <small>
            {meta.label} · {timeAgo(n.createdAt)}
          </small>
        </span>
      </button>
      {actions && <span className="nitem__actions">{actions}</span>}
    </li>
  );
}
