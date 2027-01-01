import { useAuth } from '../hooks/useAuth.js';
import { canAccess } from '../utils/permissions.js';

/**
 * Conditionally renders children only if the user has permission
 * for the given resource/action in the specified org.
 * Used to show/hide buttons, forms, edit icons, delete buttons.
 *
 * @param {{
 *   orgId: string,
 *   resource: string,
 *   action: string,
 *   children: React.ReactNode,
 *   fallback?: React.ReactNode
 * }} props
 */
export default function ActionGuard({ orgId, resource, action, children, fallback = null }) {
  const { user } = useAuth();

  if (!user || !canAccess(user, orgId, resource, action)) {
    return fallback;
  }

  return children;
}
