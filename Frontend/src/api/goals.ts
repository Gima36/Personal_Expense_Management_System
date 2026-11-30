import { api } from './client';

export type GoalStatus = 'active' | 'overdue' | 'completed';

export interface Goal {
  id: string;
  name: string;
  icon: string;
  targetAmount: number;
  savedAmount: number;
  remaining: number;
  percent: number;
  targetDate: string | null; // YYYY-MM-DD
  daysLeft: number | null;
  /** How much to save each month to hit the target date (null without a date, or when done/overdue). */
  monthlyNeeded: number | null;
  status: GoalStatus;
  completedAt: string | null;
  createdAt: string;
}

export interface GoalList {
  items: Goal[];
  totals: { saved: number; target: number; completed: number; active: number };
}

export interface Contribution {
  id: string;
  type: 'deposit' | 'withdrawal';
  amount: number;
  date: string;
  note: string;
  createdAt: string;
}

export interface GoalInput {
  name: string;
  icon: string;
  targetAmount: number;
  targetDate: string | null;
  initialAmount?: number;
}

export const listGoals = () => api<GoalList>('/goals');
export const createGoal = (body: GoalInput) => api<{ goal: Goal; message: string }>('/goals', { method: 'POST', body });
export const updateGoal = (id: string, body: Partial<GoalInput>) =>
  api<{ goal: Goal; message: string }>(`/goals/${id}`, { method: 'PATCH', body });
export const deleteGoal = (id: string) => api<{ message: string }>(`/goals/${id}`, { method: 'DELETE' });

export const listContributions = (id: string) => api<{ goal: Goal; items: Contribution[] }>(`/goals/${id}/contributions`);
export const addContribution = (id: string, body: { type: Contribution['type']; amount: number; date: string; note: string }) =>
  api<{ goal: Goal; justCompleted: boolean; message: string }>(`/goals/${id}/contributions`, { method: 'POST', body });
export const deleteContribution = (id: string, cid: string) =>
  api<{ goal: Goal; message: string }>(`/goals/${id}/contributions/${cid}`, { method: 'DELETE' });
