import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { canAccess, hasOrgAccess } from '../utils/permissions.js';
import toast from 'react-hot-toast';

/**
 * Route guard that checks authentication and optional per-org resource permissions.
 * Redirects to /login if unauthenticated, or /dashboard with toast if unauthorized.
 *
 * @param {{
 *   children: React.ReactNode,
 *   resource?: string,
 *   action?: string,
 *   orgScoped?: boolean
 * }} props
 */
export default function ProtectedRoute({ children, resource, action, orgScoped = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const params = useParams();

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

  if (orgScoped) {
    const orgId = params.orgId;
    if (orgId && !hasOrgAccess(user, orgId)) {
      toast.error('Access denied — you do not have access to this organization');
      return <Navigate to="/dashboard" replace />;
    }

    if (resource && action && orgId && !canAccess(user, orgId, resource, action)) {
      toast.error("You don't have permission to perform this action");
      return <Navigate to="/dashboard" replace />;
    }
  }

  if (resource && action && !orgScoped) {
    const orgId = params.orgId;
    if (orgId) {
      if (!canAccess(user, orgId, resource, action)) {
        toast.error("You don't have permission to access this page");
        return <Navigate to="/dashboard" replace />;
      }
    } else if (
      !user.isPlatformAdmin &&
      !user.memberships?.some((m) =>
        canAccess(user, m.orgId, resource, action)
      )
    ) {
      toast.error("You don't have permission to access this page");
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
}
