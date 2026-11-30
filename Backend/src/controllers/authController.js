import User from '../models/User.js';
import VerificationCode from '../models/VerificationCode.js';
import { signToken } from '../middleware/auth.js';
import AppError, { asyncHandler } from '../utils/AppError.js';
import { assertStrongPassword, identifierQuery, normalizePhone } from '../utils/validate.js';
import { sendVerificationCode, maskDestination } from '../utils/sendCode.js';
import { notify, notifySecurity } from '../utils/notify.js';

const authResponse = (res, user, status = 200) =>
  res.status(status).json({ token: signToken(user), user: user.toPublic() });

// POST /api/auth/register
export const register = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, phone, password } = req.body;
  assertStrongPassword(password);

  const user = await User.create({
    firstName,
    lastName,
    email,
    phone: normalizePhone(phone) || undefined,
    password,
    lastLoginAt: new Date(),
  });
  await notify(user._id, {
    key: 'welcome',
    type: 'welcome',
    title: `Welcome to MoneyMate, ${user.firstName}!`,
    message: 'Start by adding your income and expenses — your dashboard fills in as you go.',
    link: '/dashboard',
  });
  authResponse(res, user, 201);
});

// POST /api/auth/login   { identifier: email or phone, password }
export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  if (!password) throw new AppError('Please enter your password.', 400);

  const user = await User.findOne(identifierQuery(identifier)).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Incorrect email/phone or password.', 401);
  }
  if (user.status === 'suspended') {
    throw new AppError('Your account has been suspended. Please contact the administrator.', 403, { code: 'SUSPENDED' });
  }
  user.lastLoginAt = new Date();
  await user.save({ validateModifiedOnly: true });
  authResponse(res, user);
});

// POST /api/auth/forgot-password   { identifier, channel: 'email' | 'sms' }
export const forgotPassword = asyncHandler(async (req, res) => {
  const { identifier } = req.body;
  const channel = req.body.channel === 'sms' ? 'sms' : 'email';
  const user = await User.findOne(identifierQuery(identifier));

  // Same answer whether or not the account exists, so this can't be used to discover accounts.
  const generic = {
    message: `If an account matches, we've sent a 6-digit code by ${channel === 'sms' ? 'SMS' : 'email'}.`,
  };
  if (!user) return res.json(generic);

  if (channel === 'sms' && !user.phone) {
    throw new AppError('No phone number is saved on this account. Please choose email instead.', 400);
  }
  const wait = await VerificationCode.cooldownLeft(user._id, 'reset_password');
  if (wait > 0) throw new AppError(`Please wait ${wait}s before requesting another code.`, 429);

  const code = await VerificationCode.issue(user._id, 'reset_password', channel);
  const { devCode } = await sendVerificationCode(user, channel, code, 'reset_password');
  res.json({ ...generic, sentTo: maskDestination(user, channel), devCode });
});

// POST /api/auth/reset-password   { identifier, code, newPassword }
export const resetPassword = asyncHandler(async (req, res) => {
  const { identifier, code, newPassword } = req.body;
  assertStrongPassword(newPassword, 'newPassword');

  const user = await User.findOne(identifierQuery(identifier)).select('+password');
  if (!user) throw new AppError('This code has expired. Please request a new one.', 400);

  const result = await VerificationCode.verify(user._id, 'reset_password', code);
  if (!result.ok) throw new AppError(result.reason, 400, { code: result.reason });

  user.password = newPassword;
  await user.save();
  await notifySecurity(user, 'Your password was reset', 'Your MoneyMate password was reset with a verification code.');
  res.json({ message: 'Your password has been reset. You can now log in.' });
});
