import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { processDuePayments } from '../utils/recurrence.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000;
const MAX_DAYS = 366 * 3;
const round2 = (n) => Math.round(n * 100) / 100;
const utcDay = (s) => new Date(`${s}T00:00:00Z`);
const dayStr = (d) => d.toISOString().slice(0, 10);
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Daily income/expense totals for [from, to] (inclusive), keyed by YYYY-MM-DD. */
async function dailyTotals(userId, from, to) {
  const rows = await Transaction.aggregate([
    { $match: { user: userId, date: { $gte: from, $lt: new Date(to.getTime() + DAY) } } },
    {
      $group: {
        _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$date' } }, type: '$type' },
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);
  const map = new Map();
  for (const r of rows) {
    const d = map.get(r._id.day) ?? { income: 0, expense: 0, count: 0 };
    d[r._id.type] += r.total;
    d.count += r.count;
    map.set(r._id.day, d);
  }
  return map;
}

function sumTotals(map) {
  let income = 0;
  let expense = 0;
  let count = 0;
  for (const v of map.values()) {
    income += v.income;
    expense += v.expense;
    count += v.count;
  }
  return { income: round2(income), expense: round2(expense), net: round2(income - expense), count };
}

async function byCategory(userId, from, to) {
  const rows = await Transaction.aggregate([
    { $match: { user: userId, date: { $gte: from, $lt: new Date(to.getTime() + DAY) } } },
    { $group: { _id: { type: '$type', category: '$category' }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const out = { income: {}, expense: {} };
  for (const r of rows) out[r._id.type][r._id.category] = { total: round2(r.total), count: r.count };
  return out;
}

/** Day / week / month buckets depending on how long the range is. */
function buildSeries(map, from, to) {
  const days = Math.round((to - from) / DAY) + 1;
  const granularity = days <= 45 ? 'day' : days <= 190 ? 'week' : 'month';
  const buckets = [];
  const index = new Map();
  for (let t = from.getTime(); t <= to.getTime(); t += DAY) {
    const d = new Date(t);
    let key;
    let start;
    if (granularity === 'day') {
      key = dayStr(d);
      start = key;
    } else if (granularity === 'week') {
      // Weeks start on Monday.
      const offset = (d.getUTCDay() + 6) % 7;
      start = dayStr(new Date(Math.max(t - offset * DAY, from.getTime())));
      key = start;
    } else {
      key = dayStr(d).slice(0, 7);
      start = `${key}-01` < dayStr(from) ? dayStr(from) : `${key}-01`;
    }
    if (!index.has(key)) {
      index.set(key, buckets.length);
      buckets.push({ key, start, end: dayStr(d), income: 0, expense: 0 });
    }
    const b = buckets[index.get(key)];
    b.end = dayStr(d);
    const v = map.get(dayStr(d));
    if (v) {
      b.income += v.income;
      b.expense += v.expense;
    }
  }
  return {
    granularity,
    series: buckets.map((b) => ({ ...b, income: round2(b.income), expense: round2(b.expense), net: round2(b.income - b.expense) })),
  };
}

/** Average spending per weekday (total ÷ how many of that weekday fall in the range). */
function weekdayPattern(map, from, to) {
  const totals = Array(7).fill(0);
  const occurrences = Array(7).fill(0);
  for (let t = from.getTime(); t <= to.getTime(); t += DAY) {
    const d = new Date(t);
    const w = d.getUTCDay();
    occurrences[w]++;
    totals[w] += map.get(dayStr(d))?.expense ?? 0;
  }
  // Monday first.
  return [1, 2, 3, 4, 5, 6, 0].map((w) => ({
    day: WEEKDAYS[w],
    total: round2(totals[w]),
    average: occurrences[w] ? round2(totals[w] / occurrences[w]) : 0,
  }));
}

// GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD
export const getReport = asyncHandler(async (req, res) => {
  const { from: fromStr, to: toStr } = req.query;
  if (!DATE_RE.test(String(fromStr ?? '')) || !DATE_RE.test(String(toStr ?? ''))) {
    throw new AppError('Please choose a valid date range.', 400);
  }
  const from = utcDay(fromStr);
  const to = utcDay(toStr);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
    throw new AppError('The end date must be on or after the start date.', 400);
  }
  const days = Math.round((to - from) / DAY) + 1;
  if (days > MAX_DAYS) throw new AppError('Please choose a range of 3 years or less.', 400);

  await processDuePayments(req.user._id);
  const userId = new mongoose.Types.ObjectId(String(req.user._id));
  // Comparison period: whole calendar months compare with the same number of months before
  // (November vs October, not "the previous 30 days"); any other range compares with the same
  // number of days just before it.
  const prevTo = new Date(from.getTime() - DAY);
  let prevFrom = new Date(prevTo.getTime() - (days - 1) * DAY);
  const lastDayOfToMonth = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate();
  if (from.getUTCDate() === 1 && to.getUTCDate() === lastDayOfToMonth) {
    const months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth()) + 1;
    prevFrom = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - months, 1));
  }
  const end = new Date(to.getTime() + DAY);

  const [daily, prevDaily, cats, prevCats, methods, top, recurringRow, first] = await Promise.all([
    dailyTotals(userId, from, to),
    dailyTotals(userId, prevFrom, prevTo),
    byCategory(userId, from, to),
    byCategory(userId, prevFrom, prevTo),
    Transaction.aggregate([
      { $match: { user: userId, type: 'expense', date: { $gte: from, $lt: end } } },
      { $group: { _id: '$paymentMethod', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]),
    Transaction.find({ user: userId, type: 'expense', date: { $gte: from, $lt: end } }).sort({ amount: -1, date: -1 }).limit(5),
    Transaction.aggregate([
      { $match: { user: userId, type: 'expense', date: { $gte: from, $lt: end }, recurring: { $exists: true, $ne: null } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Transaction.findOne({ user: userId }).sort({ date: 1 }).select('date'),
  ]);

  const totals = sumTotals(daily);
  const previous = sumTotals(prevDaily);
  const { granularity, series } = buildSeries(daily, from, to);

  const categoryList = (type) =>
    Object.entries(cats[type])
      .map(([category, v]) => ({
        category,
        total: v.total,
        count: v.count,
        share: totals[type] > 0 ? Math.round((v.total / totals[type]) * 1000) / 10 : 0,
        previous: prevCats[type][category]?.total ?? 0,
      }))
      .sort((a, b) => b.total - a.total);

  // Days that have happened so far — a range ending in the future shouldn't dilute the daily average.
  const today = utcDay(new Date().toISOString().slice(0, 10));
  const elapsed = Math.max(1, Math.min(days, Math.round((Math.min(to.getTime(), today.getTime()) - from.getTime()) / DAY) + 1));

  res.json({
    range: { from: fromStr, to: toStr, days, elapsedDays: elapsed },
    previousRange: { from: dayStr(prevFrom), to: dayStr(prevTo) },
    totals: {
      ...totals,
      savingsRate: totals.income > 0 ? Math.round((totals.net / totals.income) * 1000) / 10 : null,
      avgDailySpend: round2(totals.expense / elapsed),
    },
    previous: {
      ...previous,
      savingsRate: previous.income > 0 ? Math.round((previous.net / previous.income) * 1000) / 10 : null,
    },
    granularity,
    series,
    categories: { expense: categoryList('expense'), income: categoryList('income') },
    paymentMethods: methods.map((m) => ({ method: m._id, total: round2(m.total), count: m.count })),
    weekdays: weekdayPattern(daily, from, to),
    topExpenses: top.map((t) => t.toPublic()),
    recurring: {
      total: round2(recurringRow[0]?.total ?? 0),
      count: recurringRow[0]?.count ?? 0,
      share: totals.expense > 0 ? Math.round(((recurringRow[0]?.total ?? 0) / totals.expense) * 1000) / 10 : 0,
    },
    firstTransactionDate: first ? dayStr(first.date) : null,
  });
});
