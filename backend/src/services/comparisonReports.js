import { Op } from 'sequelize';
import { withTenantTransaction } from './tenantContext.js';
import Audit from '../models/Audit.js';
import AuditResponse from '../models/AuditResponse.js';
import Organization from '../models/Organization.js';
import Framework from '../models/Framework.js';
import FrameworkControl from '../models/FrameworkControl.js';
import FrameworkSection from '../models/FrameworkSection.js';

/**
 * @param {Array<{status: string, control: {riskWeight: number}}>} responses
 * @returns {number}
 */
function computeWeightedScore(responses) {
  let compliantWeight = 0;
  let totalWeight = 0;
  for (const r of responses) {
    if (r.status === 'not_applicable') continue;
    const w = r.control?.riskWeight || 5;
    totalWeight += w;
    if (r.status === 'compliant') compliantWeight += w;
    else if (r.status === 'partially_compliant') compliantWeight += w * 0.5;
  }
  return totalWeight === 0 ? 0 : Math.round((compliantWeight / totalWeight) * 10000) / 100;
}

/**
 * @param {Array} responses
 * @returns {Record<string, {sectionRef: string, title: string, score: number, total: number, compliant: number}>}
 */
function scoreBySection(responses) {
  const map = {};
  for (const r of responses) {
    if (r.status === 'not_applicable' || !r.control?.section) continue;
    const sec = r.control.section;
    const key = sec.id;
    if (!map[key]) map[key] = { sectionId: sec.id, sectionRef: sec.sectionRef, title: sec.title, compliantW: 0, totalW: 0 };
    const w = r.control.riskWeight || 5;
    map[key].totalW += w;
    if (r.status === 'compliant') map[key].compliantW += w;
    else if (r.status === 'partially_compliant') map[key].compliantW += w * 0.5;
  }
  return Object.values(map).map((s) => ({
    sectionId: s.sectionId,
    sectionRef: s.sectionRef,
    title: s.title,
    score: s.totalW ? Math.round((s.compliantW / s.totalW) * 10000) / 100 : 0,
  }));
}

/**
 * Loads an audit with all responses (with controls + sections) inside its RLS transaction.
 * @param {string} auditId
 * @param {string} tenantId
 * @returns {Promise<{audit: Object, responses: Array}>}
 */
async function loadAuditWithResponses(auditId, tenantId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const audit = await Audit.findOne({
      where: { id: auditId, tenantId },
      include: [
        { model: Organization, as: 'organization', attributes: ['id', 'name'] },
        { model: Framework, as: 'framework', attributes: ['id', 'name', 'version'] },
      ],
      transaction,
    });

    if (!audit) return { audit: null, responses: [] };

    const responses = await AuditResponse.findAll({
      where: { auditId, tenantId },
      include: [{
        model: FrameworkControl,
        as: 'control',
        attributes: ['id', 'controlRef', 'title', 'riskWeight', 'sectionId'],
        include: [{ model: FrameworkSection, as: 'section', attributes: ['id', 'sectionRef', 'title'] }],
      }],
      transaction,
    });

    return { audit, responses };
  });
}

/**
 * Compare two audits: per-section and per-control status/score deltas.
 * @param {string} auditId1
 * @param {string} auditId2
 * @param {Object} user - req.user with memberships and isPlatformAdmin
 * @returns {Promise<Object>}
 */
