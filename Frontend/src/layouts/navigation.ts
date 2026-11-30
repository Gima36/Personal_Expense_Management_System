import {
  LayoutDashboard,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Target,
  PiggyBank,
  CalendarClock,
  BarChart3,
  Bell,
  UserCircle,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  tone?: 'blue' | 'red';
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    title: 'Main',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
      { to: '/income', label: 'Income', icon: TrendingUp, tone: 'blue' },
      { to: '/expenses', label: 'Expenses', icon: TrendingDown, tone: 'red' },
    ],
  },
  {
    title: 'Financial planning',
    items: [
      { to: '/budgets', label: 'Budgets', icon: Target },
      { to: '/savings-goals', label: 'Savings Goals', icon: PiggyBank },
      { to: '/regular-payments', label: 'Regular Payments', icon: CalendarClock },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Account',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/profile', label: 'My Profile', icon: UserCircle },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const allNavItems = navGroups.flatMap((g) => g.items);
