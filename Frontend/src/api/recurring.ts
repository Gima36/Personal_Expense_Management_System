import { api } from './client';
import type { Transaction } from './transactions';
import type { BudgetAlert } from './budgets';

export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type RecurringStatus = 'overdue' | 'due_today' | 'due_soon' | 'upcoming' | 'paused' | 'ended';

export interface RecurringPayment {
  id: string;
  name: string;
  amount: number;
  category: string;
  frequency: Frequency;
  nextDueDate: string;
  daysUntil: number;
  endDate: string | null;
  paymentMethod: string;
  note: string;
  autoAdd: boolean;
  remindDays: number;
  active: boolean;
  status: RecurringStatus;
  monthlyCost: number;
  lastPaidAt: string | null;
  lastPaidAmount: number | null;
}

export interface RecurringList {
  items: RecurringPayment[];
  upcoming: { id: string; name: string; amount: number; category: string; date: string; autoAdd: boolean }[];
  /** How many expenses were just recorded automatically while loading. */
  autoAdded: number;
  totals: { monthly: number; yearly: number; next30Days: number; active: number; overdue: number; dueSoon: number };
}

export interface RecurringInput {
  name: string;
  amount: number;
  category: string;
  frequency: Frequency;
  nextDueDate: string;
  endDate: string | null;
  paymentMethod: string;
  note: string;
  autoAdd: boolean;
  remindDays: number;
}

export const FREQUENCY_LABEL: Record<Frequency, { every: string; per: string }> = {
  weekly: { every: 'Every week', per: '/ week' },
  monthly: { every: 'Every month', per: '/ month' },
  quarterly: { every: 'Every 3 months', per: '/ quarter' },
  yearly: { every: 'Every year', per: '/ year' },
};

type Saved = { payment: RecurringPayment; autoAdded?: number; message: string };

export const listRecurring = () => api<RecurringList>('/recurring');
export const createRecurring = (body: RecurringInput) => api<Saved>('/recurring', { method: 'POST', body });
export const updateRecurring = (id: string, body: Partial<RecurringInput> & { active?: boolean }) =>
  api<Saved>(`/recurring/${id}`, { method: 'PATCH', body });
export const deleteRecurring = (id: string) => api<{ message: string }>(`/recurring/${id}`, { method: 'DELETE' });
export const payRecurring = (id: string, body: { amount: number; date: string }) =>
  api<Saved & { transaction: Transaction; budgetAlert: BudgetAlert | null }>(`/recurring/${id}/pay`, { method: 'POST', body });
export const skipRecurring = (id: string) => api<Saved>(`/recurring/${id}/skip`, { method: 'POST' });
