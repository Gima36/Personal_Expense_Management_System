import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { budgetAlertFor } from '../utils/budgetStatus.js';
import { processDuePayments } from '../utils/recurrence.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

/** 'YYYY-MM-DD' -> Date at 12:00 UTC (keeps the calendar day stable in every time zone). */
function parseDay(value, field = 'date') {
  if (!DATE_RE.test(String(value ?? ''))) throw new AppError('Please choose a valid date.', 400, { [field]: 'Invalid date' });
  const d = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new AppError('Please choose a valid date.', 400, { [field]: 'Invalid date' });
  return d;
}

const startOfDay = (s) => new Date(`${s}T00:00:00Z`);
const endOfDay = (s) => new Date(`${s}T23:59:59.999Z`);
const monthStart = (y, m) => new Date(Date.UTC(y, m, 1));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Builds the Mongo filter shared by list, totals and export. */
function buildFilter(userId, q) {
  const filter = { user: new mongoose.Types.ObjectId(String(userId)) };
  if (q.type === 'income' || q.type === 'expense') filter.type = q.type;
  if (q.category) filter.category = String(q.category);
  if (q.from || q.to) {
    filter.date = {};
    if (q.from && DATE_RE.test(q.from)) filter.date.$gte = startOfDay(q.from);
    if (q.to && DATE_RE.test(q.to)) filter.date.$lte = endOfDay(q.to);
  }
  const search = String(q.search ?? '').trim().slice(0, 80);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: rx }, { note: rx }];
  }
  return filter;
}

const SORTS = {
  date_desc: { date: -1, createdAt: -1 },
  date_asc: { date: 1, createdAt: 1 },
  amount_desc: { amount: -1, date: -1 },
  amount_asc: { amount: 1, date: -1 },
};

const round2 = (n) => Math.round(n * 100) / 100;

