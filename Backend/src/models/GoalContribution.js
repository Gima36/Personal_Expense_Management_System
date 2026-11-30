import mongoose from 'mongoose';

// One deposit into, or withdrawal from, a savings goal.
const goalContributionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    goal: { type: mongoose.Schema.Types.ObjectId, ref: 'SavingsGoal', required: true },
    type: { type: String, enum: ['deposit', 'withdrawal'], required: true },
    amount: {
      type: Number,
      required: [true, 'Please enter an amount'],
      min: [0.01, 'Amount must be greater than 0'],
      max: [1_000_000_000, 'Amount is too large'],
      set: (v) => Math.round(Number(v) * 100) / 100,
    },
    date: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: [120, 'Note is too long (120 max)'], default: '' },
  },
  { timestamps: true },
);

goalContributionSchema.index({ goal: 1, date: -1, createdAt: -1 });
goalContributionSchema.index({ user: 1 });

goalContributionSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    type: this.type,
    amount: this.amount,
    date: this.date.toISOString().slice(0, 10),
    note: this.note,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('GoalContribution', goalContributionSchema);
