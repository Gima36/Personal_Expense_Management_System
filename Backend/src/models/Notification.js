import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'welcome',
  'budget_warning',
  'budget_over',
  'payment_due',
  'payment_overdue',
  'payment_auto',
  'goal_reached',
  'security',
  'weekly_summary',
  'announcement',
];

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    // One notification per key per user — stops the same alert being created twice.
    key: { type: String, required: true },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, default: '', maxlength: 400 },
    // In-app page to open when clicked, e.g. /budgets
    link: { type: String, default: null },
    read: { type: Boolean, default: false },
    // Deleted by the user: hidden, but kept so the same alert isn't created again.
    dismissed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, key: 1 }, { unique: true });
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
// Old notifications clean themselves up after 90 days.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

notificationSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    type: this.type,
    title: this.title,
    message: this.message,
    link: this.link,
    read: this.read,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Notification', notificationSchema);
