import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/db.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import { resolveTenantId } from '../services/tenant.js';

/**
 * Loads an audit by req.params.auditId or req.params.id.
 * For platform admin without prior org/tenant context: queries directly and
 * back-fills req.orgId and req.tenantId from the audit.
 * For org users: uses withTenantTransaction and validates org membership.
 *
 * Must run after auth. When resolveOrg/resolveTenant ran first, uses their context.
 * Attaches req.audit.
 */
export async function resolveAudit(req, res, next) {
  const auditId = req.params.auditId || req.params.id;
  if (!auditId) {
    return res.status(400).json({
      error: 'Audit ID is required',
      code: 'AUDIT_ID_MISSING',
      correlationId: req.correlationId,
    });
  }

  try {
    let audit;

    if (req.tenantId) {
      audit = await withTenantTransaction(req.tenantId, async (transaction, seq) => {
        const [row] = await seq.query(
          `SELECT a.id, a.organization_id, a.tenant_id, a.title, a.status, a.framework_id,
                  a.created_at, a.updated_at,
                  o.status AS org_status
           FROM audits a
           JOIN organizations o ON o.id = a.organization_id
           WHERE a.id = :auditId`,
          { replacements: { auditId }, type: QueryTypes.SELECT, transaction }
        );
        return row || null;
      });
    } else {
      const [row] = await sequelize.query(
        `SELECT a.id, a.organization_id, a.tenant_id, a.title, a.status, a.framework_id,
                a.created_at, a.updated_at,
                o.status AS org_status
         FROM audits a
         JOIN organizations o ON o.id = a.organization_id
         WHERE a.id = :auditId`,
        { replacements: { auditId }, type: QueryTypes.SELECT }
      );
      audit = row || null;
    }

    if (!audit) {
      return res.status(404).json({
        error: 'Audit not found',
        code: 'AUDIT_NOT_FOUND',
        correlationId: req.correlationId,
      });
    }

    if (req.orgId && audit.organization_id !== req.orgId) {
      return res.status(403).json({
        error: 'Audit does not belong to this organization',
        code: 'AUDIT_ORG_MISMATCH',
        correlationId: req.correlationId,
      });
    }

    if (!req.orgId) {
      req.orgId = audit.organization_id;
    }
    if (!req.tenantId) {
      req.tenantId = audit.tenant_id || await resolveTenantId(audit.organization_id);
    }

    if (req.userOrgRole === 'assessment_executive') {
      const isAssigned = await withTenantTransaction(req.tenantId, async (transaction, seq) => {
        const [row] = await seq.query(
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
