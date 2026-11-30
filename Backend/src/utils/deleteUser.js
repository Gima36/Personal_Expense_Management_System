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
import { AVATAR_DIR } from '../middleware/upload.js';

export async function removeAvatarFile(avatarPath) {
  if (!avatarPath) return;
  await fs.unlink(path.join(AVATAR_DIR, path.basename(avatarPath))).catch(() => {});
}

/** Permanently deletes a user, their profile picture and all of their data. */
export async function deleteUserAndData(user) {
  const id = user._id;
  await removeAvatarFile(user.avatar);
  await Promise.all([
    VerificationCode.deleteMany({ user: id }),
    Transaction.deleteMany({ user: id }),
    Budget.deleteMany({ user: id }),
    GoalContribution.deleteMany({ user: id }),
    SavingsGoal.deleteMany({ user: id }),
    RecurringPayment.deleteMany({ user: id }),
    Notification.deleteMany({ user: id }),
  ]);
  await User.deleteOne({ _id: id });
}
