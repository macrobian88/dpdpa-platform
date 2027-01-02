import { withTenantTransaction } from './tenantContext.js';
import { resolveTenantId } from './tenant.js';
import Audit from '../models/Audit.js';
import AuditAssignee from '../models/AuditAssignee.js';
import AuditResponse from '../models/AuditResponse.js';
import AuditEvent from '../models/AuditEvent.js';
import AuditSectionDelegate from '../models/AuditSectionDelegate.js';
import AuditSignoff from '../models/AuditSignoff.js';
import Framework from '../models/Framework.js';
import FrameworkSection from '../models/FrameworkSection.js';
import FrameworkControl from '../models/FrameworkControl.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import UserMembership from '../models/UserMembership.js';
import { PAGINATION } from '../config/constants.js';
import { onAuditClosed } from './auditSchedule.js';
import logger from '../utils/logger.js';

const VALID_TRANSITIONS = {
  draft: ['in_progress'],
  in_progress: ['under_review', 'paused', 'draft'],
  paused: ['in_progress'],
  under_review: ['completed', 'in_progress'],
  completed: ['closed', 'under_review'],
  closed: [],
};

/**
 * @param {object} params
 * @param {string} params.tenantId
 * @param {string} params.organizationId
 * @param {string} params.frameworkId
 * @param {string} params.title
 * @param {string} [params.description]
 * @param {string} [params.auditPeriodStart]
 * @param {string} [params.auditPeriodEnd]
 * @param {string} params.userId
 */
export async function createAudit({ tenantId, organizationId, frameworkId, title, description, auditPeriodStart, auditPeriodEnd, userId }) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const org = await Organization.findByPk(organizationId, { transaction });
    if (!org || org.status !== 'active') {
      throw Object.assign(new Error('Organization must be active to create an audit'), { statusCode: 409 });
    }

    const framework = await Framework.findByPk(frameworkId, {
      include: [{
        model: FrameworkSection,
        as: 'sections',
        include: [{ model: FrameworkControl, as: 'controls' }],
      }],
      transaction,
    });

    if (!framework) {
      throw Object.assign(new Error('Framework not found'), { statusCode: 404 });
    }

    const includesSdf = !!org.isSdf;

    const audit = await Audit.create({
      tenantId,
      organizationId,
      frameworkId,
      title,
      description,
      auditPeriodStart,
      auditPeriodEnd,
      includesSdf,
      status: 'draft',
      createdBy: userId,
    }, { transaction });

    const responses = [];
    for (const section of framework.sections || []) {
      for (const control of section.controls || []) {
        if (control.isSdfOnly && !includesSdf) continue;
        responses.push({
          tenantId,
          auditId: audit.id,
          controlId: control.id,
          status: 'not_started',
        });
      }
    }

    if (responses.length) {
      await AuditResponse.bulkCreate(responses, { transaction });
    }

    await AuditEvent.create({
      tenantId,
      auditId: audit.id,
      eventType: 'audit_created',
      description: `Audit "${title}" created with ${responses.length} controls from framework "${framework.name}" v${framework.version}`,
      metadata: { frameworkId, controlCount: responses.length, includesSdf },
      createdBy: userId,
    }, { transaction });

    return { ...audit.toJSON(), controlCount: responses.length };
  });
}

/**
 * @param {object} params
 * @param {object} params.user
 * @param {object} params.query - { orgId, status, assessorId, page, limit }
 */
