import mongoose from 'mongoose';
import { CATEGORIES, PAYMENT_METHODS } from '../config/categories.js';

export const FREQUENCIES = ['weekly', 'monthly', 'quarterly', 'yearly'];

// A bill or subscription that repeats (rent, phone plan, streaming…). Paying it records an expense.
const recurringPaymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: [true, 'Please give the payment a name'], trim: true, maxlength: [60, 'Name is too long (60 max)'] },
    amount: {
      type: Number,
      required: [true, 'Please enter an amount'],
      min: [0.01, 'Amount must be greater than 0'],
      max: [1_000_000_000, 'Amount is too large'],
      set: (v) => Math.round(Number(v) * 100) / 100,
    },
    category: {
      type: String,
      required: [true, 'Please choose a category'],
      enum: { values: CATEGORIES.expense, message: 'Please choose a valid expense category' },
    },
    frequency: { type: String, enum: { values: FREQUENCIES, message: 'Please choose how often it repeats' }, required: true },
    // Day of month the payment belongs to (keeps "31st" bills on the last day of shorter months).
    anchorDay: { type: Number, min: 1, max: 31, required: true },
    // Stored at 12:00 UTC like transaction dates.
    nextDueDate: { type: Date, required: [true, 'Please choose the next due date'] },
    endDate: { type: Date, default: null },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'card' },
    note: { type: String, trim: true, maxlength: [120, 'Note is too long (120 max)'], default: '' },
    // Record the expense automatically on the due date.
    autoAdd: { type: Boolean, default: false },
    // Show as "due soon" this many days before the due date.
    remindDays: { type: Number, default: 3, min: [0, 'Reminder must be 0–14 days'], max: [14, 'Reminder must be 0–14 days'] },
    active: { type: Boolean, default: true },
    endedAt: { type: Date, default: null },
    lastPaidAt: { type: Date, default: null },
    lastPaidAmount: { type: Number, default: null },
  },
  { timestamps: true },
);

recurringPaymentSchema.index({ user: 1, active: 1, nextDueDate: 1 });

export default mongoose.model('RecurringPayment', recurringPaymentSchema);
