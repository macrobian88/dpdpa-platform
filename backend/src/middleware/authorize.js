/**
 * Factory that returns middleware to restrict access to the given roles.
 * Checks req.userOrgRole (set by resolveOrg) against allowedRoles.
 * Platform admin (req.user.isPlatformAdmin): always passes.
 *
 * @param {...string} allowedRoles - Roles permitted to access the route
 * @returns {import('express').RequestHandler}
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (req.user?.isPlatformAdmin) {
      return next();
    }

    const role = req.userOrgRole;
    if (!role || !allowedRoles.includes(role)) {
      return res.status(403).json({
        error: 'Insufficient permissions',
        code: 'AUTHZ_INSUFFICIENT',
        required: allowedRoles,
        correlationId: req.correlationId,
      });
    }

    next();
  };
}
