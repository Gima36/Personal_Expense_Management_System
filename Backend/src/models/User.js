import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: [true, 'First name is required'], trim: true, maxlength: 50 },
    lastName: { type: String, required: [true, 'Last name is required'], trim: true, maxlength: 50 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address'],
    },
    phone: {
      type: String,
      trim: true,
      // Stored in international format, e.g. +94771234567
      match: [/^\+[1-9]\d{7,14}$/, 'Phone must be in international format, e.g. +94771234567'],
    },
    password: { type: String, required: true, minlength: 8, select: false },
    avatar: { type: String, default: null }, // public path, e.g. /uploads/avatars/abc.png
    bio: { type: String, trim: true, maxlength: 200, default: '' },
    currency: { type: String, default: 'USD', maxlength: 3 },
    preferences: {
      emailNotifications: { type: Boolean, default: true },
      budgetAlerts: { type: Boolean, default: true },
      weeklySummary: { type: Boolean, default: false },
      paymentReminders: { type: Boolean, default: true },
      goalUpdates: { type: Boolean, default: true },
    },
    passwordChangedAt: { type: Date },
    // Bumped on every password change so older login tokens stop working.
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
    // 'admin' can manage the system and other users. Never settable through the public API.
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    // Suspended users can't log in and their sessions stop working.
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    suspendedAt: { type: Date, default: null },
    suspendedReason: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { timestamps: true },
);

// Phone is optional, but when present it must be unique.
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) {
    this.passwordChangedAt = new Date();
    this.tokenVersion += 1;
  }
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    firstName: this.firstName,
    lastName: this.lastName,
    email: this.email,
    phone: this.phone ?? null,
    avatar: this.avatar,
    bio: this.bio,
    currency: this.currency,
    preferences: this.preferences,
    createdAt: this.createdAt,
    lastLoginAt: this.lastLoginAt,
    role: this.role ?? 'user',
    status: this.status ?? 'active',
  };
};

export default mongoose.model('User', userSchema);
