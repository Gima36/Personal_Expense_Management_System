import { api, ApiError, tokenStore } from './client';
import type { TxType } from '../data/categories';
import type { BudgetAlert } from './budgets';

export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  title: string;
  category: string;
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  note: string;
  /** Set when the expense was recorded from a regular payment. */
  recurringId?: string | null;
  createdAt: string;
}

export interface TransactionInput {
  type: TxType;
  amount: number;
  title: string;
  category: string;
  date: string;
  paymentMethod: string;
  note: string;
}

export interface TxFilters {
  type?: TxType | '';
  category?: string;
  from?: string;
  to?: string;
  search?: string;
  sort?: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';
  page?: number;
  limit?: number;
}

export interface TxListResponse {
  items: Transaction[];
  page: number;
  pages: number;
  total: number;
  totals: { income: number; expense: number; net: number };
}

export interface Summary {
  month: string;
  balance: number;
  counts: { all: number };
  allTime: { income: number; expense: number };
  thisMonth: { income: number; expense: number; net: number };
  lastMonth: { income: number; expense: number; net: number };
  series: { month: string; income: number; expense: number }[];
  byCategory: Record<TxType, { category: string; total: number; count: number }[]>;
  recent: Transaction[];
}

const qs = (f: TxFilters) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const listTransactions = (f: TxFilters) => api<TxListResponse>(`/transactions${qs(f)}`);
export const getSummary = (month: string) => api<Summary>(`/transactions/summary?month=${month}`);
type SaveResponse = { transaction: Transaction; message: string; budgetAlert?: BudgetAlert | null };

export const createTransaction = (body: TransactionInput) =>
  api<SaveResponse>('/transactions', { method: 'POST', body });
export const updateTransaction = (id: string, body: Partial<TransactionInput>) =>
  api<SaveResponse>(`/transactions/${id}`, { method: 'PATCH', body });
export const deleteTransaction = (id: string) =>
  api<{ message: string }>(`/transactions/${id}`, { method: 'DELETE' });

/** Downloads the filtered list as a CSV file. */
export async function exportTransactions(f: TxFilters) {
  const { page: _p, limit: _l, ...rest } = f;
  void _p;
  void _l;
  const res = await fetch(`/api/transactions/export${qs(rest)}`, {
    headers: { Authorization: `Bearer ${tokenStore.get() ?? ''}` },
  });
  if (!res.ok) throw new ApiError('Could not export your transactions.', res.status);
  const blob = await res.blob();
  const name = res.headers.get('Content-Disposition')?.match(/filename="(.+)"/)?.[1] ?? 'moneymate-transactions.csv';
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
