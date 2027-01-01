import { withTenantTransaction } from '../services/tenantContext.js';
import AuditResponse from '../models/AuditResponse.js';

/**
 * Loads an audit response by req.params.responseId within the tenant context.
 * Validates the response belongs to the audit loaded by resolveAudit.
 * Attaches req.response (raw object with snake_case keys for lockCheck compatibility).
 * Must run after resolveAudit and resolveTenant.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function resolveResponse(req, res, next) {
  const { responseId } = req.params;
  if (!responseId) {
    return res.status(400).json({
      error: 'Response ID is required',
      code: 'RESPONSE_ID_MISSING',
      correlationId: req.correlationId,
    });
  }

  try {
    const response = await withTenantTransaction(req.tenantId, async (transaction) => {
      return AuditResponse.findByPk(responseId, { transaction });
    });

    if (!response) {
      return res.status(404).json({
        error: 'Audit response not found',
        code: 'RESPONSE_NOT_FOUND',
        correlationId: req.correlationId,
      });
    }

    if (response.auditId !== req.audit?.id) {
      return res.status(403).json({
        error: 'Response does not belong to this audit',
        code: 'RESPONSE_AUDIT_MISMATCH',
        correlationId: req.correlationId,
      });
    }

    req.response = response.toJSON();
    req.responseModel = response;
    next();
  } catch (error) {
    next(error);
  }
}
