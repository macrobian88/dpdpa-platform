import { Op, fn, col, literal } from 'sequelize';
import redis from '../config/redis.js';
import { withTenantTransaction } from './tenantContext.js';
import Organization from '../models/Organization.js';
import Audit from '../models/Audit.js';
import AuditResponse from '../models/AuditResponse.js';
import AuditEvent from '../models/AuditEvent.js';
import AuditAssignee from '../models/AuditAssignee.js';
import Query from '../models/Query.js';
import FrameworkControl from '../models/FrameworkControl.js';
import FrameworkSection from '../models/FrameworkSection.js';
import User from '../models/User.js';
import RemediationItem from '../models/RemediationItem.js';

const CACHE_TTL = 300; // 5 minutes

/**
 * @param {string} key
 * @param {() => Promise<*>} compute
 * @returns {Promise<*>}
 */
async function cached(key, compute) {
  try {
    const hit = await redis.get(key);
    if (hit) return JSON.parse(hit);
  } catch { /* miss */ }

  const result = await compute();

  try {
    await redis.set(key, JSON.stringify(result), 'EX', CACHE_TTL);
  } catch { /* ignore */ }

  return result;
}

/**
 * Compute weighted compliance score for a set of responses with their controls.
 * Formula: sum(compliant_controls * risk_weight) / sum(all_applicable_controls * risk_weight) * 100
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
 * Platform admin dashboard — cross-tenant aggregates.
 * @returns {Promise<object>}
 */
