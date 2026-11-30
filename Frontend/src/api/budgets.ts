import { api } from './client';

export type BudgetStatus = 'ok' | 'warning' | 'over';

export interface BudgetItem {
  id: string;
  category: string;
  amount: number;
  alertAt: number;
  spent: number;
  count: number;
  remaining: number;
  percent: number;
  status: BudgetStatus;
}

export interface BudgetList {
  month: string;
  items: BudgetItem[];
  totals: { budgeted: number; spent: number; remaining: number; unbudgetedSpent: number };
  counts: Record<BudgetStatus, number>;
  unbudgeted: { category: string; spent: number; count: number }[];
  /** Average monthly spend per category over the 3 months before `month`. */
  averages: Record<string, number>;
}

/** Sent back after saving an expense that pushes its budget to the alert level or beyond. */
export interface BudgetAlert {
  category: string;
  month: string;
  status: 'warning' | 'over';
  spent: number;
  amount: number;
  percent: number;
}

export const listBudgets = (month: string) => api<BudgetList>(`/budgets?month=${month}`);
export const createBudget = (body: { category: string; amount: number; alertAt: number }) =>
  api<{ id: string; message: string }>('/budgets', { method: 'POST', body });
export const updateBudget = (id: string, body: { amount: number; alertAt: number }) =>
  api<{ id: string; message: string }>(`/budgets/${id}`, { method: 'PATCH', body });
export const deleteBudget = (id: string) => api<{ message: string }>(`/budgets/${id}`, { method: 'DELETE' });