export async function compareAudits(auditId1, auditId2, user) {
  const tenantIdForAudit = await resolveTenantForAudit(auditId1, user);
  const tenantIdForAudit2 = await resolveTenantForAudit(auditId2, user);

  if (!tenantIdForAudit) throw Object.assign(new Error('Audit 1 not found or not authorized'), { status: 403 });
  if (!tenantIdForAudit2) throw Object.assign(new Error('Audit 2 not found or not authorized'), { status: 403 });

  const { audit: audit1, responses: resp1 } = await loadAuditWithResponses(auditId1, tenantIdForAudit);
  const { audit: audit2, responses: resp2 } = await loadAuditWithResponses(auditId2, tenantIdForAudit2);

  if (!audit1) throw Object.assign(new Error('Audit 1 not found'), { status: 404 });
  if (!audit2) throw Object.assign(new Error('Audit 2 not found'), { status: 404 });

  if (audit1.frameworkId !== audit2.frameworkId) {
    throw Object.assign(new Error('Both audits must use the same framework to compare'), { status: 400 });
  }

  const score1 = computeWeightedScore(resp1);
  const score2 = computeWeightedScore(resp2);

  const sections1 = scoreBySection(resp1);
  const sections2 = scoreBySection(resp2);

  const sectionMap = new Map();
  for (const s of sections1) sectionMap.set(s.sectionId, { sectionRef: s.sectionRef, title: s.title, score1: s.score, score2: null });
  for (const s of sections2) {
    const existing = sectionMap.get(s.sectionId);
    if (existing) {
      existing.score2 = s.score;
    } else {
      sectionMap.set(s.sectionId, { sectionRef: s.sectionRef, title: s.title, score1: null, score2: s.score });
    }
  }

  const sectionComparison = [...sectionMap.values()].map((s) => ({
    ...s,
    delta: s.score1 !== null && s.score2 !== null ? Math.round((s.score2 - s.score1) * 100) / 100 : null,
  }));

  const resp1Map = new Map(resp1.map((r) => [r.controlId, r]));
  const resp2Map = new Map(resp2.map((r) => [r.controlId, r]));
  const allControlIds = new Set([...resp1Map.keys(), ...resp2Map.keys()]);

  const controlComparison = [];
  for (const controlId of allControlIds) {
    const r1 = resp1Map.get(controlId);
    const r2 = resp2Map.get(controlId);
    const control = (r1 || r2).control;

    controlComparison.push({
      controlId,
      controlRef: control.controlRef,
      title: control.title,
      riskWeight: control.riskWeight,
      section: control.section ? { sectionRef: control.section.sectionRef, title: control.section.title } : null,
      audit1Status: r1?.status || null,
      audit2Status: r2?.status || null,
      changed: r1?.status !== r2?.status,
    });
  }
  controlComparison.sort((a, b) => b.riskWeight - a.riskWeight);

  return {
    audit1: { id: audit1.id, title: audit1.title, orgName: audit1.organization?.name, status: audit1.status, score: score1, createdAt: audit1.createdAt },
    audit2: { id: audit2.id, title: audit2.title, orgName: audit2.organization?.name, status: audit2.status, score: score2, createdAt: audit2.createdAt },
    framework: { id: audit1.frameworkId, name: audit1.framework?.name, version: audit1.framework?.version },
    overallDelta: Math.round((score2 - score1) * 100) / 100,
    sectionComparison,
    controlComparison,
    summary: {
      totalControls: allControlIds.size,
      changedControls: controlComparison.filter((c) => c.changed).length,
      improved: controlComparison.filter((c) => statusRank(c.audit2Status) > statusRank(c.audit1Status)).length,
      regressed: controlComparison.filter((c) => statusRank(c.audit2Status) < statusRank(c.audit1Status) && c.audit1Status !== null).length,
    },
  };
}

/**
 * Compare multiple orgs: latest completed audit score per section for each org.
 * @param {string} frameworkId
 * @param {string[]} orgIds
 * @param {Object} user
 * @returns {Promise<Object>}
 */
