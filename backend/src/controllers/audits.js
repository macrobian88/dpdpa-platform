import * as auditService from '../services/audit.js';

/**
 * POST /api/audits/:id/apply-sdf
 */
export async function applySdfHandler(req, res, next) {
  try {
    const result = await auditService.applySdfControls(req.params.id, req.tenantId, req.user.id);
    res.json({ data: result });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message, correlationId: req.correlationId });
    next(err);
  }
}

/**
 * POST /api/orgs/:orgId/audits
 */
export async function createAuditHandler(req, res, next) {
  try {
    const audit = await auditService.createAudit({
      tenantId: req.tenantId,
      organizationId: req.orgId,
      frameworkId: req.body.frameworkId,
      title: req.body.title,
      description: req.body.description,
      auditPeriodStart: req.body.auditPeriodStart,
      auditPeriodEnd: req.body.auditPeriodEnd,
      userId: req.user.id,
    });
    res.status(201).json({ data: audit });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message, correlationId: req.correlationId });
    next(err);
  }
}

/**
 * GET /api/audits
 */
export async function listAuditsHandler(req, res, next) {
  try {
    const result = await auditService.listAudits({ user: req.user, query: req.query });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/audits/:id
 */
export async function getAuditHandler(req, res, next) {
  try {
    const audit = await auditService.getAuditDetail(req.params.id, req.tenantId, {
      user: req.user,
      userOrgRole: req.userOrgRole,
    });
    if (!audit) return res.status(404).json({ error: 'Audit not found', correlationId: req.correlationId });
    res.json({ data: audit });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/audits/:id/status
 */
export async function updateAuditStatusHandler(req, res, next) {
  try {
    const audit = await auditService.updateAuditStatus(req.params.id, req.tenantId, req.body.status, req.user.id);
    res.json({ data: audit });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message, correlationId: req.correlationId });
    next(err);
  }
}

/**
 * POST /api/audits/:id/assignees
 */
export async function addAssigneeHandler(req, res, next) {
  try {
    const assignee = await auditService.addAssignee(req.params.id, req.tenantId, req.body.userId, req.body.role, req.user.id);
    res.status(201).json({ data: assignee });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message, correlationId: req.correlationId });
    next(err);
  }
}

/**
 * DELETE /api/audits/:id/assignees/:userId
 */
export async function removeAssigneeHandler(req, res, next) {
  try {
    await auditService.removeAssignee(req.params.id, req.tenantId, req.params.userId, req.user.id);
    res.status(204).end();
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message, correlationId: req.correlationId });
    next(err);
  }
}
