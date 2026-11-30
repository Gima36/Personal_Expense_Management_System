import { api } from './client';
import type { Transaction } from './transactions';

export interface CategoryRow {
  category: string;
  total: number;
  count: number;
  /** Percentage of this type's total. */
  share: number;
  /** Total in the previous period of the same length. */
  previous: number;
}

export interface ReportTotals {
  income: number;
  expense: number;
  net: number;
  count: number;
  savingsRate: number | null;
}

export interface Report {
  range: { from: string; to: string; days: number; elapsedDays: number };
  previousRange: { from: string; to: string };
  totals: ReportTotals & { avgDailySpend: number };
  previous: ReportTotals;
  granularity: 'day' | 'week' | 'month';
  series: { key: string; start: string; end: string; income: number; expense: number; net: number }[];
  categories: { expense: CategoryRow[]; income: CategoryRow[] };
  paymentMethods: { method: string; total: number; count: number }[];
  weekdays: { day: string; total: number; average: number }[];
  topExpenses: Transaction[];
  recurring: { total: number; count: number; share: number };
  firstTransactionDate: string | null;
}

export const getReport = (from: string, to: string) => api<Report>(`/reports?from=${from}&to=${to}`);
