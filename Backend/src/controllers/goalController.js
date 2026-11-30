import mongoose from 'mongoose';
import SavingsGoal from '../models/SavingsGoal.js';
import GoalContribution from '../models/GoalContribution.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { notify, money } from '../utils/notify.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const round2 = (n) => Math.round(n * 100) / 100;
const todayUTC = () => new Date().toISOString().slice(0, 10);

function parseDay(value, field, { optional = false } = {}) {
  if (optional && (value === null || value === '' || value === undefined)) return null;
  if (!DATE_RE.test(String(value ?? ''))) throw new AppError('Please choose a valid date.', 400, { [field]: 'Invalid date' });
  const d = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new AppError('Please choose a valid date.', 400, { [field]: 'Invalid date' });
  return d;
}

/** Whole months from today until `date` (at least 1 while the date is in the future). */
function monthsUntil(date) {
  const now = new Date();
  let months = (date.getUTCFullYear() - now.getUTCFullYear()) * 12 + (date.getUTCMonth() - now.getUTCMonth());
  // Not a full month yet if the target day comes before today's day — unless the target is the
  // last day of a shorter month (e.g. 28 Feb when today is the 30th).
  const lastDayOfTargetMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  if (date.getUTCDate() < now.getUTCDate() && date.getUTCDate() !== lastDayOfTargetMonth) months -= 1;
  return Math.max(1, months);
}

function present(goal) {
  const saved = goal.savedAmount;
  const target = goal.targetAmount;
  const remaining = round2(Math.max(0, target - saved));
  const completed = saved >= target;
  const targetDate = goal.targetDate ? goal.targetDate.toISOString().slice(0, 10) : null;
  const overdue = !completed && !!targetDate && targetDate < todayUTC();
  const daysLeft = targetDate ? Math.ceil((new Date(`${targetDate}T23:59:59Z`) - Date.now()) / 86_400_000) : null;
  const monthlyNeeded = !completed && targetDate && !overdue ? round2(remaining / monthsUntil(goal.targetDate)) : null;
  return {
    id: goal._id,
    name: goal.name,
    icon: goal.icon,
    targetAmount: target,
    savedAmount: saved,
    remaining,
    percent: target > 0 ? Math.min(100, Math.round((saved / target) * 1000) / 10) : 0,
    targetDate,
    daysLeft,
    monthlyNeeded,
    status: completed ? 'completed' : overdue ? 'overdue' : 'active',
    completedAt: goal.completedAt,
    createdAt: goal.createdAt,
  };
}

async function findOwned(req, id = req.params.id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError('Savings goal not found.', 404);
  const goal = await SavingsGoal.findOne({ _id: id, user: req.user._id });
  if (!goal) throw new AppError('Savings goal not found.', 404);
  return goal;
}

/** Recalculates the goal's saved total from its contributions and updates its completed date. */
async function syncSaved(goal) {
  const [row] = await GoalContribution.aggregate([
    { $match: { goal: goal._id } },
    { $group: { _id: null, total: { $sum: { $cond: [{ $eq: ['$type', 'deposit'] }, '$amount', { $multiply: ['$amount', -1] }] } } } },
  ]);
  goal.savedAmount = Math.max(0, round2(row?.total ?? 0));
  if (goal.savedAmount >= goal.targetAmount) goal.completedAt ??= new Date();
  else goal.completedAt = null;
  await goal.save();
}

// GET /api/goals
export const listGoals = asyncHandler(async (req, res) => {
  const goals = await SavingsGoal.find({ user: req.user._id }).sort({ createdAt: 1 });
  const items = goals.map(present);
  // Active and overdue goals first (closest to done on top), completed last.
  const rank = { overdue: 0, active: 1, completed: 2 };
  items.sort((a, b) => rank[a.status] - rank[b.status] || b.percent - a.percent);
  res.json({
    items,
    totals: {
      saved: round2(items.reduce((s, g) => s + g.savedAmount, 0)),
      target: round2(items.reduce((s, g) => s + g.targetAmount, 0)),
      completed: items.filter((g) => g.status === 'completed').length,
      active: items.filter((g) => g.status !== 'completed').length,
    },
  });
});

