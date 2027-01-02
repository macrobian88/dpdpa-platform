import { Op, fn, col, literal } from 'sequelize';
import { Queue } from 'bullmq';
import { withTenantTransaction } from '../services/tenantContext.js';
import Query from '../models/Query.js';
import QueryMessage from '../models/QueryMessage.js';
import QueryAttachment from '../models/QueryAttachment.js';
import Notification from '../models/Notification.js';
import AuditEvent from '../models/AuditEvent.js';
import UserMembership from '../models/UserMembership.js';
import User from '../models/User.js';
import redis from '../config/redis.js';
import { QUEUES, PAGINATION } from '../config/constants.js';
import logger from '../utils/logger.js';

const SLA_HOURS = { high: 24, medium: 48, low: 72 };

/**
 * Generates a unique query reference like Q-20270101-001.
 * @param {object} transaction
 * @returns {Promise<string>}
 */
async function generateQueryRef(transaction) {
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `Q-${today}-`;

  const latest = await Query.findOne({
    where: { queryRef: { [Op.like]: `${prefix}%` } },
    order: [['queryRef', 'DESC']],
    attributes: ['queryRef'],
    transaction,
  });

  const seq = latest ? parseInt(latest.queryRef.split('-').pop(), 10) + 1 : 1;
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

/**
 * POST /api/audits/:auditId/queries — raise a new query
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function createQueryHandler(req, res, next) {
  try {
    const audit = req.audit;
    const { subject, description, priority, controlId } = req.body;
    const slaHours = SLA_HOURS[priority] || SLA_HOURS.medium;
    const slaDeadline = new Date(Date.now() + slaHours * 3600_000);

    const query = await withTenantTransaction(req.tenantId, async (transaction) => {
      const queryRef = await generateQueryRef(transaction);

      const record = await Query.create({
        tenantId: req.tenantId,
        queryRef,
        auditId: audit.id,
        controlId: controlId || null,
        raisedBy: req.user.id,
        subject,
        description,
        priority,
        slaDeadline,
        status: 'open',
      }, { transaction });

      await AuditEvent.create({
        tenantId: req.tenantId,
        auditId: audit.id,
        eventType: 'query_raised',
        description: `Query ${queryRef} raised: ${subject}`,
        metadata: { queryId: record.id, queryRef, priority },
        createdBy: req.user.id,
      }, { transaction });

      return record;
    });

    notifyOrgUsers(req.tenantId, audit, query, req.user).catch((err) =>
      logger.error('Failed to send query notifications', err)
    );

    res.status(201).json({ data: query });
  } catch (err) {
    next(err);
  }
}

/**
 * Sends in-app + email notifications to all org users for a new query.
 * @param {string} tenantId
 * @param {object} audit
 * @param {object} query
 * @param {object} raisedByUser
 */
async function notifyOrgUsers(tenantId, audit, query, raisedByUser) {
  const memberships = await UserMembership.findAll({
    where: { organizationId: audit.organization_id },
    include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
  });

  const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });

  await withTenantTransaction(tenantId, async (transaction) => {
    for (const m of memberships) {
      if (m.user.id === raisedByUser.id) continue;

      await Notification.create({
        tenantId,
        userId: m.user.id,
        type: 'query_raised',
        title: `New Query: ${query.subject}`,
        message: `${raisedByUser.name || raisedByUser.email} raised ${query.queryRef} (${query.priority} priority) on audit "${audit.title}"`,
        referenceType: 'query',
        referenceId: query.id,
      }, { transaction });
    }
  });

  for (const m of memberships) {
    if (m.user.id === raisedByUser.id) continue;
    await emailQueue.add('query-notification', {
      to: m.user.email,
      subject: `[${query.queryRef}] New Query: ${query.subject}`,
      html: `<p>${raisedByUser.name || raisedByUser.email} raised a ${query.priority}-priority query on audit "${audit.title}".</p><p><strong>Subject:</strong> ${query.subject}</p><p>${query.description}</p>`,
    });
  }
}

/**
 * GET /api/queries — list all queries (platform-wide for admin, membership-scoped for others).
 */
