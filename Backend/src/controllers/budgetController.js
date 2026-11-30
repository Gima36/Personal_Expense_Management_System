import mongoose from 'mongoose';
import Budget from '../models/Budget.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { monthRange, spentByCategory, statusFor } from '../utils/budgetStatus.js';
import { processDuePayments } from '../utils/recurrence.js';

const MONTH_RE = /^\d{4}-\d{2}$/;
const round2 = (n) => Math.round(n * 100) / 100;

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

// GET /api/budgets?month=YYYY-MM
// Every budget with what was spent against it that month, plus totals and spending that has no budget.
export const listBudgets = asyncHandler(async (req, res) => {
  await processDuePayments(req.user._id);
  const month = MONTH_RE.test(String(req.query.month ?? '')) ? req.query.month : currentMonth();
  const { start, end } = monthRange(month);
  const [y, m] = month.split('-').map(Number);
  const histStart = new Date(Date.UTC(y, m - 4, 1)); // the 3 months before this one

  const [budgets, spent, history] = await Promise.all([
    Budget.find({ user: req.user._id }).sort({ createdAt: 1 }),
    spentByCategory(req.user._id, start, end),
    spentByCategory(req.user._id, histStart, start),
  ]);

  const items = budgets.map((b) => {
    const s = spent[b.category]?.total ?? 0;
    return {
      id: b._id,
      category: b.category,
      amount: b.amount,
      alertAt: b.alertAt,
      spent: s,
      count: spent[b.category]?.count ?? 0,
      remaining: round2(b.amount - s),
      percent: b.amount > 0 ? Math.round((s / b.amount) * 1000) / 10 : 0,
      status: statusFor(s, b.amount, b.alertAt),
    };
  });

  const budgeted = new Set(budgets.map((b) => b.category));
  const unbudgeted = Object.entries(spent)
    .filter(([cat]) => !budgeted.has(cat))
    .map(([category, v]) => ({ category, spent: v.total, count: v.count }))
    .sort((a, b) => b.spent - a.spent);

  // Average monthly spend over the previous 3 months — helps people pick a realistic limit.
  const averages = Object.fromEntries(Object.entries(history).map(([cat, v]) => [cat, round2(v.total / 3)]));

  const totalBudgeted = round2(items.reduce((s, i) => s + i.amount, 0));
  const totalSpent = round2(items.reduce((s, i) => s + i.spent, 0));

  res.json({
    month,
    items,
    totals: {
      budgeted: totalBudgeted,
      spent: totalSpent,
      remaining: round2(totalBudgeted - totalSpent),
      unbudgetedSpent: round2(unbudgeted.reduce((s, u) => s + u.spent, 0)),
    },
    counts: {
      ok: items.filter((i) => i.status === 'ok').length,
      warning: items.filter((i) => i.status === 'warning').length,
      over: items.filter((i) => i.status === 'over').length,
    },
    unbudgeted,
    averages,
  });
});

function pick(body) {
  const data = {};
  if (body.category !== undefined) data.category = body.category;
  if (body.amount !== undefined) data.amount = body.amount;
  if (body.alertAt !== undefined) data.alertAt = Math.round(Number(body.alertAt));
  return data;
}

// POST /api/budgets
export const createBudget = asyncHandler(async (req, res) => {
  const data = pick(req.body);
  if (data.category && (await Budget.exists({ user: req.user._id, category: data.category }))) {
    throw new AppError('You already have a budget for this category. Edit it instead.', 409, { category: 'Already has a budget' });
  }
  const budget = await Budget.create({ ...data, user: req.user._id });
  res.status(201).json({ id: budget._id, message: 'Budget created.' });
});

async function findOwned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Budget not found.', 404);
  const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
  if (!budget) throw new AppError('Budget not found.', 404);
  return budget;
}

// PATCH /api/budgets/:id   (category can't change — delete and re-create instead)
export const updateBudget = asyncHandler(async (req, res) => {
  const budget = await findOwned(req);
  const { category: _ignored, ...data } = pick(req.body);
  void _ignored;
  budget.set(data);
  await budget.save();
  res.json({ id: budget._id, message: 'Budget updated.' });
});

// DELETE /api/budgets/:id
export const deleteBudget = asyncHandler(async (req, res) => {
  const budget = await findOwned(req);
  await budget.deleteOne();
  res.json({ message: 'Budget deleted.' });
});
