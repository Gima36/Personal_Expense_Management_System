import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { processDuePayments } from '../utils/recurrence.js';
import { syncPaymentReminders, syncWeeklySummary } from '../utils/notify.js';

/** Brings time-based notifications (bill reminders, automatic payments) up to date. */
async function sync(user) {
  await processDuePayments(user._id);
  await syncPaymentReminders(user);
  await syncWeeklySummary(user);
}

// GET /api/notifications?filter=all|unread&page=1&limit=30
export const listNotifications = asyncHandler(async (req, res) => {
  await sync(req.user);
  const filter = { user: req.user._id, dismissed: false, ...(req.query.filter === 'unread' ? { read: false } : {}) };
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, dismissed: false, read: false }),
  ]);
  res.json({ items: items.map((n) => n.toPublic()), total, unread, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// GET /api/notifications/unread-count   (polled by the bell in the top bar)
export const unreadCount = asyncHandler(async (req, res) => {
  await sync(req.user);
  const [unread, latest] = await Promise.all([
    Notification.countDocuments({ user: req.user._id, dismissed: false, read: false }),
    Notification.find({ user: req.user._id, dismissed: false }).sort({ createdAt: -1, _id: -1 }).limit(5),
  ]);
  res.json({ unread, latest: latest.map((n) => n.toPublic()) });
});

async function findOwned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Notification not found.', 404);
  const n = await Notification.findOne({ _id: req.params.id, user: req.user._id, dismissed: false });
  if (!n) throw new AppError('Notification not found.', 404);
  return n;
}

// PATCH /api/notifications/:id   { read: boolean }
export const markNotification = asyncHandler(async (req, res) => {
  const n = await findOwned(req);
  n.read = req.body.read !== false;
  await n.save();
  res.json({ notification: n.toPublic() });
});

// POST /api/notifications/read-all
export const markAllRead = asyncHandler(async (req, res) => {
  const r = await Notification.updateMany({ user: req.user._id, dismissed: false, read: false }, { $set: { read: true } });
  res.json({ updated: r.modifiedCount, message: r.modifiedCount ? 'All notifications marked as read.' : 'Nothing new to mark.' });
});

// DELETE /api/notifications/:id
export const deleteNotification = asyncHandler(async (req, res) => {
  const n = await findOwned(req);
  n.dismissed = true;
  n.read = true;
  await n.save();
  res.json({ message: 'Notification removed.' });
});

// DELETE /api/notifications   (removes read ones only — unread stay until seen)
export const clearRead = asyncHandler(async (req, res) => {
  const r = await Notification.updateMany({ user: req.user._id, dismissed: false, read: true }, { $set: { dismissed: true } });
  const n = r.modifiedCount;
  res.json({ deleted: n, message: n ? `Cleared ${n} read notification${n === 1 ? '' : 's'}.` : 'No read notifications to clear.' });
});
