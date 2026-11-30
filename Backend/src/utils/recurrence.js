import mongoose from 'mongoose';
import RecurringPayment from '../models/RecurringPayment.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { notify, money } from './notify.js';

const MONTHS = { monthly: 1, quarterly: 3, yearly: 12 };
const PER_MONTH = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };

export const todayStr = () => new Date().toISOString().slice(0, 10);
export const dayStr = (d) => d.toISOString().slice(0, 10);
export const noonUTC = (s) => new Date(`${s}T12:00:00Z`);

/** Next due date after `date`. Month-based schedules keep the anchor day, clamped to short months. */
export function advance(date, frequency, anchorDay) {
  if (frequency === 'weekly') return new Date(date.getTime() + 7 * 86_400_000);
  const step = MONTHS[frequency];
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + step;
  const daysInTarget = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(anchorDay, daysInTarget), 12));
}

/** What this payment costs per month on average. */
export const monthlyEquivalent = (amount, frequency) => Math.round(amount * PER_MONTH[frequency] * 100) / 100;

/**
 * Moves a payment's due date forward by one period — but only if it is still `expectedDue`.
 * The condition makes this safe when two requests race: only one of them wins and records the payment.
 * Returns the updated document, or null if someone else already moved it.
 */
export async function claimAndAdvance(payment, expectedDue, extra = {}) {
  let next = advance(expectedDue, payment.frequency, payment.anchorDay);
  const ended = payment.endDate && next > payment.endDate;
  return RecurringPayment.findOneAndUpdate(
    { _id: payment._id, nextDueDate: expectedDue },
    { $set: { nextDueDate: next, ...(ended ? { active: false, endedAt: new Date() } : {}), ...extra } },
    { new: true },
  );
}

/** Records the expense for one occurrence of a payment. */
export function recordExpense(payment, date, amount, note) {
  return Transaction.create({
    user: payment.user,
    type: 'expense',
    amount: amount ?? payment.amount,
    title: payment.name,
    category: payment.category,
    date,
    paymentMethod: payment.paymentMethod,
    note: note ?? 'Regular payment',
    recurring: payment._id,
  });
}

/**
 * For payments set to "add automatically": record every occurrence that has come due and move the
 * due date forward. Cheap when nothing is due (one indexed query). Capped so a long gap can't
 * flood the account in one go.
 */
export async function processDuePayments(userId) {
  const today = noonUTC(todayStr());
  const due = await RecurringPayment.find({
    user: new mongoose.Types.ObjectId(String(userId)),
    active: true,
    autoAdd: true,
    nextDueDate: { $lte: today },
  });
  let created = 0;
  let owner = null;
  for (let payment of due) {
    for (let i = 0; i < 24 && payment && payment.active && payment.nextDueDate <= today; i++) {
      const dueDate = payment.nextDueDate;
      const updated = await claimAndAdvance(payment, dueDate, { lastPaidAt: dueDate, lastPaidAmount: payment.amount });
      if (!updated) break; // another request handled it
      await recordExpense(payment, dueDate, payment.amount, 'Added automatically');
      created++;
      owner ??= await User.findById(payment.user).select('preferences currency');
      if (owner?.preferences?.paymentReminders !== false) {
        await notify(payment.user, {
          key: `payment-auto:${payment._id}:${dueDate.toISOString().slice(0, 10)}`,
          type: 'payment_auto',
          title: `${payment.name} was added to your expenses`,
          message: `${money(payment.amount, owner?.currency)} recorded automatically for ${dueDate.toLocaleDateString('en-US', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })}.`,
          link: '/expenses',
        });
      }
      payment = updated;
    }
  }
  return created;
}