export async function listAllQueriesHandler(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.priority) where.priority = req.query.priority;

    const include = [
      { model: User, as: 'raisedByUser', attributes: ['id', 'name', 'email'] },
    ];

    if (!req.user.isPlatformAdmin) {
      const orgIds = (req.user.memberships || []).map((m) => m.orgId);
      const Audit = (await import('../models/Audit.js')).default;
      include.push({
        model: Audit,
        as: 'audit',
        attributes: ['id', 'title', 'organizationId'],
        where: { organizationId: orgIds },
        required: true,
      });
    } else {
      const Audit = (await import('../models/Audit.js')).default;
      include.push({
        model: Audit,
        as: 'audit',
        attributes: ['id', 'title', 'organizationId'],
      });
    }

    const { count, rows } = await Query.findAndCountAll({
      where,
      include,
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      distinct: true,
    });

    res.json({
      data: rows,
      meta: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/audits/:auditId/queries — list queries (with filters + pagination)
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function listQueriesHandler(req, res, next) {
  try {
    const { status, priority, overdue, page = PAGINATION.DEFAULT_PAGE, limit = PAGINATION.DEFAULT_LIMIT } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || PAGINATION.DEFAULT_LIMIT), PAGINATION.MAX_LIMIT);
    const offset = (pageNum - 1) * limitNum;

    const where = { auditId: req.audit.id };
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (overdue === 'true') {
      where.slaDeadline = { [Op.lt]: new Date() };
      where.status = { [Op.in]: ['open', 'escalated'] };
      where.slaRemainingSeconds = null;
    }

    const { count, rows } = await withTenantTransaction(req.tenantId, async (transaction) => {
      return Query.findAndCountAll({
        where,
        include: [
          { model: User, as: 'raisedByUser', attributes: ['id', 'name', 'email'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: limitNum,
        offset,
        transaction,
      });
    });

    res.json({
      data: rows,
      meta: {
        total: count,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(count / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/queries/:id — query detail with messages and attachments
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function getQueryDetailHandler(req, res, next) {
  try {
    const query = await withTenantTransaction(req.tenantId, async (transaction) => {
      return Query.findByPk(req.params.id, {
        include: [
          { model: User, as: 'raisedByUser', attributes: ['id', 'name', 'email'] },
          { model: User, as: 'closedByUser', attributes: ['id', 'name', 'email'] },
          {
            model: QueryMessage,
            as: 'messages',
            include: [
              { model: User, as: 'sender', attributes: ['id', 'name', 'email'] },
              { model: QueryAttachment, as: 'attachments' },
            ],
            order: [['createdAt', 'ASC']],
          },
        ],
        transaction,
      });
    });

    if (!query) {
      return res.status(404).json({
        error: 'Query not found',
        correlationId: req.correlationId,
      });
    }

    res.json({ data: query });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/queries/:id/messages — add a message to a query
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function addMessageHandler(req, res, next) {
  try {
    const { message } = req.body;
    const isAssessor = req.user.isPlatformAdmin || req.userOrgRole === 'assessment_executive';
    const isOrgUser = ['org_admin', 'org_executive_rw', 'org_executive_ro'].includes(req.userOrgRole);

    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      const query = await Query.findByPk(req.params.id, { transaction });
      if (!query) return null;

      if (query.status === 'closed') {
        return { error: 'Cannot message a closed query', status: 409 };
      }

      const msg = await QueryMessage.create({
        tenantId: req.tenantId,
        queryId: query.id,
        senderId: req.user.id,
        message,
      }, { transaction });

      if (isOrgUser && query.status === 'open') {
        await query.update({ status: 'responded' }, { transaction });
      } else if (isAssessor && query.status === 'responded') {
        await query.update({ status: 'under_review' }, { transaction });
      }

      return { msg, query };
    });

    if (!result) {
      return res.status(404).json({
        error: 'Query not found',
        correlationId: req.correlationId,
      });
    }
    if (result.error) {
      return res.status(result.status).json({
        error: result.error,
        correlationId: req.correlationId,
      });
    }

    res.status(201).json({ data: result.msg });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/queries/:id/close — close a query
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function closeQueryHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      const query = await Query.findByPk(req.params.id, { transaction });
      if (!query) return null;

      if (query.status === 'closed') {
        return { error: 'Query is already closed', status: 409 };
      }

      await query.update({
        status: 'closed',
        closedBy: req.user.id,
        closedAt: new Date(),
      }, { transaction });

      await AuditEvent.create({
        tenantId: req.tenantId,
        auditId: query.auditId,
        eventType: 'query_closed',
        description: `Query ${query.queryRef} closed by ${req.user.name || req.user.email}`,
        metadata: { queryId: query.id, queryRef: query.queryRef },
        createdBy: req.user.id,
      }, { transaction });

      return { query };
    });

    if (!result) {
      return res.status(404).json({
        error: 'Query not found',
        correlationId: req.correlationId,
      });
    }
    if (result.error) {
      return res.status(result.status).json({
        error: result.error,
        correlationId: req.correlationId,
      });
    }

    res.json({ data: result.query });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/queries/:id/escalate — manually escalate a query
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function escalateQueryHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      const query = await Query.findByPk(req.params.id, { transaction });
      if (!query) return null;

      if (query.status === 'closed') {
        return { error: 'Cannot escalate a closed query', status: 409 };
      }

      const newLevel = query.escalationLevel + 1;
      const newStatus = newLevel >= 2 ? 'escalated' : query.status;

      await query.update({
        escalationLevel: newLevel,
        status: newStatus,
      }, { transaction });

      await AuditEvent.create({
        tenantId: req.tenantId,
        auditId: query.auditId,
        eventType: 'query_escalated',
        description: `Query ${query.queryRef} escalated to level ${newLevel}`,
        metadata: { queryId: query.id, queryRef: query.queryRef, escalationLevel: newLevel },
        createdBy: req.user.id,
      }, { transaction });

      return { query };
    });

    if (!result) {
      return res.status(404).json({
        error: 'Query not found',
        correlationId: req.correlationId,
      });
    }
    if (result.error) {
      return res.status(result.status).json({
        error: result.error,
        correlationId: req.correlationId,
      });
    }

    res.json({ data: result.query });
  } catch (err) {
    next(err);
  }
}
