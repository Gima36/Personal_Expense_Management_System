// Category keys accepted for each transaction type.
// Labels and icons live in the frontend (Frontend/src/data/categories.ts) — keep the keys in sync.
export const CATEGORIES = {
  income: ['salary', 'freelance', 'business', 'investment', 'rental', 'gift', 'refund', 'other'],
  expense: [
    'food',
    'groceries',
    'housing',
    'transport',
    'utilities',
    'shopping',
    'entertainment',
    'health',
    'education',
    'travel',
    'subscriptions',
    'personal_care',
    'donations',
    'other',
  ],
};

export const PAYMENT_METHODS = ['cash', 'card', 'bank_transfer', 'mobile_wallet', 'other'];

// Human-readable names for messages (keep in sync with Frontend/src/data/categories.ts).
export const EXPENSE_LABELS = {
  food: 'Food & dining',
  groceries: 'Groceries',
  housing: 'Housing & rent',
  transport: 'Transport',
  utilities: 'Bills & utilities',
  shopping: 'Shopping',
  entertainment: 'Entertainment',
  health: 'Health',
  education: 'Education',
  travel: 'Travel',
  subscriptions: 'Subscriptions',
  personal_care: 'Personal care',
  donations: 'Donations',
  other: 'Other expense',
};