export async function listAudits({ user, query }) {
  const page = parseInt(query.page, 10) || PAGINATION.DEFAULT_PAGE;
  const limit = Math.min(parseInt(query.limit, 10) || PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const offset = (page - 1) * limit;

  const where = {};
  if (query.orgId) where.organizationId = query.orgId;
  if (query.status) where.status = query.status;

  let orgIds;
  if (query.orgId) {
    if (!user.isPlatformAdmin) {
      const userOrgIds = (user.memberships || []).map((m) => m.organizationId);
      if (!userOrgIds.includes(query.orgId)) {
        return { data: [], meta: { total: 0, page, limit, totalPages: 0 } };
      }
    }
    orgIds = [query.orgId];
  } else if (user.isPlatformAdmin) {
    const allMemberships = await UserMembership.findAll({
      attributes: ['organizationId'],
      group: ['organizationId'],
      raw: true,
    });
    orgIds = allMemberships.map((m) => m.organizationId);
  } else {
    orgIds = (user.memberships || []).map((m) => m.organizationId);
    where.organizationId = orgIds;
  }

  if (!orgIds.length) {
    return { data: [], meta: { total: 0, page, limit, totalPages: 0 } };
  }

  const tenantToOrgs = {};
  for (const oid of orgIds) {
    const tid = await resolveTenantId(oid);
    if (!tenantToOrgs[tid]) tenantToOrgs[tid] = [];
    tenantToOrgs[tid].push(oid);
  }

  const include = [
    { model: Organization, as: 'organization', attributes: ['id', 'name', 'status'] },
    { model: Framework, as: 'framework', attributes: ['id', 'name', 'version'] },
    { model: AuditAssignee, as: 'assignees', include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }] },
  ];

  if (query.assessorId) {
    include[2].where = { userId: query.assessorId };
    include[2].required = true;
  }

  let allRows = [];
  for (const [tid, tOrgIds] of Object.entries(tenantToOrgs)) {
    const tenantWhere = { ...where };
    if (!tenantWhere.organizationId) tenantWhere.organizationId = tOrgIds;

    const rows = await withTenantTransaction(tid, async (transaction) => {
      return Audit.findAll({
        where: tenantWhere,
        include,
        order: [['createdAt', 'DESC']],
        transaction,
      });
    });
    allRows.push(...rows);
  }

  allRows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const total = allRows.length;
  const paginatedRows = allRows.slice(offset, offset + limit);

  return {
    data: paginatedRows,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

/**
 * @param {string} auditId
 * @param {string} tenantId
 * @param {object} [opts]
 * @param {object} [opts.user] - requesting user (for delegation filtering)
 * @param {string} [opts.userOrgRole] - user's role for this audit's org
 */
export async function getAuditDetail(auditId, tenantId, { user, userOrgRole } = {}) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const audit = await Audit.findByPk(auditId, {
      include: [
        { model: Organization, as: 'organization', attributes: ['id', 'name', 'status'] },
        { model: Framework, as: 'framework', attributes: ['id', 'name', 'version', 'type'] },
        { model: AuditAssignee, as: 'assignees', include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        {
          model: AuditResponse, as: 'responses', attributes: ['id', 'controlId', 'status', 'reviewStatus', 'isLocked', 'lockedAt', 'reviewedBy'],
          include: [
            { model: FrameworkControl, as: 'control', attributes: ['id', 'sectionId', 'controlRef', 'title'] },
            { model: User, as: 'reviewer', attributes: ['id', 'name', 'email'] },
          ],
        },
      ],
      transaction,
    });

    if (!audit) return null;

    let responses = audit.responses || [];

    // org_executive_rw: filter to only delegated sections
    if (userOrgRole === 'org_executive_rw' && user && !user.isPlatformAdmin) {
      const delegations = await AuditSectionDelegate.findAll({
        where: { auditId, userId: user.id },
        attributes: ['sectionId'],
        transaction,
      });
      const delegatedSectionIds = new Set(delegations.map((d) => d.sectionId));
      responses = responses.filter((r) => delegatedSectionIds.has(r.control?.sectionId));
    }

    const total = responses.length;
    const byStatus = {};
    const bySection = {};

    for (const r of responses) {
      byStatus[r.status] = (byStatus[r.status] || 0) + 1;
      const secId = r.control?.sectionId;
      if (secId) {
        if (!bySection[secId]) bySection[secId] = { total: 0, completed: 0 };
        bySection[secId].total += 1;
        if (!['not_started', 'in_progress'].includes(r.status)) bySection[secId].completed += 1;
      }
    }

    const auditJson = audit.toJSON();
    auditJson.responses = responses.map((r) => (typeof r.toJSON === 'function' ? r.toJSON() : r));

    return {
      ...auditJson,
      progress: { total, byStatus, bySection },
    };
  });
}

/**
 * @param {string} auditId
 * @param {string} tenantId
 * @param {string} newStatus
 * @param {string} userId
 */
export async function updateAuditStatus(auditId, tenantId, newStatus, userId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const audit = await Audit.findByPk(auditId, {
      include: [{ model: AuditAssignee, as: 'assignees' }, { model: AuditResponse, as: 'responses' }],
      transaction,
      lock: true,
    });

    if (!audit) throw Object.assign(new Error('Audit not found'), { statusCode: 404 });

    const allowed = VALID_TRANSITIONS[audit.status] || [];
    if (!allowed.includes(newStatus)) {
      throw Object.assign(
        new Error(`Cannot transition from "${audit.status}" to "${newStatus}". Allowed: ${allowed.join(', ') || 'none'}`),
        { statusCode: 409 },
      );
    }

    // draft → in_progress: requires at least one assignee
    if (audit.status === 'draft' && newStatus === 'in_progress') {
      if (!audit.assignees?.length) {
        throw Object.assign(new Error('At least one assessor must be assigned before starting'), { statusCode: 409 });
      }
    }

    // in_progress → under_review: all responses must be beyond not_started
    if (audit.status === 'in_progress' && newStatus === 'under_review') {
      const notStarted = (audit.responses || []).some((r) => r.status === 'not_started');
      if (notStarted) {
        throw Object.assign(new Error('All controls must have a response before submitting for review'), { statusCode: 409 });
      }
    }

    // under_review → completed: all responses must have review_status 'accepted'
    if (audit.status === 'under_review' && newStatus === 'completed') {
      const notAccepted = (audit.responses || []).some((r) => r.reviewStatus !== 'accepted');
      if (notAccepted) {
        throw Object.assign(new Error('All responses must be accepted before completing'), { statusCode: 409 });
      }
    }

    // completed → closed: requires both assessor and org_admin sign-offs
    if (audit.status === 'completed' && newStatus === 'closed') {
      const signoffs = await AuditSignoff.findAll({
        where: { auditId, otpVerified: true },
        transaction,
      });
      const signedRoles = new Set(signoffs.map((s) => s.role));
      const missing = [];
      if (!signedRoles.has('assessor')) missing.push('assessor');
      if (!signedRoles.has('org_admin')) missing.push('org_admin');
      if (missing.length) {
        throw Object.assign(
          new Error(`Cannot close audit — missing sign-offs: ${missing.join(', ')}`),
          { statusCode: 409, code: 'SIGNOFF_REQUIRED', missingSignoffs: missing },
        );
      }
    }

    const updates = { status: newStatus };
    if (newStatus === 'paused') updates.previousStatus = audit.status;
    if (audit.status === 'paused' && newStatus === 'in_progress' && audit.previousStatus) {
      // resuming from pause — previousStatus was stored, now clear it
      updates.previousStatus = null;
    }

    await audit.update(updates, { transaction });

    await AuditEvent.create({
      tenantId,
      auditId: audit.id,
      eventType: 'status_changed',
      description: `Status changed from "${audit.status}" to "${newStatus}"`,
      metadata: { from: audit.status, to: newStatus },
      createdBy: userId,
    }, { transaction });

    if (newStatus === 'closed') {
      setImmediate(async () => {
        try {
          await onAuditClosed(audit, tenantId);
        } catch (err) {
          logger.error(`Schedule trigger on audit close failed for audit ${auditId}: ${err.message}`);
        }
      });
    }

    return audit;
  });
}

