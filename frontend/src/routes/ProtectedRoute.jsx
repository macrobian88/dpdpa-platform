import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { hasPermission } from '../utils/permissions.js';

/**
 * Route guard that checks authentication and optional role/resource permissions.
 * Redirects to /login if unauthenticated, or /dashboard if unauthorized.
 * @param {{ children: React.ReactNode, resource?: string, action?: string, roles?: string[] }} props
 */
export default function ProtectedRoute({ children, resource, action, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (resource && action && !hasPermission(user.role, resource, action)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
