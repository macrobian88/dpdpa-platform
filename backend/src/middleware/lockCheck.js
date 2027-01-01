/**
 * Checks whether the audit or a specific response is locked for modification.
 * Uses req.audit (loaded by resolveAudit) and req.response (loaded by resolveResponse).
 *
 * For response-level endpoints:
 *   - audit.status must be 'in_progress' (only active audits allow response edits)
 *   - response.is_locked must be false (unless user is platform_admin)
 * For audit-level endpoints (no req.response):
 *   - audit status must not be under_review/completed/closed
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

  if (req.response) {
    if (audit.status !== 'in_progress') {
      return res.status(403).json({
        error: 'Response is locked and cannot be modified',
        code: 'AUDIT_NOT_IN_PROGRESS',
        auditStatus: audit.status,
        correlationId: req.correlationId,
      });
    }

    if (req.response.is_locked && !req.user?.isPlatformAdmin) {
      return res.status(403).json({
        error: 'Response is locked and cannot be modified',
        code: 'RESPONSE_LOCKED',
        correlationId: req.correlationId,
      });
    }
  } else {
    const LOCKED_STATUSES = new Set(['under_review', 'completed', 'closed']);
    if (LOCKED_STATUSES.has(audit.status)) {
      return res.status(403).json({
        error: 'Audit is locked — modifications are not allowed in this status',
        code: 'AUDIT_LOCKED',
        auditStatus: audit.status,
        correlationId: req.correlationId,
      });
    }
  }

  next();
}
