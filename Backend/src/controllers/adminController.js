import mongoose from 'mongoose';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import SavingsGoal from '../models/SavingsGoal.js';
import RecurringPayment from '../models/RecurringPayment.js';
import Notification from '../models/Notification.js';
import VerificationCode from '../models/VerificationCode.js';
import AdminLog from '../models/AdminLog.js';
import Announcement from '../models/Announcement.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { normalizePhone } from '../utils/validate.js';
import { notify } from '../utils/notify.js';
import { sendVerificationCode, maskDestination } from '../utils/sendCode.js';
import { deleteUserAndData } from '../utils/deleteUser.js';

const round2 = (n) => Math.round(n * 100) / 100;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const label = (u) => `${u.firstName} ${u.lastName} (${u.email})`;

/** What an admin sees about a user — account details only, never their individual transactions. */
function adminView(u, extra = {}) {
  return {
    id: u._id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    phone: u.phone ?? null,
    avatar: u.avatar,
    role: u.role ?? 'user',
    status: u.status ?? 'active',
    suspendedAt: u.suspendedAt ?? null,
    suspendedReason: u.suspendedReason ?? '',
    currency: u.currency,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt ?? null,
    ...extra,
  };
}

async function log(req, action, target, details = '') {
  await AdminLog.create({
    admin: req.user._id,
    adminName: `${req.user.firstName} ${req.user.lastName}`,
    action,
    target: target?._id ?? null,
    targetLabel: target ? label(target) : '',
    details,
  });
}

async function findUser(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError('User not found.', 404);
  const u = await User.findById(id);
  if (!u) throw new AppError('User not found.', 404);
  return u;
}

const notSelf = (req, u, what) => {
  if (String(u._id) === String(req.user._id)) throw new AppError(`You can't ${what} your own account here.`, 400);
};

async function assertNotLastAdmin(u) {
  if (u.role === 'admin' && (await User.countDocuments({ role: 'admin', status: 'active' })) <= 1) {
    throw new AppError('There must always be at least one active administrator.', 400);
  }
}

// GET /api/admin/stats
export const getStats = asyncHandler(async (_req, res) => {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);

  const [users, admins, suspended, newThisMonth, active30, signups, money, budgets, goals, recurring, recentUsers, recentLogs] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ status: 'suspended' }),
    User.countDocuments({ createdAt: { $gte: monthStart } }),
    User.countDocuments({ lastLoginAt: { $gte: thirtyDaysAgo } }),
    User.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([{ $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    Budget.countDocuments(),
    SavingsGoal.countDocuments(),
    RecurringPayment.countDocuments({ active: true }),
    User.find().sort({ createdAt: -1 }).limit(5),
    AdminLog.find().sort({ createdAt: -1 }).limit(6),
  ]);

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    months.push({ month: key, count: signups.find((s) => s._id === key)?.count ?? 0 });
  }
  const tx = Object.fromEntries(money.map((m) => [m._id, m]));

  res.json({
    users: { total: users, admins, suspended, newThisMonth, activeLast30Days: active30 },
    signups: months,
    activity: {
      // Counts only: users keep accounts in different currencies, so money can't be summed across them.
      transactions: (tx.income?.count ?? 0) + (tx.expense?.count ?? 0),
      budgets,
      savingsGoals: goals,
      activeRegularPayments: recurring,
    },
    recentUsers: recentUsers.map((u) => adminView(u)),
    recentActivity: recentLogs.map((l) => l.toPublic()),
  });
});