/**
 * @param {string} auditId
 * @param {string} tenantId
 * @param {string} userId
 * @param {string} role
 * @param {string} actingUserId
 */
export async function addAssignee(auditId, tenantId, userId, role, actingUserId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const existing = await AuditAssignee.findOne({ where: { auditId, userId }, transaction });
    if (existing) {
      throw Object.assign(new Error('User is already assigned to this audit'), { statusCode: 409 });
    }

    const assignee = await AuditAssignee.create({ tenantId, auditId, userId, role }, { transaction });

    await AuditEvent.create({
      tenantId,
      auditId,
      eventType: 'assignee_added',
      description: `User ${userId} assigned as ${role}`,
      metadata: { userId, role },
      createdBy: actingUserId,
    }, { transaction });

    return assignee;
  });
}

/**
 * Adds SDF-only controls from the audit's framework to audit_responses.
 * Called when an org is designated as SDF after the audit was created.
 * @param {string} auditId
 * @param {string} tenantId
 * @param {string} userId
 */
export async function applySdfControls(auditId, tenantId, userId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const audit = await Audit.findByPk(auditId, {
      include: [{ model: AuditResponse, as: 'responses', attributes: ['controlId'] }],
      transaction,
      lock: true,
    });

    if (!audit) throw Object.assign(new Error('Audit not found'), { statusCode: 404 });
    if (audit.includesSdf) throw Object.assign(new Error('Audit already includes SDF controls'), { statusCode: 409 });
    if (['completed', 'closed'].includes(audit.status)) {
      throw Object.assign(new Error('Cannot modify a completed or closed audit'), { statusCode: 409 });
    }

    const framework = await Framework.findByPk(audit.frameworkId, {
      include: [{
        model: FrameworkSection,
        as: 'sections',
        include: [{ model: FrameworkControl, as: 'controls', where: { isSdfOnly: true } }],
      }],
      transaction,
    });

    const existingControlIds = new Set((audit.responses || []).map((r) => r.controlId));
    const newResponses = [];

    for (const section of framework?.sections || []) {
      for (const control of section.controls || []) {
        if (!existingControlIds.has(control.id)) {
          newResponses.push({
            tenantId,
            auditId,
            controlId: control.id,
            status: 'not_started',
          });
        }
      }
    }

    if (newResponses.length) {
      await AuditResponse.bulkCreate(newResponses, { transaction });
    }

    await audit.update({ includesSdf: true }, { transaction });

    await AuditEvent.create({
      tenantId,
      auditId,
      eventType: 'sdf_controls_applied',
      description: `${newResponses.length} SDF-only controls added after organization designated as SDF`,
      metadata: { addedControlCount: newResponses.length },
      createdBy: userId,
    }, { transaction });

    return { addedControls: newResponses.length };
  });
}

/**
 * @param {string} auditId
 * @param {string} tenantId
 * @param {string} userId
 * @param {string} actingUserId
 */
export async function removeAssignee(auditId, tenantId, userId, actingUserId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const assignee = await AuditAssignee.findOne({ where: { auditId, userId }, transaction });
    if (!assignee) {
      throw Object.assign(new Error('Assignee not found'), { statusCode: 404 });
    }

    await assignee.destroy({ transaction });

    await AuditEvent.create({
      tenantId,
      auditId,
      eventType: 'assignee_removed',
      description: `User ${userId} removed from audit`,
      metadata: { userId },
      createdBy: actingUserId,
    }, { transaction });
  });
}
