import { api } from './client';

export type NotificationType =
  | 'welcome'
  | 'budget_warning'
  | 'budget_over'
  | 'payment_due'
  | 'payment_overdue'
  | 'payment_auto'
  | 'goal_reached'
  | 'security'
  | 'weekly_summary'
  | 'announcement';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationList {
  items: AppNotification[];
  total: number;
  unread: number;
  page: number;
  pages: number;
}

export const listNotifications = (filter: 'all' | 'unread', page = 1) =>
  api<NotificationList>(`/notifications?filter=${filter}&page=${page}&limit=30`);
export const getUnread = () => api<{ unread: number; latest: AppNotification[] }>('/notifications/unread-count');
export const markNotification = (id: string, read: boolean) =>
  api<{ notification: AppNotification }>(`/notifications/${id}`, { method: 'PATCH', body: { read } });
export const markAllRead = () => api<{ updated: number; message: string }>('/notifications/read-all', { method: 'POST' });
export const deleteNotification = (id: string) => api<{ message: string }>(`/notifications/${id}`, { method: 'DELETE' });
export const clearRead = () => api<{ deleted: number; message: string }>('/notifications', { method: 'DELETE' });

/** Tells the bell in the top bar to refresh its count (fired after changes on the Notifications page). */
export const NOTIFICATIONS_CHANGED = 'moneymate:notifications-changed';
export const announceNotificationsChanged = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
