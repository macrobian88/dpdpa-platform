import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';

import LoginPage from '../pages/auth/LoginPage.jsx';
import DashboardPage from '../pages/dashboard/DashboardPage.jsx';
import OrganizationsListPage from '../pages/organizations/OrganizationsListPage.jsx';
import CreateOrganizationPage from '../pages/organizations/CreateOrganizationPage.jsx';
import OrgDetailPage from '../pages/organizations/OrgDetailPage.jsx';
import FrameworksPage from '../pages/frameworks/FrameworksPage.jsx';
import AuditsPage from '../pages/audits/AuditsPage.jsx';
import QueriesPage from '../pages/queries/QueriesPage.jsx';
import QueryDetailPage from '../pages/queries/QueryDetailPage.jsx';
import NotificationsPage from '../pages/notifications/NotificationsPage.jsx';
import ReportsPage from '../pages/reports/ReportsPage.jsx';
import UsersListPage from '../pages/users/UsersListPage.jsx';
import InviteUserPage from '../pages/users/InviteUserPage.jsx';
import UserDetailPage from '../pages/users/UserDetailPage.jsx';
import OrgUsersPage from '../pages/organizations/OrgUsersPage.jsx';
import SettingsPage from '../pages/settings/SettingsPage.jsx';
import ProfilePage from '../pages/settings/ProfilePage.jsx';
import ActivityLogsPage from '../pages/activity-logs/ActivityLogsPage.jsx';
import QueryTemplatesPage from '../pages/settings/QueryTemplatesPage.jsx';
import NotificationPreferencesPage from '../pages/settings/NotificationPreferencesPage.jsx';
import CompareReportsPage from '../pages/reports/CompareReportsPage.jsx';
import ScheduledReportsPage from '../pages/settings/ScheduledReportsPage.jsx';
import EvidenceTemplatesPage from '../pages/settings/EvidenceTemplatesPage.jsx';
import PlatformSettingsPage from '../pages/settings/PlatformSettingsPage.jsx';

/**
 * Application route definitions with per-org role-based guards.
 * Every protected route is wrapped in ProtectedRoute.
 * Org-scoped routes check user has assignment to the target org.
 * @returns {JSX.Element}
 */
export default function AppRoutes() {
  return (
    <Routes>
      {/* Public / Auth routes */}
      <Route element={<AuthLayout><LoginPage /></AuthLayout>} path="/login" />

      {/* Protected dashboard routes */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Platform admin: user management */}
        <Route
          path="users"
          element={
            <ProtectedRoute resource="users" action="manage">
              <UsersListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="users/invite"
          element={
            <ProtectedRoute resource="users" action="manage">
              <InviteUserPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="users/:id"
          element={
            <ProtectedRoute resource="users" action="manage">
              <UserDetailPage />
            </ProtectedRoute>
          }
        />

        {/* Organization management */}
        <Route
          path="organizations"
          element={
            <ProtectedRoute resource="organizations" action="read">
              <OrganizationsListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organizations/new"
          element={
            <ProtectedRoute resource="organizations" action="manage">
              <CreateOrganizationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organizations/:id"
          element={
            <ProtectedRoute resource="organizations" action="read">
              <OrgDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="frameworks/*"
          element={
            <ProtectedRoute resource="frameworks" action="read">
              <FrameworksPage />
            </ProtectedRoute>
          }
        />

        {/* Org-scoped routes */}
        <Route
          path="orgs/:orgId/audits/*"
          element={
            <ProtectedRoute orgScoped resource="audits" action="read">
              <AuditsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="orgs/:orgId/queries/*"
          element={
            <ProtectedRoute orgScoped resource="queries" action="read">
              <QueriesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="orgs/:orgId/reports/*"
          element={
            <ProtectedRoute orgScoped resource="reports" action="read">
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="orgs/:orgId/users/*"
          element={
            <ProtectedRoute orgScoped resource="users" action="read">
              <OrgUsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="orgs/:orgId/settings"
          element={
            <ProtectedRoute orgScoped resource="settings" action="read">
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="orgs/:orgId/activity-logs"
          element={
            <ProtectedRoute orgScoped resource="activity-logs" action="read">
              <ActivityLogsPage />
            </ProtectedRoute>
          }
        />

        {/* Platform admin: query templates */}
        <Route
          path="settings/query-templates"
          element={
            <ProtectedRoute resource="settings" action="manage">
              <QueryTemplatesPage />
            </ProtectedRoute>
          }
        />

        {/* Platform admin: scheduled reports */}
        <Route
          path="settings/scheduled-reports"
          element={
            <ProtectedRoute resource="settings" action="manage">
              <ScheduledReportsPage />
            </ProtectedRoute>
          }
        />

        {/* Platform admin: evidence templates */}
        <Route
          path="settings/evidence-templates"
          element={
            <ProtectedRoute resource="settings" action="manage">
              <EvidenceTemplatesPage />
            </ProtectedRoute>
          }
        />

        {/* Platform admin: platform settings */}
        <Route
          path="settings/platform"
          element={
            <ProtectedRoute resource="settings" action="manage">
              <PlatformSettingsPage />
            </ProtectedRoute>
          }
        />

        {/* Notification preferences (any authenticated user) */}
        <Route path="settings/notifications" element={<NotificationPreferencesPage />} />

        {/* User profile & sessions (any authenticated user) */}
        <Route path="settings/profile" element={<ProfilePage />} />

        {/* Query detail (accessible by query ID, auth checked in backend) */}
        <Route path="queries/:id" element={<QueryDetailPage />} />

        {/* Notifications */}
        <Route path="notifications" element={<NotificationsPage />} />

        {/* Comparison reports (any authenticated user, backend handles auth per audit/org) */}
        <Route
          path="reports/compare"
          element={
            <ProtectedRoute resource="reports" action="read">
              <CompareReportsPage />
            </ProtectedRoute>
          }
        />

        {/* Legacy non-org-scoped fallbacks */}
        <Route
          path="audits/*"
          element={
            <ProtectedRoute resource="audits" action="read">
              <AuditsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="queries/*"
          element={
            <ProtectedRoute resource="queries" action="read">
              <QueriesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="reports/*"
          element={
            <ProtectedRoute resource="reports" action="read">
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="users/*"
          element={
            <ProtectedRoute resource="users" action="read">
              <UsersListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="settings"
          element={
            <ProtectedRoute resource="settings" action="read">
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="activity-logs"
          element={
            <ProtectedRoute resource="activity-logs" action="read">
              <ActivityLogsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