async function totalsFor(filter) {
  const rows = await Transaction.aggregate([
    { $match: filter },
    { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const out = { income: 0, expense: 0, count: 0 };
  for (const r of rows) {
    out[r._id] = round2(r.total);
    out.count += r.count;
  }
  out.net = round2(out.income - out.expense);
  return out;
}

// GET /api/transactions?type&category&from&to&search&sort&page&limit
export const listTransactions = asyncHandler(async (req, res) => {
  await processDuePayments(req.user._id);
  const filter = buildFilter(req.user._id, req.query);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const sort = SORTS[req.query.sort] ?? SORTS.date_desc;

  const [items, totals] = await Promise.all([
    Transaction.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
    totalsFor(filter),
  ]);

  res.json({
    items: items.map((t) => t.toPublic()),
    page,
    pages: Math.max(1, Math.ceil(totals.count / limit)),
    total: totals.count,
    totals: { income: totals.income, expense: totals.expense, net: totals.net },
  });
});

function pickBody(body) {
  const data = {};
  for (const k of ['type', 'amount', 'title', 'category', 'paymentMethod', 'note']) {
    if (body[k] !== undefined) data[k] = body[k];
  }
  if (body.date !== undefined) data.date = parseDay(body.date);
  return data;
}

// POST /api/transactions
export const createTransaction = asyncHandler(async (req, res) => {
  const tx = await Transaction.create({ ...pickBody(req.body), user: req.user._id });
  res.status(201).json({
    transaction: tx.toPublic(),
    message: `${tx.type === 'income' ? 'Income' : 'Expense'} added.`,
    budgetAlert: await budgetAlertFor(req.user, tx),
  });
});

async function findOwned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Transaction not found.', 404);
  const tx = await Transaction.findOne({ _id: req.params.id, user: req.user._id });
  if (!tx) throw new AppError('Transaction not found.', 404);
  return tx;
}

// PATCH /api/transactions/:id
export const updateTransaction = asyncHandler(async (req, res) => {
  const tx = await findOwned(req);
  const data = pickBody(req.body);
  // Switching type means the old category may not exist for the new type.
  if (data.type && data.type !== tx.type && !data.category) {
    throw new AppError('Please choose a category for the new type.', 400, { category: 'Required' });
  }
  tx.set(data);
  await tx.save();
  res.json({ transaction: tx.toPublic(), message: 'Transaction updated.', budgetAlert: await budgetAlertFor(req.user, tx) });
});

// DELETE /api/transactions/:id
export const deleteTransaction = asyncHandler(async (req, res) => {
  const tx = await findOwned(req);
  await tx.deleteOne();
  res.json({ message: 'Transaction deleted.' });
});

// GET /api/transactions/summary?month=YYYY-MM
// Everything the dashboard and the Income / Expenses headers need in one call.
export const getSummary = asyncHandler(async (req, res) => {
  await processDuePayments(req.user._id);
  const now = new Date();
  let y = now.getUTCFullYear();
  let m = now.getUTCMonth();
  if (MONTH_RE.test(String(req.query.month ?? ''))) {
    [y, m] = req.query.month.split('-').map(Number);
    m -= 1;
  }
  const userId = new mongoose.Types.ObjectId(String(req.user._id));
  const thisStart = monthStart(y, m);
  const nextStart = monthStart(y, m + 1);
  const prevStart = monthStart(y, m - 1);
  const seriesStart = monthStart(y, m - 5);

  const [allTime, thisMonth, prevMonth, series, categories, recent] = await Promise.all([
    totalsFor({ user: userId }),
    totalsFor({ user: userId, date: { $gte: thisStart, $lt: nextStart } }),
    totalsFor({ user: userId, date: { $gte: prevStart, $lt: thisStart } }),
    Transaction.aggregate([
      { $match: { user: userId, date: { $gte: seriesStart, $lt: nextStart } } },
      {
        $group: {
          _id: { y: { $year: '$date' }, m: { $month: '$date' }, type: '$type' },
          total: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.aggregate([
      { $match: { user: userId, date: { $gte: thisStart, $lt: nextStart } } },
      { $group: { _id: { type: '$type', category: '$category' }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]),
    Transaction.find({ user: userId }).sort(SORTS.date_desc).limit(6),
  ]);

  // Six months, oldest first, zero-filled.
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = monthStart(y, m - i);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    months.push({ month: key, income: 0, expense: 0 });
  }
  for (const r of series) {
    const key = `${r._id.y}-${String(r._id.m).padStart(2, '0')}`;
    const row = months.find((x) => x.month === key);
    if (row) row[r._id.type] = round2(r.total);
  }

  const byCategory = { income: [], expense: [] };
  for (const r of categories) {
    byCategory[r._id.type].push({ category: r._id.category, total: round2(r.total), count: r.count });
  }

  res.json({
    month: `${y}-${String(m + 1).padStart(2, '0')}`,
    balance: allTime.net,
    counts: { all: allTime.count },
    allTime: { income: allTime.income, expense: allTime.expense },
    thisMonth: { income: thisMonth.income, expense: thisMonth.expense, net: thisMonth.net },
    lastMonth: { income: prevMonth.income, expense: prevMonth.expense, net: prevMonth.net },
    series: months,
    byCategory,
    recent: recent.map((t) => t.toPublic()),
  });
});

// GET /api/transactions/export  (same filters as the list) -> CSV download
export const exportCsv = asyncHandler(async (req, res) => {
  const filter = buildFilter(req.user._id, req.query);
  const items = await Transaction.find(filter).sort(SORTS[req.query.sort] ?? SORTS.date_desc).limit(50_000);

  const cell = (v) => {
    let s = String(v ?? '');
    // Stop spreadsheet apps from treating text as a formula.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Date', 'Type', 'Description', 'Category', 'Amount', 'Payment method', 'Note'];
  const lines = items.map((t) =>
    [t.date.toISOString().slice(0, 10), t.type, t.title, t.category, t.amount.toFixed(2), t.paymentMethod, t.note]
      .map(cell)
      .join(','),
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="moneymate-transactions-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('﻿' + [header.join(','), ...lines].join('\r\n'));
});
