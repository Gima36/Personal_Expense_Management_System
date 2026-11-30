import mongoose from 'mongoose';
import Budget from '../models/Budget.js';
import Transaction from '../models/Transaction.js';
import { notify, money } from './notify.js';
import { EXPENSE_LABELS } from '../config/categories.js';

const round2 = (n) => Math.round(n * 100) / 100;

/** UTC month range for 'YYYY-MM' (or the month containing `date`). */
export function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)) };
}

export const monthOf = (date) => date.toISOString().slice(0, 7);

/** 'ok' below the alert level, 'warning' from the alert level up to 100%, 'over' past the limit. */
export function statusFor(spent, amount, alertAt) {
  const pct = amount > 0 ? (spent / amount) * 100 : 0;
  if (spent > amount) return 'over';
  if (pct >= alertAt) return 'warning';
  return 'ok';
}

/** Expense totals per category for one user in [start, end). */
export async function spentByCategory(userId, start, end) {
  const rows = await Transaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(userId)), type: 'expense', date: { $gte: start, $lt: end } } },
    { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((r) => [r._id, { total: round2(r.total), count: r.count }]));
}

/**
 * After an expense is saved: if its category has a budget and this month's spending is now at or
 * past the alert level, describe it so the app can warn the user straight away.
 */
export async function budgetAlertFor(user, tx) {
  if (tx.type !== 'expense' || !user.preferences?.budgetAlerts) return null;
  const budget = await Budget.findOne({ user: user._id, category: tx.category });
  if (!budget) return null;
  const { start, end } = monthRange(monthOf(tx.date));
  const spent = (await spentByCategory(user._id, start, end))[tx.category]?.total ?? 0;
  const status = statusFor(spent, budget.amount, budget.alertAt);
  if (status === 'ok') return null;
  const alert = {
    category: tx.category,
    month: monthOf(tx.date),
    status,
    spent,
    amount: budget.amount,
    percent: Math.round((spent / budget.amount) * 100),
  };
  const label = EXPENSE_LABELS[tx.category] ?? tx.category;
  const monthName = new Date(`${alert.month}-01T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  // One "close to limit" and one "over" notification per budget per month.
  await notify(user._id, {
    key: `budget-${status}:${tx.category}:${alert.month}`,
    type: status === 'over' ? 'budget_over' : 'budget_warning',
    title: status === 'over' ? `You're over your ${label} budget` : `${label} budget is ${alert.percent}% used`,
    message: `${money(spent, user.currency)} of ${money(budget.amount, user.currency)} spent in ${monthName}.`,
    link: '/budgets',
  });
  return alert;
}
