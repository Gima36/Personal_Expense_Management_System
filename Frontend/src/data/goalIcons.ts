import {
  ShieldCheck,
  Plane,
  Home,
  Car,
  GraduationCap,
  Smartphone,
  Heart,
  Gift,
  HeartPulse,
  Sunset,
  PiggyBank,
  type LucideIcon,
} from 'lucide-react';

// Keys must match GOAL_ICONS in Backend/src/models/SavingsGoal.js
export const GOAL_ICONS: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'emergency', label: 'Emergency fund', icon: ShieldCheck },
  { key: 'travel', label: 'Travel', icon: Plane },
  { key: 'home', label: 'Home', icon: Home },
  { key: 'car', label: 'Car', icon: Car },
  { key: 'education', label: 'Education', icon: GraduationCap },
  { key: 'gadget', label: 'Gadget', icon: Smartphone },
  { key: 'wedding', label: 'Wedding', icon: Heart },
  { key: 'gift', label: 'Gift', icon: Gift },
  { key: 'health', label: 'Health', icon: HeartPulse },
  { key: 'retirement', label: 'Retirement', icon: Sunset },
  { key: 'other', label: 'Other', icon: PiggyBank },
];

export const goalIcon = (key: string) => GOAL_ICONS.find((g) => g.key === key)?.icon ?? PiggyBank;
