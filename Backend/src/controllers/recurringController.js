import mongoose from 'mongoose';
import RecurringPayment from '../models/RecurringPayment.js';
import Transaction from '../models/Transaction.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { budgetAlertFor } from '../utils/budgetStatus.js';
import {
  advance,
  claimAndAdvance,
  dayStr,
  monthlyEquivalent,
  noonUTC,
  processDuePayments,
  recordExpense,
  todayStr,
} from '../utils/recurrence.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const round2 = (n) => Math.round(n * 100) / 100;
const MAX_PAST_DAYS = 60;

function parseDay(value, field, { optional = false } = {}) {
  if (optional && (value === null || value === '' || value === undefined)) return null;
  if (!DATE_RE.test(String(value ?? ''))) throw new AppError('Please choose a valid date.', 400, { [field]: 'Invalid date' });
  const d = noonUTC(value);
  if (Number.isNaN(d.getTime())) throw new AppError('Please choose a valid date.', 400, { [field]: 'Invalid date' });
  return d;
}

const daysBetween = (fromStr, toStr) => Math.round((noonUTC(toStr) - noonUTC(fromStr)) / 86_400_000);

function present(p) {
  const today = todayStr();
  const due = dayStr(p.nextDueDate);
  const daysUntil = daysBetween(today, due);
  let status;
  if (p.endedAt) status = 'ended';
  else if (!p.active) status = 'paused';
  else if (daysUntil < 0) status = 'overdue';
  else if (daysUntil === 0) status = 'due_today';
  else if (daysUntil <= p.remindDays) status = 'due_soon';
  else status = 'upcoming';
  return {
    id: p._id,
    name: p.name,
    amount: p.amount,
    category: p.category,
    frequency: p.frequency,
    nextDueDate: due,
    daysUntil,
    endDate: p.endDate ? dayStr(p.endDate) : null,
    paymentMethod: p.paymentMethod,
    note: p.note,
    autoAdd: p.autoAdd,
    remindDays: p.remindDays,
    active: p.active,
    status,
    monthlyCost: monthlyEquivalent(p.amount, p.frequency),
    lastPaidAt: p.lastPaidAt ? dayStr(p.lastPaidAt) : null,
    lastPaidAmount: p.lastPaidAmount,
  };
}

async function findOwned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Regular payment not found.', 404);
  const p = await RecurringPayment.findOne({ _id: req.params.id, user: req.user._id });
  if (!p) throw new AppError('Regular payment not found.', 404);
  return p;
}

function checkDue(date, field = 'nextDueDate') {
  if (daysBetween(dayStr(date), todayStr()) > MAX_PAST_DAYS) {
    throw new AppError(`The due date can't be more than ${MAX_PAST_DAYS} days ago.`, 400, { [field]: 'Too far in the past' });
  }
}

// GET /api/recurring
export const listRecurring = asyncHandler(async (req, res) => {
  const autoAdded = await processDuePayments(req.user._id);
  const docs = await RecurringPayment.find({ user: req.user._id }).sort({ nextDueDate: 1 });
  const items = docs.map(present);
  const rank = { overdue: 0, due_today: 1, due_soon: 2, upcoming: 3, paused: 4, ended: 5 };
  items.sort((a, b) => rank[a.status] - rank[b.status] || a.daysUntil - b.daysUntil);

  // Every occurrence in the next 30 days (weekly bills appear several times).
  const today = noonUTC(todayStr());
  const horizon = new Date(today.getTime() + 30 * 86_400_000);
  const upcoming = [];
  for (const p of docs) {
    if (!p.active) continue;
    let d = p.nextDueDate;
    for (let i = 0; i < 6 && d <= horizon && (!p.endDate || d <= p.endDate); i++) {
      upcoming.push({ id: p._id, name: p.name, amount: p.amount, category: p.category, date: dayStr(d), autoAdd: p.autoAdd });
      d = advance(d, p.frequency, p.anchorDay);
    }
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));

  const active = items.filter((i) => i.active);
  const monthly = round2(active.reduce((s, i) => s + i.monthlyCost, 0));
  res.json({
    items,
    upcoming,
    autoAdded,
    totals: {
      monthly,
      yearly: round2(monthly * 12),
      next30Days: round2(upcoming.reduce((s, u) => s + u.amount, 0)),
      active: active.length,
      overdue: items.filter((i) => i.status === 'overdue').length,
      dueSoon: items.filter((i) => i.status === 'due_today' || i.status === 'due_soon').length,
    },
  });
});

function pick(body) {
  const data = {};
  for (const k of ['name', 'amount', 'category', 'frequency', 'paymentMethod', 'note']) if (body[k] !== undefined) data[k] = body[k];
  if (body.autoAdd !== undefined) data.autoAdd = !!body.autoAdd;
  if (body.remindDays !== undefined) data.remindDays = Math.round(Number(body.remindDays));
  if (body.nextDueDate !== undefined) {
    data.nextDueDate = parseDay(body.nextDueDate, 'nextDueDate');
    data.anchorDay = data.nextDueDate.getUTCDate();
  }
  if (body.endDate !== undefined) data.endDate = parseDay(body.endDate, 'endDate', { optional: true });
  return data;
}

