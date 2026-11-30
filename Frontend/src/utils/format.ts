import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD. */
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISODate(new Date());
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** Parses YYYY-MM-DD as a local date (no time-zone shift). */
export const parseISODate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export function formatDate(s: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return parseISODate(s).toLocaleDateString('en-US', opts);
}

/** "Today", "Yesterday" or a readable date — used to group transaction lists. */
export function dayLabel(s: string) {
  const t = today();
  const y = toISODate(new Date(Date.now() - 86_400_000));
  if (s === t) return 'Today';
  if (s === y) return 'Yesterday';
  const sameYear = s.slice(0, 4) === t.slice(0, 4);
  return formatDate(s, { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

export const monthLabel = (key: string, style: 'short' | 'long' = 'short') => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: style, ...(style === 'long' ? { year: 'numeric' } : {}) });
};

export function formatMoney(n: number, currency = 'USD', compact = false) {
  try {
    return n.toLocaleString('en-US', {
      style: 'currency',
      currency,
      ...(compact ? { notation: 'compact', maximumFractionDigits: 1 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    });
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

/** Money formatter in the logged-in user's currency. */
export function useMoney() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  return useCallback((n: number, compact = false) => formatMoney(n, currency, compact), [currency]);
}

/** Percentage change, or null when there is nothing to compare against. */
export const pctChange = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null);

export type PeriodKey = 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'all' | 'custom';

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: 'this_month', label: 'This month' },
  { key: 'last_month', label: 'Last month' },
  { key: 'last_3_months', label: 'Last 3 months' },
  { key: 'this_year', label: 'This year' },
  { key: 'all', label: 'All time' },
  { key: 'custom', label: 'Custom range' },
];

export function periodRange(key: PeriodKey): { from?: string; to?: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (key) {
    case 'this_month':
      return { from: toISODate(new Date(y, m, 1)), to: toISODate(new Date(y, m + 1, 0)) };
    case 'last_month':
      return { from: toISODate(new Date(y, m - 1, 1)), to: toISODate(new Date(y, m, 0)) };
    case 'last_3_months':
      return { from: toISODate(new Date(y, m - 2, 1)), to: toISODate(new Date(y, m + 1, 0)) };
    case 'this_year':
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    default:
      return {};
  }
}
