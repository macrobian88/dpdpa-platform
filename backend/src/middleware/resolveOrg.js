/**
 * Resolves the organization context from the authenticated user's token payload.
 * Sets req.orgId for downstream middleware and handlers.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function resolveOrg(req, res, next) {
  const orgId = req.user?.org_id;
  if (!orgId) {
    return res.status(403).json({ error: 'Organization context missing from token' });
  }
  req.orgId = orgId;
  next();
}
