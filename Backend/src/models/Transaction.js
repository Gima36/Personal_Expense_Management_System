import mongoose from 'mongoose';
import { CATEGORIES, PAYMENT_METHODS } from '../config/categories.js';

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: { values: ['income', 'expense'], message: 'Type must be income or expense' }, required: true },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
      max: [1_000_000_000, 'Amount is too large'],
      // Always keep 2 decimal places so totals don't drift.
      set: (v) => Math.round(Number(v) * 100) / 100,
    },
    title: { type: String, required: [true, 'Please add a short description'], trim: true, maxlength: [80, 'Description is too long (80 max)'] },
    category: {
      type: String,
      required: [true, 'Please choose a category'],
      validate: {
        validator(v) {
          return (CATEGORIES[this.type] ?? []).includes(v);
        },
        message: 'Please choose a valid category',
      },
    },
    // Stored at 12:00 UTC on the chosen day so the calendar date never shifts across time zones.
    date: { type: Date, required: [true, 'Please choose a date'] },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
    note: { type: String, trim: true, maxlength: [300, 'Note is too long (300 max)'], default: '' },
    // Set when the expense came from a regular payment.
    recurring: { type: mongoose.Schema.Types.ObjectId, ref: 'RecurringPayment', default: undefined },
  },
  { timestamps: true },
);

transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, category: 1 });

transactionSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    type: this.type,
    amount: this.amount,
    title: this.title,
    category: this.category,
    date: this.date.toISOString().slice(0, 10),
    paymentMethod: this.paymentMethod,
    note: this.note,
    recurringId: this.recurring ?? null,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Transaction', transactionSchema);