export async function compareOrgs(frameworkId, orgIds, user) {
  const framework = await Framework.findByPk(frameworkId, { attributes: ['id', 'name', 'version'] });
  if (!framework) throw Object.assign(new Error('Framework not found'), { status: 404 });

  const orgResults = [];

  for (const orgId of orgIds) {
    const tenantId = await resolveTenantForOrg(orgId, user);
    if (!tenantId) throw Object.assign(new Error(`Not authorized for org ${orgId}`), { status: 403 });

    const result = await withTenantTransaction(tenantId, async (transaction) => {
      const org = await Organization.findOne({
        where: { id: orgId, tenantId },
        attributes: ['id', 'name'],
        transaction,
      });

      if (!org) return null;

      const latestAudit = await Audit.findOne({
        where: {
          organizationId: orgId,
          frameworkId,
          tenantId,
          status: { [Op.in]: ['completed', 'closed'] },
        },
        order: [['createdAt', 'DESC']],
        attributes: ['id', 'title', 'status', 'createdAt'],
        transaction,
      });

      if (!latestAudit) {
        return { orgId, orgName: org.name, auditId: null, auditTitle: null, overallScore: null, sectionScores: [] };
      }

      const responses = await AuditResponse.findAll({
        where: { auditId: latestAudit.id, tenantId },
        include: [{
          model: FrameworkControl,
          as: 'control',
          attributes: ['id', 'controlRef', 'riskWeight', 'sectionId'],
          include: [{ model: FrameworkSection, as: 'section', attributes: ['id', 'sectionRef', 'title'] }],
        }],
        transaction,
      });

      return {
        orgId,
        orgName: org.name,
        auditId: latestAudit.id,
        auditTitle: latestAudit.title,
        auditDate: latestAudit.createdAt,
        overallScore: computeWeightedScore(responses),
        sectionScores: scoreBySection(responses),
      };
    });

    if (!result) throw Object.assign(new Error(`Organization ${orgId} not found`), { status: 404 });
    orgResults.push(result);
  }

  const allSections = new Map();
  for (const org of orgResults) {
    for (const sec of org.sectionScores) {
      if (!allSections.has(sec.sectionId)) {
        allSections.set(sec.sectionId, { sectionId: sec.sectionId, sectionRef: sec.sectionRef, title: sec.title });
      }
    }
  }

  const sectionMatrix = [...allSections.values()].map((sec) => ({
    ...sec,
    scores: orgResults.map((org) => {
      const match = org.sectionScores.find((s) => s.sectionId === sec.sectionId);
      return { orgId: org.orgId, orgName: org.orgName, score: match?.score ?? null };
    }),
  }));

  return {
    framework: { id: framework.id, name: framework.name, version: framework.version },
    orgs: orgResults.map((o) => ({
      orgId: o.orgId,
      orgName: o.orgName,
      auditId: o.auditId,
      auditTitle: o.auditTitle,
      auditDate: o.auditDate,
      overallScore: o.overallScore,
    })),
    sectionMatrix,
  };
}

/**
 * Resolve tenantId for an audit — checks user authorization.
 * @param {string} auditId
 * @param {Object} user
 * @returns {Promise<string|null>}
 */
async function resolveTenantForAudit(auditId, user) {
  if (user.isPlatformAdmin) {
    for (const m of user.memberships || []) {
      try {
        const audit = await withTenantTransaction(m.tenantId || m.orgId, async (transaction) => {
          return Audit.findByPk(auditId, { transaction });
        });
        if (audit) return audit.tenantId;
      } catch { /* try next */ }
    }

    const allOrgs = await Organization.findAll({ attributes: ['id', 'tenantId'] });
    for (const org of allOrgs) {
      try {
        const audit = await withTenantTransaction(org.tenantId, async (transaction) => {
          return Audit.findByPk(auditId, { where: { tenantId: org.tenantId }, transaction });
        });
        if (audit) return audit.tenantId;
      } catch { /* try next */ }
    }
    return null;
  }

  for (const m of user.memberships || []) {
    const tenantId = m.tenantId || m.orgId;
    try {
      const audit = await withTenantTransaction(tenantId, async (transaction) => {
        return Audit.findByPk(auditId, { where: { tenantId }, transaction });
      });
      if (audit) return tenantId;
    } catch { /* try next */ }
  }
  return null;
}

/**
 * Resolve tenantId for an org — checks user authorization.
 * @param {string} orgId
 * @param {Object} user
 * @returns {Promise<string|null>}
 */
async function resolveTenantForOrg(orgId, user) {
  if (user.isPlatformAdmin) {
    const org = await Organization.findByPk(orgId, { attributes: ['tenantId'] });
    return org?.tenantId || null;
  }

  const membership = user.memberships?.find((m) => m.orgId === orgId);
  if (membership) return membership.tenantId || membership.orgId;

  const parentMembership = user.memberships?.find((m) => m.role === 'org_admin');
  if (parentMembership) {
    const org = await Organization.findByPk(orgId, { attributes: ['parentOrgId', 'tenantId'] });
    if (org && org.parentOrgId === parentMembership.orgId) return org.tenantId;
  }

  return null;
}

/** @param {string|null} status */
function statusRank(status) {
  const ranks = { non_compliant: 0, not_started: 1, in_progress: 2, partially_compliant: 3, compliant: 4, not_applicable: 5 };
  return ranks[status] ?? -1;
}
