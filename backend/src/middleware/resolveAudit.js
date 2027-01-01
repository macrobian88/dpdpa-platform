/**
 * Builds an audit context object from the request for activity logging.
 * Attaches req.audit with userId, orgId, IP, user-agent, and correlationId.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function resolveAudit(req, res, next) {
  req.audit = {
    userId: req.user?.sub || req.user?.id || null,
    orgId: req.orgId || null,
    ip: req.ip,
    userAgent: req.headers['user-agent'] || '',
    correlationId: req.correlationId || null,
    method: req.method,
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  };
  next();
}
