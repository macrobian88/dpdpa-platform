const LOCKED_STATUSES = new Set(['under_review', 'completed', 'closed']);

/**
 * Checks whether the audit or a specific response is locked for modification.
 * Uses req.audit (already loaded by resolveAudit) — NO additional DB query.
 *
 * - If audit status is under_review/completed/closed: returns 403 "Audit is locked"
 * - If response.is_locked and user is an org role (not platform admin): returns 403 "Response is locked"
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function lockCheck(req, res, next) {
  const audit = req.audit;
  if (!audit) {
    return next();
  }

  if (LOCKED_STATUSES.has(audit.status)) {
    return res.status(403).json({
      error: 'Audit is locked — modifications are not allowed in this status',
      code: 'AUDIT_LOCKED',
      auditStatus: audit.status,
      correlationId: req.correlationId,
    });
  }

  if (req.response?.is_locked && !req.user?.isPlatformAdmin) {
    return res.status(403).json({
      error: 'Response is locked for modification',
      code: 'RESPONSE_LOCKED',
      correlationId: req.correlationId,
    });
  }

  next();
}