export async function getPlatformAdminDashboard() {
  return cached('dashboard:platform_admin', async () => {
    const orgs = await Organization.findAll({
      attributes: ['id', 'tenantId', 'name', 'isSdf', 'status'],
      where: { status: { [Op.ne]: 'deleted' } },
    });

    const totalOrgs = orgs.length;
    const activeOrgs = orgs.filter((o) => o.status === 'active').length;
    const sdfOrgs = orgs.filter((o) => o.isSdf).length;

    const tenantIds = [...new Set(orgs.map((o) => o.tenantId))];

    let allAudits = [];
    for (const tid of tenantIds) {
      const audits = await withTenantTransaction(tid, async (transaction) => {
        return Audit.findAll({
          attributes: ['id', 'organizationId', 'status', 'createdAt'],
          where: { tenantId: tid },
          transaction,
        });
      });
      allAudits.push(...audits);
    }

    const totalAudits = allAudits.length;
    const auditsByStatus = {};
    for (const a of allAudits) {
      auditsByStatus[a.status] = (auditsByStatus[a.status] || 0) + 1;
    }

    let allQueries = [];
    for (const tid of tenantIds) {
      const queries = await withTenantTransaction(tid, async (transaction) => {
        return Query.findAll({
          attributes: ['id', 'status', 'slaDeadline'],
          where: { tenantId: tid },
          transaction,
        });
      });
      allQueries.push(...queries);
    }

    const now = new Date();
    const totalOpenQueries = allQueries.filter((q) => q.status === 'open' || q.status === 'escalated').length;
    const overdueQueriesCount = allQueries.filter(
      (q) => (q.status === 'open' || q.status === 'escalated') && q.slaDeadline && new Date(q.slaDeadline) < now
    ).length;

    const completedAudits = allAudits.filter((a) => a.status === 'completed' || a.status === 'closed');
    let complianceScoreSum = 0;
    let complianceScoreCount = 0;
    const orgScores = {};

    for (const audit of completedAudits) {
      const tid = orgs.find((o) => o.id === audit.organizationId)?.tenantId;
      if (!tid) continue;

      const responses = await withTenantTransaction(tid, async (transaction) => {
        return AuditResponse.findAll({
          where: { auditId: audit.id, tenantId: tid },
          include: [{ model: FrameworkControl, as: 'control', attributes: ['riskWeight'] }],
          transaction,
        });
      });

      const score = computeWeightedScore(responses);
      complianceScoreSum += score;
      complianceScoreCount++;
      orgScores[audit.organizationId] = score;
    }

    const avgComplianceScore = complianceScoreCount
      ? Math.round((complianceScoreSum / complianceScoreCount) * 100) / 100
      : 0;

    const now2 = new Date();
    const quarters = [];
    for (let i = 3; i >= 0; i--) {
      const qStart = new Date(now2.getFullYear(), now2.getMonth() - i * 3 - 2, 1);
      const qEnd = new Date(now2.getFullYear(), now2.getMonth() - i * 3 + 1, 0, 23, 59, 59);
      const qLabel = `Q${Math.ceil((qStart.getMonth() + 1) / 3)} ${qStart.getFullYear()}`;
      const qAudits = completedAudits.filter((a) => {
        const d = new Date(a.createdAt);
        return d >= qStart && d <= qEnd;
      });
      quarters.push({ quarter: qLabel, count: qAudits.length, avgScore: 0 });
    }

    const orgsByTier = { high: 0, medium: 0, low: 0 };
    for (const [, score] of Object.entries(orgScores)) {
      if (score > 80) orgsByTier.high++;
      else if (score >= 50) orgsByTier.medium++;
      else orgsByTier.low++;
    }

    let recentActivity = [];
    for (const tid of tenantIds) {
      const events = await withTenantTransaction(tid, async (transaction) => {
        return AuditEvent.findAll({
          where: { tenantId: tid },
          include: [
            { model: Audit, as: 'audit', attributes: ['title'] },
            { model: User, as: 'creator', attributes: ['name', 'email'] },
          ],
          order: [['createdAt', 'DESC']],
          limit: 10,
          transaction,
        });
      });
      recentActivity.push(...events);
    }
    recentActivity.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    recentActivity = recentActivity.slice(0, 10).map((e) => ({
      id: e.id,
      auditTitle: e.audit?.title,
      eventType: e.eventType,
      description: e.description,
      createdBy: e.creator?.name || e.creator?.email,
      createdAt: e.createdAt,
    }));

    const remCounts = { open: 0, in_progress: 0, resolved: 0, deferred: 0, total: 0 };
    for (const tid of tenantIds) {
      const items = await withTenantTransaction(tid, async (transaction) => {
        return RemediationItem.findAll({
          where: { tenantId: tid },
          attributes: ['status'],
          transaction,
        });
      });
      for (const item of items) { remCounts[item.status]++; remCounts.total++; }
    }

    return {
      totalOrgs,
      activeOrgs,
      sdfOrgs,
      totalAudits,
      auditsByStatus,
      totalOpenQueries,
      overdueQueriesCount,
      complianceScore: avgComplianceScore,
      complianceTrend: quarters,
      orgsByComplianceTier: orgsByTier,
      recentActivity,
      remediationProgress: remCounts,
    };
  });
}

/**
 * Assessor dashboard — scoped to audits assigned to the user.
 * @param {string} userId
 * @returns {Promise<object>}
 */