// POST /api/goals   { name, icon, targetAmount, targetDate?, initialAmount? }
export const createGoal = asyncHandler(async (req, res) => {
  const { name, icon, targetAmount, targetDate, initialAmount } = req.body;
  const goal = await SavingsGoal.create({
    user: req.user._id,
    name,
    icon,
    targetAmount,
    targetDate: parseDay(targetDate, 'targetDate', { optional: true }),
  });
  const start = Number(initialAmount);
  if (initialAmount !== undefined && initialAmount !== '' && Number.isFinite(start) && start > 0) {
    await GoalContribution.create({ user: req.user._id, goal: goal._id, type: 'deposit', amount: start, date: parseDay(todayUTC(), 'date'), note: 'Starting amount' });
    await syncSaved(goal);
  }
  res.status(201).json({ goal: present(goal), message: 'Savings goal created.' });
});

// PATCH /api/goals/:id   { name?, icon?, targetAmount?, targetDate? }
export const updateGoal = asyncHandler(async (req, res) => {
  const goal = await findOwned(req);
  for (const k of ['name', 'icon', 'targetAmount']) if (req.body[k] !== undefined) goal[k] = req.body[k];
  if (req.body.targetDate !== undefined) goal.targetDate = parseDay(req.body.targetDate, 'targetDate', { optional: true });
  await goal.validate();
  await syncSaved(goal); // target may have changed, so re-check completion
  res.json({ goal: present(goal), message: 'Savings goal updated.' });
});

// DELETE /api/goals/:id
export const deleteGoal = asyncHandler(async (req, res) => {
  const goal = await findOwned(req);
  await GoalContribution.deleteMany({ goal: goal._id });
  await goal.deleteOne();
  res.json({ message: 'Savings goal deleted.' });
});

// GET /api/goals/:id/contributions
export const listContributions = asyncHandler(async (req, res) => {
  const goal = await findOwned(req);
  const items = await GoalContribution.find({ goal: goal._id }).sort({ date: -1, createdAt: -1 }).limit(200);
  res.json({ goal: present(goal), items: items.map((c) => c.toPublic()) });
});

// POST /api/goals/:id/contributions   { type: 'deposit' | 'withdrawal', amount, date, note? }
export const addContribution = asyncHandler(async (req, res) => {
  const goal = await findOwned(req);
  const type = req.body.type === 'withdrawal' ? 'withdrawal' : 'deposit';
  const amount = Math.round(Number(req.body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError('Enter an amount greater than 0.', 400, { amount: 'Must be greater than 0' });
  }
  if (type === 'withdrawal' && amount > goal.savedAmount) {
    throw new AppError(`You can withdraw at most ${goal.savedAmount.toFixed(2)} from this goal.`, 400, { amount: 'More than is saved' });
  }
  const wasComplete = goal.savedAmount >= goal.targetAmount;
  await GoalContribution.create({
    user: req.user._id,
    goal: goal._id,
    type,
    amount: req.body.amount,
    date: parseDay(req.body.date ?? todayUTC(), 'date'),
    note: req.body.note ?? '',
  });
  await syncSaved(goal);
  const justCompleted = !wasComplete && goal.savedAmount >= goal.targetAmount;
  if (justCompleted && req.user.preferences?.goalUpdates !== false) {
    await notify(req.user._id, {
      key: `goal-reached:${goal._id}:${goal.targetAmount}`,
      type: 'goal_reached',
      title: `Goal reached: ${goal.name} 🎉`,
      message: `You've saved the full ${money(goal.targetAmount, req.user.currency)}. Well done!`,
      link: '/savings-goals',
    });
  }
  res.status(201).json({
    goal: present(goal),
    justCompleted,
    message: type === 'deposit' ? 'Money added to your goal.' : 'Money withdrawn from your goal.',
  });
});

// DELETE /api/goals/:id/contributions/:cid
export const deleteContribution = asyncHandler(async (req, res) => {
  const goal = await findOwned(req);
  if (!mongoose.isValidObjectId(req.params.cid)) throw new AppError('Entry not found.', 404);
  const entry = await GoalContribution.findOne({ _id: req.params.cid, goal: goal._id });
  if (!entry) throw new AppError('Entry not found.', 404);
  // Removing a deposit must not leave the goal with less than nothing (withdrawals already taken out of it).
  if (entry.type === 'deposit' && entry.amount > goal.savedAmount + 0.001) {
    throw new AppError('Remove the later withdrawals first — otherwise this goal would go below zero.', 400);
  }
  await entry.deleteOne();
  await syncSaved(goal);
  res.json({ goal: present(goal), message: 'Entry removed.' });
});
