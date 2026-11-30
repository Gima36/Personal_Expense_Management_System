import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import RecurringPayment from '../models/RecurringPayment.js';
import Transaction from '../models/Transaction.js';
import { EXPENSE_LABELS } from '../config/categories.js';
import { sendPlainEmail } from './sendCode.js';

const toId = (id) => new mongoose.Types.ObjectId(String(id));
const todayStr = () => new Date().toISOString().slice(0, 10);

/**
 * Creates a notification unless one with the same key already exists for this user.
 * Pass no key for one-off events (e.g. "password changed") that should always be recorded.
 * Never throws — a failed notification must not break the action that triggered it.
 */
export async function notify(userId, { key, type, title, message = '', link = null }) {
  try {
    const k = key ?? `${type}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;
    const r = await Notification.updateOne(
      { user: toId(userId), key: k },
      { $setOnInsert: { user: toId(userId), key: k, type, title, message, link, read: false } },
      { upsert: true },
    );
    return r.upsertedCount > 0;
  } catch (err) {
    if (err?.code !== 11000) console.error('notify failed:', err.message);
    return false;
  }
}

/** Security notices also go out by email when the user allows it and email is configured. */
export async function notifySecurity(user, title, message) {
  await notify(user._id, { type: 'security', title, message, link: '/settings' });
  if (user.preferences?.emailNotifications) {
    await sendPlainEmail(user.email, `MoneyMate: ${title}`, `Hi ${user.firstName},\n\n${message}\n\nIf this wasn't you, reset your password straight away.`).catch(() => {});
  }
}

const fmtDate = (d) => d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
export const money = (n, currency) => {
  try {
    return n.toLocaleString('en-US', { style: 'currency', currency: currency || 'USD' });
  } catch {
    return n.toFixed(2);
  }
};

/**
 * Creates reminders for regular payments that are due soon, due today or overdue.
 * Each due date gets at most one "due" and one "overdue" notification.
 */
export async function syncPaymentReminders(user) {
  if (user.preferences?.paymentReminders === false) return;
  const today = new Date(`${todayStr()}T12:00:00Z`);
  const horizon = new Date(today.getTime() + 14 * 86_400_000);
  const payments = await RecurringPayment.find({ user: user._id, active: true, nextDueDate: { $lte: horizon } });
  for (const p of payments) {
    const due = p.nextDueDate.toISOString().slice(0, 10);
    const days = Math.round((p.nextDueDate - today) / 86_400_000);
    const amount = money(p.amount, user.currency);
    if (days < 0) {
      await notify(user._id, {
        key: `payment-overdue:${p._id}:${due}`,
        type: 'payment_overdue',
        title: `${p.name} is overdue`,
        message: `${amount} was due on ${fmtDate(p.nextDueDate)}. Mark it as paid or skip it.`,
        link: '/regular-payments',
      });
    } else if (days <= p.remindDays && !p.autoAdd) {
      await notify(user._id, {
        key: `payment-due:${p._id}:${due}`,
        type: 'payment_due',
        title: days === 0 ? `${p.name} is due today` : `${p.name} is due ${days === 1 ? 'tomorrow' : `in ${days} days`}`,
        message: `${amount} due on ${fmtDate(p.nextDueDate)}.`,
        link: '/regular-payments',
      });
    }
  }
}

/**
 * Weekly summary (when switched on in Settings): once per week, a recap of the previous
 * Monday–Sunday. Created the first time the app is opened in the new week.
 */
export async function syncWeeklySummary(user) {
  if (!user.preferences?.weeklySummary) return;
  const today = new Date(`${todayStr()}T00:00:00Z`);
  const thisMonday = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * 86_400_000);
  const lastMonday = new Date(thisMonday.getTime() - 7 * 86_400_000);
  const key = `weekly:${lastMonday.toISOString().slice(0, 10)}`;
  if (await Notification.exists({ user: user._id, key })) return;

  const rows = await Transaction.aggregate([
    { $match: { user: toId(user._id), date: { $gte: lastMonday, $lt: thisMonday } } },
    { $group: { _id: { type: '$type', category: '$category' }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  if (!rows.length) return; // nothing to recap
  let income = 0;
  let expense = 0;
  let top = null;
  for (const r of rows) {
    if (r._id.type === 'income') income += r.total;
    else {
      expense += r.total;
      if (!top || r.total > top.total) top = { category: r._id.category, total: r.total };
    }
  }
  const sunday = new Date(thisMonday.getTime() - 86_400_000);
  const span = `${lastMonday.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })} – ${sunday.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })}`;
  const net = income - expense;
  await notify(user._id, {
    key,
    type: 'weekly_summary',
    title: `Your week: ${money(expense, user.currency)} spent, ${money(income, user.currency)} earned`,
    message: `${span}. Net ${net >= 0 ? '+' : '−'}${money(Math.abs(net), user.currency)}.${top ? ` Most went on ${EXPENSE_LABELS[top.category] ?? top.category} (${money(top.total, user.currency)}).` : ''}`,
    link: '/reports',
  });
}
