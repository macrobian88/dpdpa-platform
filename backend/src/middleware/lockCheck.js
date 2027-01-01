const LOCKED_STATUSES = new Set(['under_review', 'completed', 'closed']);
const ORG_WRITER_ROLES = new Set(['org_admin', 'org_executive_rw']);

/**
 * Checks whether the audit or a specific response is locked for modification.
 * Uses req.audit (loaded by resolveAudit) and req.response (loaded by resolveResponse).
 *
 * Audit-level lock:
 *   - If audit status is under_review/completed/closed → 403
 *
 * Control-level lock (response-level endpoints only):
 *   - Org writer roles (org_admin, org_executive_rw) are blocked when response.is_locked
 *   - Assessors and platform_admin can still access locked responses (for review)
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
      error: 'Audit is locked',
      reason: `Audit is in ${audit.status} status`,
      code: 'AUDIT_LOCKED',
      correlationId: req.correlationId,
    });
  }

  if (req.response?.is_locked && ORG_WRITER_ROLES.has(req.userOrgRole)) {
    return res.status(403).json({
      error: 'Response is locked',
      reason: 'This control has been accepted by the assessor',
      code: 'RESPONSE_LOCKED',
      correlationId: req.correlationId,
    });
  }

  next();
}
