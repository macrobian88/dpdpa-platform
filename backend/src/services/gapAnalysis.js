import { Op } from 'sequelize';
import { withTenantTransaction } from './tenantContext.js';
import AuditResponse from '../models/AuditResponse.js';
import FrameworkControl from '../models/FrameworkControl.js';
import FrameworkSection from '../models/FrameworkSection.js';
import RemediationItem from '../models/RemediationItem.js';
import User from '../models/User.js';

/**
 * Returns non-compliant and partially-compliant controls with their remediation items.
 * @param {string} auditId
 * @param {string} tenantId
 * @returns {Promise<Array>}
 */
export async function getGapAnalysis(auditId, tenantId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const responses = await AuditResponse.findAll({
      where: {
        auditId,
        tenantId,
        status: { [Op.in]: ['non_compliant', 'partially_compliant'] },
      },
      include: [
        {
          model: FrameworkControl,
          as: 'control',
          include: [{ model: FrameworkSection, as: 'section', attributes: ['id', 'title', 'sectionRef'] }],
        },
        {
          model: RemediationItem,
          as: 'remediationItems',
          include: [
            { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] },
            { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
          ],
        },
      ],
      order: [
        [{ model: FrameworkControl, as: 'control' }, 'risk_weight', 'DESC'],
        [{ model: FrameworkControl, as: 'control' }, 'display_order', 'ASC'],
      ],
      transaction,
    });

    return responses.map((r) => ({
      responseId: r.id,
      status: r.status,
      notes: r.notes,
      control: {
        id: r.control.id,
        controlRef: r.control.controlRef,
        title: r.control.title,
        riskWeight: r.control.riskWeight,
        section: r.control.section
          ? { id: r.control.section.id, title: r.control.section.title, sectionRef: r.control.section.sectionRef }
          : null,
      },
      remediationItems: (r.remediationItems || []).map((item) => ({
        id: item.id,
        actionDescription: item.actionDescription,
        assignee: item.assignee ? { id: item.assignee.id, name: item.assignee.name, email: item.assignee.email } : null,
        targetDate: item.targetDate,
        status: item.status,
        resolutionNotes: item.resolutionNotes,
        resolvedAt: item.resolvedAt,
        creator: item.creator ? { id: item.creator.id, name: item.creator.name } : null,
        createdAt: item.createdAt,
      })),
    }));
  });
}

/**
 * Creates a remediation item for a gap.
 * @param {Object} params
 * @param {string} params.tenantId
 * @param {string} params.auditId
 * @param {string} params.auditResponseId
 * @param {string} params.controlId
 * @param {string} params.actionDescription
 * @param {string|null} params.assignedTo
 * @param {string|null} params.targetDate
 * @param {string} params.createdBy
 * @returns {Promise<Object>}
 */
export async function createRemediationItem({ tenantId, auditId, auditResponseId, controlId, actionDescription, assignedTo, targetDate, createdBy }) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const response = await AuditResponse.findOne({
      where: { id: auditResponseId, auditId, tenantId },
      transaction,
    });

    if (!response) throw Object.assign(new Error('Audit response not found'), { status: 404 });
    if (!['non_compliant', 'partially_compliant'].includes(response.status)) {
      throw Object.assign(new Error('Remediation items can only be created for non-compliant or partially-compliant controls'), { status: 400 });
    }

    const item = await RemediationItem.create({
      tenantId,
      auditId,
      controlId: controlId || response.controlId,
      auditResponseId,
      actionDescription,
      assignedTo: assignedTo || null,
      targetDate: targetDate || null,
      createdBy,
    }, { transaction });

    return item.toJSON();
  });
}

/**
 * Updates a remediation item.
 * @param {string} itemId
 * @param {string} tenantId
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateRemediationItem(itemId, tenantId, updates) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const item = await RemediationItem.findOne({
      where: { id: itemId, tenantId },
      transaction,
    });

    if (!item) throw Object.assign(new Error('Remediation item not found'), { status: 404 });

    const allowed = ['status', 'actionDescription', 'assignedTo', 'targetDate', 'resolutionNotes'];
    const fields = {};
    for (const key of allowed) {
      if (updates[key] !== undefined) fields[key] = updates[key];
    }

    if (fields.status === 'resolved' && !item.resolvedAt) {
      fields.resolvedAt = new Date();
    }
    if (fields.status && fields.status !== 'resolved') {
      fields.resolvedAt = null;
    }

    await item.update(fields, { transaction });

    return item.toJSON();
  });
}

/**
 * Gets remediation progress counts for an audit — used by dashboard widget.
 * @param {string} auditId
 * @param {string} tenantId
 * @returns {Promise<{open: number, in_progress: number, resolved: number, deferred: number, total: number}>}
 */
export async function getRemediationProgress(auditId, tenantId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const items = await RemediationItem.findAll({
      where: { auditId, tenantId },
      attributes: ['status'],
      transaction,
    });

    const counts = { open: 0, in_progress: 0, resolved: 0, deferred: 0 };
    for (const item of items) counts[item.status]++;

    return { ...counts, total: items.length };
  });
}
