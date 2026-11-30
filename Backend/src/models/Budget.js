import mongoose from 'mongoose';
import { CATEGORIES } from '../config/categories.js';

// A monthly spending limit for one expense category. Budgets repeat every month.
const budgetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    category: {
      type: String,
      required: [true, 'Please choose a category'],
      enum: { values: CATEGORIES.expense, message: 'Please choose a valid expense category' },
    },
    amount: {
      type: Number,
      required: [true, 'Please enter a monthly limit'],
      min: [1, 'The limit must be at least 1'],
      max: [1_000_000_000, 'The limit is too large'],
      set: (v) => Math.round(Number(v) * 100) / 100,
    },
    // Warn when spending reaches this percentage of the limit.
    alertAt: { type: Number, default: 80, min: [50, 'Alert must be between 50% and 100%'], max: [100, 'Alert must be between 50% and 100%'] },
  },
  { timestamps: true },
);

budgetSchema.index({ user: 1, category: 1 }, { unique: true });

export default mongoose.model('Budget', budgetSchema);
