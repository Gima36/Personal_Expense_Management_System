import { api } from './client';

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  suspendedAt: string | null;
  suspendedReason: string;
  currency: string;
  createdAt: string;
  lastLoginAt: string | null;
  transactionCount?: number;
}

export interface AdminLogEntry {
  id: string;
  adminName: string;
  action: 'role_changed' | 'suspended' | 'reactivated' | 'logged_out' | 'reset_sent' | 'details_updated' | 'deleted' | 'announcement';
  targetId: string | null;
  targetLabel: string;
  details: string;
  createdAt: string;
}

export interface AdminStats {
  users: { total: number; admins: number; suspended: number; newThisMonth: number; activeLast30Days: number };
  signups: { month: string; count: number }[];
  activity: {
    transactions: number;
    budgets: number;
    savingsGoals: number;
    activeRegularPayments: number;
  };
  recentUsers: AdminUser[];
  recentActivity: AdminLogEntry[];
}

export interface AdminUserDetail {
  user: AdminUser;
  usage: {
    transactions: number;
    income: number;
    expenses: number;
    budgets: number;
    savingsGoals: number;
    activeRegularPayments: number;
    lastActivityAt: string | null;
  };
  adminHistory: AdminLogEntry[];
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  createdByName: string;
  recipients: number;
  createdAt: string;
}

export interface UserQuery {
  search?: string;
  role?: '' | 'user' | 'admin';
  status?: '' | 'active' | 'suspended';
  sort?: 'newest' | 'oldest' | 'name' | 'last_login';
  page?: number;
}

const qs = (q: Record<string, unknown>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') p.set(k, String(v));
  return p.toString();
};

type Msg = { message: string };

export const getAdminStats = () => api<AdminStats>('/admin/stats');
export const listAdminUsers = (q: UserQuery) =>
  api<{ items: AdminUser[]; total: number; page: number; pages: number }>(`/admin/users?${qs({ ...q, limit: 20 })}`);
export const getAdminUser = (id: string) => api<AdminUserDetail>(`/admin/users/${id}`);
export const updateAdminUser = (id: string, body: Partial<Pick<AdminUser, 'firstName' | 'lastName' | 'email' | 'phone'>>) =>
  api<Msg & { user: AdminUser }>(`/admin/users/${id}`, { method: 'PATCH', body });
export const setUserRole = (id: string, role: AdminUser['role']) =>
  api<Msg & { user: AdminUser }>(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } });
export const setUserStatus = (id: string, status: AdminUser['status'], reason = '') =>
  api<Msg & { user: AdminUser }>(`/admin/users/${id}/status`, { method: 'PATCH', body: { status, reason } });
export const forceLogoutUser = (id: string) => api<Msg>(`/admin/users/${id}/logout`, { method: 'POST' });
export const sendUserReset = (id: string, channel: 'email' | 'sms') =>
  api<Msg>(`/admin/users/${id}/send-reset`, { method: 'POST', body: { channel } });
export const deleteAdminUser = (id: string, confirmEmail: string) =>
  api<Msg>(`/admin/users/${id}`, { method: 'DELETE', body: { confirmEmail } });
export const listAnnouncements = () => api<{ items: Announcement[] }>('/admin/announcements');
export const createAnnouncement = (body: { title: string; message: string }) =>
  api<Msg & { announcement: Announcement }>('/admin/announcements', { method: 'POST', body });
export const listAdminLogs = (page = 1) =>
  api<{ items: AdminLogEntry[]; total: number; page: number; pages: number }>(`/admin/logs?page=${page}`);