function checkEnd(data) {
  if (data.endDate && data.nextDueDate && data.endDate < data.nextDueDate) {
    throw new AppError('The end date must be after the next due date.', 400, { endDate: 'Before the next due date' });
  }
}

// POST /api/recurring
export const createRecurring = asyncHandler(async (req, res) => {
  const data = pick(req.body);
  if (!data.nextDueDate) throw new AppError('Please choose the next due date.', 400, { nextDueDate: 'Required' });
  checkDue(data.nextDueDate);
  checkEnd(data);
  const p = await RecurringPayment.create({ ...data, user: req.user._id });
  const autoAdded = p.autoAdd ? await processDuePayments(req.user._id) : 0;
  const fresh = await RecurringPayment.findById(p._id);
  res.status(201).json({ payment: present(fresh), autoAdded, message: 'Regular payment added.' });
});

// PATCH /api/recurring/:id
export const updateRecurring = asyncHandler(async (req, res) => {
  const p = await findOwned(req);
  const data = pick(req.body);
  if (data.nextDueDate) checkDue(data.nextDueDate);
  p.set(data);
  checkEnd({ endDate: p.endDate, nextDueDate: p.nextDueDate });
  // Resuming or changing dates may bring an ended payment back.
  if (p.endedAt && (!p.endDate || p.nextDueDate <= p.endDate) && (data.endDate !== undefined || data.nextDueDate)) {
    p.endedAt = null;
    p.active = true;
  }
  if (req.body.active !== undefined && !p.endedAt) {
    const resuming = !p.active && !!req.body.active;
    p.active = !!req.body.active;
    // Resuming after a pause: skip the dates missed while paused instead of recording them.
    if (resuming && !data.nextDueDate) {
      const today = noonUTC(todayStr());
      for (let i = 0; i < 600 && p.nextDueDate < today; i++) p.nextDueDate = advance(p.nextDueDate, p.frequency, p.anchorDay);
      if (p.endDate && p.nextDueDate > p.endDate) {
        p.active = false;
        p.endedAt = new Date();
      }
    }
  }
  await p.save();
  const autoAdded = p.active && p.autoAdd ? await processDuePayments(req.user._id) : 0;
  const fresh = await RecurringPayment.findById(p._id);
  res.json({ payment: present(fresh), autoAdded, message: req.body.active === false ? 'Payment paused.' : req.body.active === true ? 'Payment resumed.' : 'Regular payment updated.' });
});

// DELETE /api/recurring/:id   (expenses already recorded are kept)
export const deleteRecurring = asyncHandler(async (req, res) => {
  const p = await findOwned(req);
  await Transaction.updateMany({ recurring: p._id }, { $unset: { recurring: 1 } });
  await p.deleteOne();
  res.json({ message: 'Regular payment deleted. Expenses already recorded were kept.' });
});

// POST /api/recurring/:id/pay   { amount?, date? }  -> records the expense, moves to the next due date
export const payRecurring = asyncHandler(async (req, res) => {
  const p = await findOwned(req);
  if (!p.active) throw new AppError('This payment is paused or has ended. Resume it first.', 400);
  const amount = req.body.amount === undefined || req.body.amount === '' ? p.amount : Math.round(Number(req.body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw new AppError('Enter an amount greater than 0.', 400, { amount: 'Must be greater than 0' });
  const due = p.nextDueDate;
  // Default date: the due date if it has passed, otherwise today (paying early).
  const date = req.body.date ? parseDay(req.body.date, 'date') : due <= noonUTC(todayStr()) ? due : noonUTC(todayStr());

  const updated = await claimAndAdvance(p, due, { lastPaidAt: date, lastPaidAmount: amount });
  if (!updated) throw new AppError('This payment was just updated. Refresh and try again.', 409);
  const tx = await recordExpense(p, date, amount, req.body.note);
  res.json({
    payment: present(updated),
    transaction: tx.toPublic(),
    budgetAlert: await budgetAlertFor(req.user, tx),
    message: `${p.name} marked as paid and added to your expenses.`,
  });
});

// POST /api/recurring/:id/skip  -> moves to the next due date without recording anything
export const skipRecurring = asyncHandler(async (req, res) => {
  const p = await findOwned(req);
  if (!p.active) throw new AppError('This payment is paused or has ended.', 400);
  const updated = await claimAndAdvance(p, p.nextDueDate);
  if (!updated) throw new AppError('This payment was just updated. Refresh and try again.', 409);
  const next = updated.nextDueDate.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
  res.json({ payment: present(updated), message: updated.active ? `Skipped. Next due ${next}.` : 'Skipped. That was the last payment.' });
});
