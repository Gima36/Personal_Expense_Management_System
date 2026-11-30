// Creates the administrator account, or promotes an existing account to administrator.
//
//   npm run create-admin
//
// Reads ADMIN_EMAIL and ADMIN_PASSWORD (plus optional ADMIN_FIRST_NAME / ADMIN_LAST_NAME) from Backend/.env.
// - If no account uses that email, one is created with that password and the admin role.
// - If the account exists, it is made an active administrator. Its password is only replaced
//   when you run:  npm run create-admin -- --reset-password
// Remove ADMIN_PASSWORD from .env afterwards — it is only needed for this one run.
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import { assertStrongPassword } from '../utils/validate.js';

const email = String(process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
const resetPassword = process.argv.includes('--reset-password');

function fail(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

if (!email) fail('Set ADMIN_EMAIL in Backend/.env first.');

await connectDB(process.env.MONGO_URI);
try {
  let user = await User.findOne({ email }).select('+password');
  if (user) {
    user.role = 'admin';
    user.status = 'active';
    user.suspendedAt = null;
    user.suspendedReason = '';
    if (resetPassword) {
      if (!password) fail('Set ADMIN_PASSWORD in Backend/.env to reset the password.');
      assertStrongPassword(password);
      user.password = password;
    }
    await user.save();
    console.log(`✔ ${email} is now an administrator${resetPassword ? ' (password updated)' : ' (password unchanged)'}.`);
  } else {
    if (!password) fail('Set ADMIN_PASSWORD in Backend/.env to create the account.');
    assertStrongPassword(password);
    user = await User.create({
      firstName: process.env.ADMIN_FIRST_NAME || 'System',
      lastName: process.env.ADMIN_LAST_NAME || 'Administrator',
      email,
      password,
      role: 'admin',
    });
    console.log(`✔ Administrator account created for ${email}.`);
  }
  console.log('  You can now remove ADMIN_PASSWORD from Backend/.env.');
} catch (err) {
  fail(err.message);
} finally {
  await mongoose.disconnect();
}
