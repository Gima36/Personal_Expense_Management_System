import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute, UserOnlyRoute } from './components/RouteGuards';
import Home from './pages/Home/Home';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import DashboardLayout from './layouts/DashboardLayout';
import DashboardHome from './pages/app/DashboardHome';
import TransactionsView from './pages/app/transactions/TransactionsView';
import BudgetsPage from './pages/app/budgets/BudgetsPage';
import SavingsGoalsPage from './pages/app/goals/SavingsGoalsPage';
import RegularPaymentsPage from './pages/app/recurring/RegularPaymentsPage';
import ReportsPage from './pages/app/reports/ReportsPage';
import NotificationsPage from './pages/app/notifications/NotificationsPage';
import AdminOverview from './pages/admin/AdminOverview';
import AdminUsers from './pages/admin/AdminUsers';
import AdminAnnouncements from './pages/admin/AdminAnnouncements';
import AdminActivity from './pages/admin/AdminActivity';
import Profile from './pages/app/Profile';
import Settings from './pages/app/Settings';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route element={<UserOnlyRoute />}>
                <Route path="/dashboard" element={<DashboardHome />} />
                <Route path="/transactions" element={<TransactionsView key="all" />} />
                <Route path="/income" element={<TransactionsView key="income" lockedType="income" />} />
                <Route path="/budgets" element={<BudgetsPage />} />
                <Route path="/savings-goals" element={<SavingsGoalsPage />} />
                <Route path="/regular-payments" element={<RegularPaymentsPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/expenses" element={<TransactionsView key="expense" lockedType="expense" />} />
              </Route>
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminOverview />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/announcements" element={<AdminAnnouncements />} />
                <Route path="/admin/activity" element={<AdminActivity />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
