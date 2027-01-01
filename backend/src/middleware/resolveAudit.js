import { QueryTypes } from 'sequelize';
import { withTenantTransaction } from '../services/tenantContext.js';

/**
 * Loads an audit by req.params.auditId using withTenantTransaction (first tenant-scoped DB query).
 * Validates: audit.organization_id matches req.orgId.
 * For assessment_executive: additionally checks user is in audit_assignees.
 * Checks org suspension: if org is suspended, checks audit.status === 'paused'.
 *
 * Must run after auth, resolveOrg, resolveTenant.
 * Attaches req.audit.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function resolveAudit(req, res, next) {
  const { auditId } = req.params;
  if (!auditId) {
    return res.status(400).json({
      error: 'Audit ID is required',
      code: 'AUDIT_ID_MISSING',
      correlationId: req.correlationId,
    });
  }

  try {
    const audit = await withTenantTransaction(req.tenantId, async (transaction, sequelize) => {
      const [row] = await sequelize.query(
        `SELECT a.id, a.organization_id, a.title, a.status, a.framework_id,
                a.created_at, a.updated_at,
                o.status AS org_status
         FROM audits a
         JOIN organizations o ON o.id = a.organization_id
         WHERE a.id = :auditId`,
        { replacements: { auditId }, type: QueryTypes.SELECT, transaction }
      );
      return row || null;
    });

    if (!audit) {
      return res.status(404).json({
        error: 'Audit not found',
        code: 'AUDIT_NOT_FOUND',
        correlationId: req.correlationId,
      });
    }

    if (audit.organization_id !== req.orgId) {
      return res.status(403).json({
        error: 'Audit does not belong to this organization',
        code: 'AUDIT_ORG_MISMATCH',
        correlationId: req.correlationId,
      });
    }

    if (req.userOrgRole === 'assessment_executive') {
      const isAssigned = await withTenantTransaction(req.tenantId, async (transaction, sequelize) => {
        const [row] = await sequelize.query(
          `SELECT 1 FROM audit_assignees
           WHERE audit_id = :auditId AND user_id = :userId`,
          { replacements: { auditId, userId: req.user.id }, type: QueryTypes.SELECT, transaction }
        );
        return !!row;
      });

      if (!isAssigned) {
        return res.status(403).json({
          error: 'You are not assigned to this audit',
          code: 'AUDIT_NOT_ASSIGNED',
          correlationId: req.correlationId,
        });
      }
    }

    if (audit.org_status === 'suspended' && audit.status !== 'paused') {
      return res.status(403).json({
        error: 'Organization is suspended — only paused audits are accessible',
        code: 'ORG_SUSPENDED',
        correlationId: req.correlationId,
      });
    }

    req.audit = audit;
    next();
  } catch (error) {
    next(error);
  }
}