// GET /api/admin/users?search&role&status&sort&page&limit
export const listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role === 'admin' || req.query.role === 'user') filter.role = req.query.role;
  if (req.query.status === 'active' || req.query.status === 'suspended') filter.status = req.query.status;
  const search = String(req.query.search ?? '').trim().slice(0, 80);
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { phone: rx }];
  }
  const sorts = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, name: { firstName: 1, lastName: 1 }, last_login: { lastLoginAt: -1 } };
  const sort = sorts[req.query.sort] ?? sorts.newest;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const [items, total] = await Promise.all([User.find(filter).sort(sort).skip((page - 1) * limit).limit(limit), User.countDocuments(filter)]);
  const counts = await Transaction.aggregate([
    { $match: { user: { $in: items.map((u) => u._id) } } },
    { $group: { _id: '$user', count: { $sum: 1 } } },
  ]);
  const byUser = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  res.json({
    items: items.map((u) => adminView(u, { transactionCount: byUser[String(u._id)] ?? 0 })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
});

// GET /api/admin/users/:id   (account details + usage summary)
export const getUser = asyncHandler(async (req, res) => {
  const u = await findUser(req.params.id);
  const [money, budgets, goals, recurring, last] = await Promise.all([
    Transaction.aggregate([{ $match: { user: u._id } }, { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    Budget.countDocuments({ user: u._id }),
    SavingsGoal.countDocuments({ user: u._id }),
    RecurringPayment.countDocuments({ user: u._id, active: true }),
    Transaction.findOne({ user: u._id }).sort({ createdAt: -1 }).select('createdAt'),
  ]);
  const tx = Object.fromEntries(money.map((m) => [m._id, m]));
  const history = await AdminLog.find({ target: u._id }).sort({ createdAt: -1 }).limit(10);
  res.json({
    user: adminView(u),
    usage: {
      transactions: (tx.income?.count ?? 0) + (tx.expense?.count ?? 0),
      income: round2(tx.income?.total ?? 0),
      expenses: round2(tx.expense?.total ?? 0),
      budgets,
      savingsGoals: goals,
      activeRegularPayments: recurring,
      lastActivityAt: last?.createdAt ?? null,
    },
    adminHistory: history.map((h) => h.toPublic()),
  });
});

// PATCH /api/admin/users/:id   { firstName?, lastName?, email?, phone? }
export const updateUser = asyncHandler(async (req, res) => {
  const u = await findUser(req.params.id);
  const changed = [];
  for (const k of ['firstName', 'lastName', 'email']) {
    if (req.body[k] !== undefined && String(req.body[k]).trim() !== u[k]) {
      u[k] = req.body[k];
      changed.push(k === 'firstName' ? 'first name' : k === 'lastName' ? 'last name' : 'email');
    }
  }
  if (req.body.phone !== undefined) {
    const phone = normalizePhone(req.body.phone) || undefined;
    if ((phone ?? null) !== (u.phone ?? null)) {
      u.phone = phone;
      changed.push('phone');
    }
  }
  if (!changed.length) return res.json({ user: adminView(u), message: 'Nothing changed.' });
  await u.save();
  await log(req, 'details_updated', u, `Changed ${changed.join(', ')}`);
  res.json({ user: adminView(u), message: 'User details updated.' });
});

// PATCH /api/admin/users/:id/role   { role: 'user' | 'admin' }
export const setRole = asyncHandler(async (req, res) => {
  const u = await findUser(req.params.id);
  const role = req.body.role;
  if (role !== 'user' && role !== 'admin') throw new AppError('Role must be user or admin.', 400);
  if (u.role === role) return res.json({ user: adminView(u), message: 'No change.' });
  notSelf(req, u, 'change the role of');
  if (role === 'user') await assertNotLastAdmin(u);
  u.role = role;
  await u.save({ validateModifiedOnly: true });
  await log(req, 'role_changed', u, role === 'admin' ? 'Made administrator' : 'Removed administrator rights');
  await notify(u._id, {
    type: 'security',
    title: role === 'admin' ? 'You are now an administrator' : 'Your administrator access was removed',
    message: role === 'admin' ? 'You can now manage MoneyMate users and settings from the Admin section.' : 'Your account is now a standard user account.',
    link: role === 'admin' ? '/admin' : '/dashboard',
  });
  res.json({ user: adminView(u), message: role === 'admin' ? `${u.firstName} is now an administrator.` : `${u.firstName} is now a standard user.` });
});

// PATCH /api/admin/users/:id/status   { status: 'active' | 'suspended', reason? }
export const setStatus = asyncHandler(async (req, res) => {
  const u = await findUser(req.params.id);
  const status = req.body.status;
  if (status !== 'active' && status !== 'suspended') throw new AppError('Status must be active or suspended.', 400);
  if (u.status === status) return res.json({ user: adminView(u), message: 'No change.' });
  notSelf(req, u, 'suspend');
  if (status === 'suspended') {
    await assertNotLastAdmin(u);
    u.status = 'suspended';
    u.suspendedAt = new Date();
    u.suspendedReason = String(req.body.reason ?? '').trim().slice(0, 200);
    u.tokenVersion += 1; // log them out everywhere
  } else {
    u.status = 'active';
    u.suspendedAt = null;
    u.suspendedReason = '';
  }
  await u.save({ validateModifiedOnly: true });
  await log(req, status === 'suspended' ? 'suspended' : 'reactivated', u, status === 'suspended' && u.suspendedReason ? `Reason: ${u.suspendedReason}` : '');
  res.json({ user: adminView(u), message: status === 'suspended' ? `${u.firstName}'s account is suspended.` : `${u.firstName}'s account is active again.` });
});

// POST /api/admin/users/:id/logout   (ends every session for that user)
export const forceLogout = asyncHandler(async (req, res) => {
  const u = await findUser(req.params.id);
  notSelf(req, u, 'force a log-out of');
  u.tokenVersion += 1;
  await u.save({ validateModifiedOnly: true });
  await log(req, 'logged_out', u);
  res.json({ message: `${u.firstName} has been logged out on every device.` });
});

// POST /api/admin/users/:id/send-reset   { channel: 'email' | 'sms' }
// Sends the user a password-reset code. The admin never sees the code.
export const sendReset = asyncHandler(async (req, res) => {
  const u = await findUser(req.params.id);
  const channel = req.body.channel === 'sms' ? 'sms' : 'email';
  if (channel === 'sms' && !u.phone) throw new AppError('This user has no phone number. Send the code by email instead.', 400);
  const code = await VerificationCode.issue(u._id, 'reset_password', channel);
  await sendVerificationCode(u, channel, code, 'reset_password');
  await log(req, 'reset_sent', u, `By ${channel === 'sms' ? 'SMS' : 'email'}`);
  res.json({ message: `Password reset code sent to ${maskDestination(u, channel)}. They can use it on the "Forgot password" page.` });
});

// DELETE /api/admin/users/:id   { confirmEmail }
export const deleteUser = asyncHandler(async (req, res) => {
  const u = await findUser(req.params.id);
  notSelf(req, u, 'delete');
  if (String(req.body.confirmEmail ?? '').trim().toLowerCase() !== u.email) {
    throw new AppError("Type the user's email address exactly to confirm.", 400, { confirmEmail: "Doesn't match" });
  }
  await assertNotLastAdmin(u);
  const text = label(u);
  await deleteUserAndData(u);
  await AdminLog.create({ admin: req.user._id, adminName: `${req.user.firstName} ${req.user.lastName}`, action: 'deleted', target: null, targetLabel: text, details: 'Account and all data deleted' });
  res.json({ message: `${text} and all their data were deleted.` });
});

// GET /api/admin/announcements
export const listAnnouncements = asyncHandler(async (_req, res) => {
  const items = await Announcement.find().sort({ createdAt: -1 }).limit(50);
  res.json({ items: items.map((a) => a.toPublic()) });
});

// POST /api/admin/announcements   { title, message }  -> a notification for every active user
export const createAnnouncement = asyncHandler(async (req, res) => {
  const a = new Announcement({
    title: req.body.title,
    message: req.body.message,
    createdBy: req.user._id,
    createdByName: `${req.user.firstName} ${req.user.lastName}`,
  });
  await a.validate();
  const users = await User.find({ status: 'active' }).select('_id');
  const key = `announcement:${a._id}`;
  if (users.length) {
    await Notification.insertMany(
      users.map((u) => ({ user: u._id, key, type: 'announcement', title: a.title, message: a.message, link: '/notifications' })),
      { ordered: false },
    );
  }
  a.recipients = users.length;
  await a.save();
  await log(req, 'announcement', null, `"${a.title}" sent to ${users.length} user${users.length === 1 ? '' : 's'}`);
  res.status(201).json({ announcement: a.toPublic(), message: `Announcement sent to ${users.length} user${users.length === 1 ? '' : 's'}.` });
});

// GET /api/admin/logs?page
export const listLogs = asyncHandler(async (req, res) => {
  const limit = 30;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const [items, total] = await Promise.all([AdminLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), AdminLog.countDocuments()]);
  res.json({ items: items.map((l) => l.toPublic()), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});
