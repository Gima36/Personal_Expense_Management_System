import fs from 'node:fs/promises';
import path from 'node:path';
import User from '../models/User.js';
import VerificationCode from '../models/VerificationCode.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import SavingsGoal from '../models/SavingsGoal.js';
import GoalContribution from '../models/GoalContribution.js';
import RecurringPayment from '../models/RecurringPayment.js';
import Notification from '../models/Notification.js';
import { notifySecurity } from '../utils/notify.js';
import { signToken } from '../middleware/auth.js';
import { AVATAR_DIR } from '../middleware/upload.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { assertStrongPassword, normalizePhone } from '../utils/validate.js';
import { sendVerificationCode, maskDestination } from '../utils/sendCode.js';

async function removeAvatarFile(avatarPath) {
  if (!avatarPath) return;
  const file = path.join(AVATAR_DIR, path.basename(avatarPath));
  await fs.unlink(file).catch(() => {});
}

// GET /api/users/me
export const getMe = (req, res) => res.json({ user: req.user.toPublic() });

// PATCH /api/users/me
export const updateMe = asyncHandler(async (req, res) => {
  const user = req.user;
  const { firstName, lastName, email, phone, bio, currency, preferences } = req.body;

  if (firstName !== undefined) user.firstName = firstName;
  if (lastName !== undefined) user.lastName = lastName;
  if (email !== undefined) user.email = email;
  if (bio !== undefined) user.bio = bio;
  if (currency !== undefined) user.currency = String(currency).toUpperCase();
  if (phone !== undefined) user.phone = normalizePhone(phone) || undefined;
  if (preferences && typeof preferences === 'object') {
    for (const key of ['emailNotifications', 'budgetAlerts', 'weeklySummary', 'paymentReminders', 'goalUpdates']) {
      if (typeof preferences[key] === 'boolean') user.preferences[key] = preferences[key];
    }
  }

  await user.save();
  res.json({ user: user.toPublic(), message: 'Profile updated.' });
});

// POST /api/users/me/avatar   (multipart field "avatar")
export const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Please choose an image to upload.', 400);
  const old = req.user.avatar;
  req.user.avatar = `/uploads/avatars/${req.file.filename}`;
  await req.user.save({ validateModifiedOnly: true });
  await removeAvatarFile(old);
  res.json({ user: req.user.toPublic(), message: 'Profile picture updated.' });
});

// DELETE /api/users/me/avatar
export const removeAvatar = asyncHandler(async (req, res) => {
  await removeAvatarFile(req.user.avatar);
  req.user.avatar = null;
  await req.user.save({ validateModifiedOnly: true });
  res.json({ user: req.user.toPublic(), message: 'Profile picture removed.' });
});

// POST /api/users/me/password/code   { channel: 'email' | 'sms' }
export const requestPasswordCode = asyncHandler(async (req, res) => {
  const user = req.user;
  const channel = req.body.channel === 'sms' ? 'sms' : 'email';
  if (channel === 'sms' && !user.phone) {
    throw new AppError('Add a phone number to your profile first, or choose email.', 400);
  }
  const wait = await VerificationCode.cooldownLeft(user._id, 'change_password');
  if (wait > 0) throw new AppError(`Please wait ${wait}s before requesting another code.`, 429);

  const code = await VerificationCode.issue(user._id, 'change_password', channel);
  const { devCode } = await sendVerificationCode(user, channel, code, 'change_password');
  res.json({ message: 'Verification code sent.', sentTo: maskDestination(user, channel), devCode });
});

// PATCH /api/users/me/password   { currentPassword, code, newPassword }
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, code, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword || ''))) {
    throw new AppError('Your current password is incorrect.', 400, { currentPassword: 'Incorrect password' });
  }
  assertStrongPassword(newPassword, 'newPassword');
  if (await user.comparePassword(newPassword)) {
    throw new AppError('Your new password must be different from the current one.', 400, {
      newPassword: 'Same as current password',
    });
  }
  const result = await VerificationCode.verify(user._id, 'change_password', code);
  if (!result.ok) throw new AppError(result.reason, 400, { code: result.reason });

  user.password = newPassword;
  await user.save();
  // Old tokens are now invalid, so hand back a fresh one to keep this session logged in.
  await notifySecurity(user, 'Your password was changed', 'Your MoneyMate password was changed and other devices were logged out.');
  res.json({ message: 'Password changed successfully.', token: signToken(user) });
});

// DELETE /api/users/me   { password }
export const deleteMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.password || ''))) {
    throw new AppError('Password is incorrect. Your account was not deleted.', 400, { password: 'Incorrect password' });
  }
  await removeAvatarFile(user.avatar);
  await VerificationCode.deleteMany({ user: user._id });
  await Transaction.deleteMany({ user: user._id });
  await Budget.deleteMany({ user: user._id });
  await GoalContribution.deleteMany({ user: user._id });
  await SavingsGoal.deleteMany({ user: user._id });
  await RecurringPayment.deleteMany({ user: user._id });
  await Notification.deleteMany({ user: user._id });
  await user.deleteOne();
  res.json({ message: 'Your account has been deleted.' });
});
