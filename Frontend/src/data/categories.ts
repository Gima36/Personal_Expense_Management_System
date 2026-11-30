import {
  Briefcase,
  Laptop,
  Store,
  LineChart,
  Building2,
  Gift,
  RotateCcw,
  CircleDollarSign,
  UtensilsCrossed,
  ShoppingCart,
  Home,
  Bus,
  Lightbulb,
  ShoppingBag,
  Clapperboard,
  HeartPulse,
  GraduationCap,
  Plane,
  Repeat,
  Sparkles,
  HandHeart,
  CircleEllipsis,
  type LucideIcon,
} from 'lucide-react';

export type TxType = 'income' | 'expense';

export interface CategoryMeta {
  key: string;
  label: string;
  icon: LucideIcon;
}

// Keys must match Backend/src/config/categories.js
export const CATEGORIES: Record<TxType, CategoryMeta[]> = {
  income: [
    { key: 'salary', label: 'Salary', icon: Briefcase },
    { key: 'freelance', label: 'Freelance', icon: Laptop },
    { key: 'business', label: 'Business', icon: Store },
    { key: 'investment', label: 'Investments', icon: LineChart },
    { key: 'rental', label: 'Rental income', icon: Building2 },
    { key: 'gift', label: 'Gifts', icon: Gift },
    { key: 'refund', label: 'Refunds', icon: RotateCcw },
    { key: 'other', label: 'Other income', icon: CircleDollarSign },
  ],
  expense: [
    { key: 'food', label: 'Food & dining', icon: UtensilsCrossed },
    { key: 'groceries', label: 'Groceries', icon: ShoppingCart },
    { key: 'housing', label: 'Housing & rent', icon: Home },
    { key: 'transport', label: 'Transport', icon: Bus },
    { key: 'utilities', label: 'Bills & utilities', icon: Lightbulb },
    { key: 'shopping', label: 'Shopping', icon: ShoppingBag },
    { key: 'entertainment', label: 'Entertainment', icon: Clapperboard },
    { key: 'health', label: 'Health', icon: HeartPulse },
    { key: 'education', label: 'Education', icon: GraduationCap },
    { key: 'travel', label: 'Travel', icon: Plane },
    { key: 'subscriptions', label: 'Subscriptions', icon: Repeat },
    { key: 'personal_care', label: 'Personal care', icon: Sparkles },
    { key: 'donations', label: 'Donations', icon: HandHeart },
    { key: 'other', label: 'Other expense', icon: CircleEllipsis },
  ],
};

export function categoryMeta(type: TxType, key: string): CategoryMeta {
  return CATEGORIES[type].find((c) => c.key === key) ?? { key, label: key, icon: CircleEllipsis };
}

export const PAYMENT_METHODS = [
  { key: 'cash', label: 'Cash' },
  { key: 'card', label: 'Card' },
  { key: 'bank_transfer', label: 'Bank transfer' },
  { key: 'mobile_wallet', label: 'Mobile wallet' },
  { key: 'other', label: 'Other' },
] as const;

export const paymentLabel = (key: string) => PAYMENT_METHODS.find((p) => p.key === key)?.label ?? key;
