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
  ShieldCheck,
  Users,
  Megaphone,
  ScrollText,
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

/** Shown at the top of the sidebar for administrators only. */
export const adminGroup: NavGroup = {
  title: 'Administration',
  items: [
    { to: '/admin', label: 'Admin overview', icon: ShieldCheck },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/admin/activity', label: 'Activity log', icon: ScrollText },
  ],
};

/** Personal account items (notifications, profile, settings) — shared by users and admins. */
export const accountGroup = navGroups.find((g) => g.title === 'Account')!;

// Longest paths first so "/admin/users" wins over "/admin" when matching the page title.
export const allNavItems = [...adminGroup.items, ...navGroups.flatMap((g) => g.items)].sort((a, b) => b.to.length - a.to.length);