export async function getAssessorDashboard(userId) {
  return cached(`dashboard:assessor:${userId}`, async () => {
    const assignments = await AuditAssignee.findAll({
      where: { userId },
      attributes: ['auditId', 'tenantId'],
    });

    if (!assignments.length) {
      return {
        assignedAudits: [],
        openQueriesByPriority: {},
        overdueQueries: 0,
        upcomingSlaDeadlines: [],
        auditsNeedingReviewCount: 0,
        responsesPendingReviewCount: 0,
      };
    }

    const tenantAuditMap = {};
    for (const a of assignments) {
      if (!tenantAuditMap[a.tenantId]) tenantAuditMap[a.tenantId] = [];
      tenantAuditMap[a.tenantId].push(a.auditId);
    }

    const now = new Date();
    const sevenDaysLater = new Date(now.getTime() + 7 * 86_400_000);
    const assignedAudits = [];
    let allQueries = [];
    let reviewCount = 0;
    let pendingReviewResponses = 0;

    for (const [tenantId, auditIds] of Object.entries(tenantAuditMap)) {
      await withTenantTransaction(tenantId, async (transaction) => {
        const audits = await Audit.findAll({
          where: { id: { [Op.in]: auditIds }, tenantId },
          include: [{ model: Organization, as: 'organization', attributes: ['name'] }],
          transaction,
        });

        for (const audit of audits) {
          const responses = await AuditResponse.findAll({
            where: { auditId: audit.id, tenantId },
            include: [{ model: FrameworkControl, as: 'control', attributes: ['riskWeight'] }],
            transaction,
          });

          const total = responses.length;
          const answered = responses.filter((r) => r.status !== 'not_started').length;
          const progress = total ? Math.round((answered / total) * 100) : 0;
          const score = computeWeightedScore(responses);

          assignedAudits.push({
            id: audit.id,
            title: audit.title,
            orgName: audit.organization?.name,
            status: audit.status,
            progress,
            complianceScore: score,
          });

          if (audit.status === 'under_review') reviewCount++;

          const prResponses = responses.filter(
            (r) => r.reviewStatus === 'pending' && (r.status === 'compliant' || r.status === 'partially_compliant' || r.status === 'non_compliant')
          );
          pendingReviewResponses += prResponses.length;
        }

        const queries = await Query.findAll({
          where: { auditId: { [Op.in]: auditIds }, tenantId },
          attributes: ['id', 'status', 'priority', 'slaDeadline', 'subject'],
          transaction,
        });
        allQueries.push(...queries);
      });
    }

    const openQueries = allQueries.filter((q) => q.status === 'open' || q.status === 'escalated');
    const openQueriesByPriority = {};
    for (const q of openQueries) {
      openQueriesByPriority[q.priority] = (openQueriesByPriority[q.priority] || 0) + 1;
    }

    const overdueQueries = openQueries.filter(
      (q) => q.slaDeadline && new Date(q.slaDeadline) < now
    ).length;

    const upcomingSlaDeadlines = openQueries
      .filter((q) => q.slaDeadline && new Date(q.slaDeadline) >= now && new Date(q.slaDeadline) <= sevenDaysLater)
      .sort((a, b) => new Date(a.slaDeadline) - new Date(b.slaDeadline))
      .slice(0, 10)
      .map((q) => ({ id: q.id, subject: q.subject, priority: q.priority, slaDeadline: q.slaDeadline }));

    return {
      assignedAudits,
      openQueriesByPriority,
      overdueQueries,
      upcomingSlaDeadlines,
      auditsNeedingReviewCount: reviewCount,
      responsesPendingReviewCount: pendingReviewResponses,
    };
  });
}

/**
 * Org dashboard — scoped to a specific organization.
 * @param {string} tenantId
 * @param {string} orgId
 * @returns {Promise<object>}
 */
