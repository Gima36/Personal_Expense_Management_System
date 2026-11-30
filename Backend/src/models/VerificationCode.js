import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

export const CODE_TTL_MINUTES = 10;
export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_SECONDS = 60;

const verificationCodeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: ['reset_password', 'change_password'], required: true },
    channel: { type: String, enum: ['email', 'sms'], required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// MongoDB removes expired codes automatically.
verificationCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** Creates a fresh 6-digit code (replacing older ones for the same purpose). Returns the plain code. */
verificationCodeSchema.statics.issue = async function issue(userId, purpose, channel) {
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  await this.deleteMany({ user: userId, purpose });
  await this.create({
    user: userId,
    purpose,
    channel,
    codeHash: await bcrypt.hash(code, 10),
    expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
  });
  return code;
};

/** Checks a code. Returns { ok } or { ok:false, reason }. Consumes the code on success. */
verificationCodeSchema.statics.verify = async function verify(userId, purpose, code) {
  const record = await this.findOne({ user: userId, purpose });
  if (!record || record.expiresAt < new Date()) {
    return { ok: false, reason: 'This code has expired. Please request a new one.' };
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    await record.deleteOne();
    return { ok: false, reason: 'Too many wrong attempts. Please request a new code.' };
  }
  const match = await bcrypt.compare(String(code ?? ''), record.codeHash);
  if (!match) {
    record.attempts += 1;
    await record.save();
    const left = MAX_ATTEMPTS - record.attempts;
    return { ok: false, reason: `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.` };
  }
  await record.deleteOne();
  return { ok: true };
};

/** Seconds the user must still wait before requesting another code (0 if they can request now). */
verificationCodeSchema.statics.cooldownLeft = async function cooldownLeft(userId, purpose) {
  const record = await this.findOne({ user: userId, purpose }).sort({ createdAt: -1 });
  if (!record) return 0;
  const elapsed = (Date.now() - record.createdAt.getTime()) / 1000;
  return Math.max(0, Math.ceil(RESEND_COOLDOWN_SECONDS - elapsed));
};

export default mongoose.model('VerificationCode', verificationCodeSchema);
