import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';

import LoginPage from '../pages/auth/LoginPage.jsx';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage.jsx';
import DashboardPage from '../pages/dashboard/DashboardPage.jsx';
import OrganizationsPage from '../pages/organizations/OrganizationsPage.jsx';
import FrameworksPage from '../pages/frameworks/FrameworksPage.jsx';
import AuditsPage from '../pages/audits/AuditsPage.jsx';
import QueriesPage from '../pages/queries/QueriesPage.jsx';
import ReportsPage from '../pages/reports/ReportsPage.jsx';
import UsersPage from '../pages/users/UsersPage.jsx';
import SettingsPage from '../pages/settings/SettingsPage.jsx';
import ActivityLogsPage from '../pages/activity-logs/ActivityLogsPage.jsx';

/**
 * Application route definitions with role-based guards.
 * @returns {JSX.Element}
 */
export default function AppRoutes() {
  return (
    <Routes>
      {/* Public / Auth routes */}
      <Route element={<AuthLayout><LoginPage /></AuthLayout>} path="/login" />
      <Route element={<AuthLayout><ForgotPasswordPage /></AuthLayout>} path="/forgot-password" />

      {/* Protected dashboard routes */}
      <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="organizations/*" element={<ProtectedRoute resource="organizations" action="read"><OrganizationsPage /></ProtectedRoute>} />
        <Route path="frameworks/*" element={<ProtectedRoute resource="frameworks" action="read"><FrameworksPage /></ProtectedRoute>} />
        <Route path="audits/*" element={<ProtectedRoute resource="audits" action="read"><AuditsPage /></ProtectedRoute>} />
        <Route path="queries/*" element={<ProtectedRoute resource="queries" action="read"><QueriesPage /></ProtectedRoute>} />
        <Route path="reports/*" element={<ProtectedRoute resource="reports" action="read"><ReportsPage /></ProtectedRoute>} />
        <Route path="users/*" element={<ProtectedRoute resource="users" action="read"><UsersPage /></ProtectedRoute>} />
        <Route path="settings" element={<ProtectedRoute resource="settings" action="read"><SettingsPage /></ProtectedRoute>} />
        <Route path="activity-logs" element={<ProtectedRoute resource="activity-logs" action="read"><ActivityLogsPage /></ProtectedRoute>} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