export async function getOrgDashboard(tenantId, orgId) {
  return cached(`dashboard:org:${orgId}`, async () => {
    return withTenantTransaction(tenantId, async (transaction) => {
      const audits = await Audit.findAll({
        where: { organizationId: orgId, tenantId },
        include: [{ model: Organization, as: 'organization', attributes: ['name'] }],
        order: [['createdAt', 'DESC']],
        transaction,
      });

      const orgAudits = [];
      const sectionScoreMap = {};

      for (const audit of audits) {
        const responses = await AuditResponse.findAll({
          where: { auditId: audit.id, tenantId },
          include: [{
            model: FrameworkControl,
            as: 'control',
            attributes: ['riskWeight', 'sectionId'],
            include: [{ model: FrameworkSection, as: 'section', attributes: ['title'] }],
          }],
          transaction,
        });

        const total = responses.length;
        const answered = responses.filter((r) => r.status !== 'not_started').length;
        const progress = total ? Math.round((answered / total) * 100) : 0;
        const score = computeWeightedScore(responses);

        orgAudits.push({
          id: audit.id,
          title: audit.title,
          status: audit.status,
          progress,
          complianceScore: score,
          createdAt: audit.createdAt,
        });

        if (audit.status === 'completed' || audit.status === 'closed') {
          for (const r of responses) {
            if (r.status === 'not_applicable' || !r.control?.section) continue;
            const sTitle = r.control.section.title;
            if (!sectionScoreMap[sTitle]) sectionScoreMap[sTitle] = { compliant: 0, total: 0 };
            const w = r.control.riskWeight || 5;
            sectionScoreMap[sTitle].total += w;
            if (r.status === 'compliant') sectionScoreMap[sTitle].compliant += w;
            else if (r.status === 'partially_compliant') sectionScoreMap[sTitle].compliant += w * 0.5;
          }
        }
      }

      const complianceScoreBySection = Object.entries(sectionScoreMap).map(([section, data]) => ({
        section,
        score: data.total ? Math.round((data.compliant / data.total) * 10000) / 100 : 0,
      }));

      const queries = await Query.findAll({
        where: { tenantId },
        include: [{ model: Audit, as: 'audit', attributes: ['organizationId'], where: { organizationId: orgId } }],
        attributes: ['id', 'status', 'slaDeadline'],
        transaction,
      });

      const now = new Date();
      const openQueriesCount = queries.filter((q) => q.status === 'open' || q.status === 'escalated').length;
      const overdueQueriesCount = queries.filter(
        (q) => (q.status === 'open' || q.status === 'escalated') && q.slaDeadline && new Date(q.slaDeadline) < now
      ).length;

      const allResponses = [];
      for (const audit of audits) {
        if (audit.status === 'draft' || audit.status === 'completed' || audit.status === 'closed') continue;
        const responses = await AuditResponse.findAll({
          where: { auditId: audit.id, tenantId, status: { [Op.in]: ['not_started', 'in_progress'] } },
          attributes: ['id'],
          transaction,
        });
        allResponses.push(...responses);
      }
      const pendingResponsesCount = allResponses.length;

      let subOrgsSummary = null;
      const subOrgs = await Organization.findAll({
        where: { parentOrgId: orgId, tenantId, status: { [Op.ne]: 'deleted' } },
        attributes: ['id', 'name', 'status'],
        transaction,
      });

      if (subOrgs.length) {
        subOrgsSummary = [];
        for (const sub of subOrgs) {
          const latestAudit = await Audit.findOne({
            where: { organizationId: sub.id, tenantId, status: { [Op.in]: ['completed', 'closed'] } },
            order: [['createdAt', 'DESC']],
            transaction,
          });

          let latestScore = null;
          if (latestAudit) {
            const responses = await AuditResponse.findAll({
              where: { auditId: latestAudit.id, tenantId },
              include: [{ model: FrameworkControl, as: 'control', attributes: ['riskWeight'] }],
              transaction,
            });
            latestScore = computeWeightedScore(responses);
          }

          subOrgsSummary.push({ id: sub.id, name: sub.name, status: sub.status, latestAuditScore: latestScore });
        }
      }

      const complianceTrend = orgAudits
        .filter((a) => a.status === 'completed' || a.status === 'closed')
        .slice(0, 4)
        .reverse()
        .map((a) => ({ auditTitle: a.title, score: a.complianceScore, date: a.createdAt }));

      const remItems = await RemediationItem.findAll({
        where: { tenantId },
        attributes: ['status'],
        transaction,
      });
      const remediationProgress = { open: 0, in_progress: 0, resolved: 0, deferred: 0, total: remItems.length };
      for (const item of remItems) remediationProgress[item.status]++;

      return {
        orgAudits: orgAudits.slice(0, 20),
        complianceScoreBySection,
        openQueriesCount,
        overdueQueriesCount,
        pendingResponsesCount,
        subOrgsSummary,
        complianceTrend,
        remediationProgress,
      };
    });
  });
}
