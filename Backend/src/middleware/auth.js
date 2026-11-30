import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AppError, { asyncHandler } from '../utils/AppError.js';

export const signToken = (user) =>
  jwt.sign({ sub: String(user._id), v: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('Please log in to continue.', 401);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Your session has expired. Please log in again.', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new AppError('This account no longer exists.', 401);
  if ((payload.v ?? 0) !== user.tokenVersion) {
    throw new AppError('Your session has ended. Please log in again.', 401);
  }
  if (user.status === 'suspended') {
    throw new AppError('Your account has been suspended. Please contact the administrator.', 403, { code: 'SUSPENDED' });
  }

  req.user = user;
  next();
});

/** Only administrators may continue. Use after `protect`. */
export const requireAdmin = (req, _res, next) => {
  if (req.user?.role !== 'admin') return next(new AppError('Only administrators can do this.', 403));
  next();
};
