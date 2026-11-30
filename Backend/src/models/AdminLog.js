import mongoose from 'mongoose';

// A record of every action an administrator takes, for accountability.
const adminLogSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    adminName: { type: String, required: true },
    action: {
      type: String,
      required: true,
      enum: ['role_changed', 'suspended', 'reactivated', 'logged_out', 'reset_sent', 'details_updated', 'deleted', 'announcement'],
    },
    // The user acted on (kept as text too, so the log still reads well after a user is deleted).
    target: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    targetLabel: { type: String, default: '' },
    details: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

adminLogSchema.index({ createdAt: -1 });

adminLogSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    adminName: this.adminName,
    action: this.action,
    targetId: this.target,
    targetLabel: this.targetLabel,
    details: this.details,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('AdminLog', adminLogSchema);
