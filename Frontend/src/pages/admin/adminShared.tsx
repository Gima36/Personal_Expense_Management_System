import {
  ShieldCheck,
  Ban,
  CircleCheck,
  LogOut,
  KeyRound,
  UserPen,
  Trash2,
  Megaphone,
  type LucideIcon,
} from 'lucide-react';
import type { AdminLogEntry, AdminUser } from '../../api/admin';

export const ACTION_META: Record<AdminLogEntry['action'], { icon: LucideIcon; tone: 'blue' | 'red' | 'amber' | 'green' | 'grad'; verb: string }> = {
  role_changed: { icon: ShieldCheck, tone: 'blue', verb: 'Changed role' },
  suspended: { icon: Ban, tone: 'red', verb: 'Suspended' },
  reactivated: { icon: CircleCheck, tone: 'green', verb: 'Reactivated' },
  logged_out: { icon: LogOut, tone: 'amber', verb: 'Logged out' },
  reset_sent: { icon: KeyRound, tone: 'amber', verb: 'Sent reset code to' },
  details_updated: { icon: UserPen, tone: 'blue', verb: 'Edited' },
  deleted: { icon: Trash2, tone: 'red', verb: 'Deleted' },
  announcement: { icon: Megaphone, tone: 'grad', verb: 'Sent an announcement' },
};

export function RoleBadge({ role }: { role: AdminUser['role'] }) {
  return role === 'admin' ? (
    <span className="abadge abadge--admin"><ShieldCheck size={12} /> Admin</span>
  ) : (
    <span className="abadge abadge--user">User</span>
  );
}

export function StatusBadge({ status }: { status: AdminUser['status'] }) {
  return status === 'suspended' ? (
    <span className="abadge abadge--suspended"><Ban size={12} /> Suspended</span>
  ) : (
    <span className="abadge abadge--active"><CircleCheck size={12} /> Active</span>
  );
}

export function LogLine({ l }: { l: AdminLogEntry }) {
  const meta = ACTION_META[l.action];
  return (
    <li className={`alog alog--${meta.tone}`}>
      <span className="alog__icon" aria-hidden="true">
        <meta.icon size={16} />
      </span>
      <div className="alog__text">
        <span>
          <strong>{l.adminName}</strong> {meta.verb.toLowerCase()}
          {l.targetLabel && <> <b>{l.targetLabel}</b></>}
        </span>
        {l.details && <small className="alog__details">{l.details}</small>}
        <small>{new Date(l.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</small>
      </div>
    </li>
  );
}

export const fullName = (u: Pick<AdminUser, 'firstName' | 'lastName'>) => `${u.firstName} ${u.lastName}`;

export const shortDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never';

