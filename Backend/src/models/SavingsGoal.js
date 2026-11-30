import mongoose from 'mongoose';

// Icon keys must match Frontend/src/data/goalIcons.ts
export const GOAL_ICONS = ['emergency', 'travel', 'home', 'car', 'education', 'gadget', 'wedding', 'gift', 'health', 'retirement', 'other'];

const money = {
  type: Number,
  set: (v) => Math.round(Number(v) * 100) / 100,
};

const savingsGoalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Please give your goal a name'], trim: true, maxlength: [60, 'Name is too long (60 max)'] },
    icon: { type: String, enum: { values: GOAL_ICONS, message: 'Please choose a valid icon' }, default: 'other' },
    targetAmount: {
      ...money,
      required: [true, 'Please enter a target amount'],
      min: [1, 'The target must be at least 1'],
      max: [1_000_000_000, 'The target is too large'],
    },
    // Optional deadline, stored at 12:00 UTC like transaction dates.
    targetDate: { type: Date, default: null },
    // Running total of all deposits minus withdrawals (kept in sync by the controller).
    savedAmount: { ...money, default: 0, min: 0 },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.model('SavingsGoal', savingsGoalSchema);
