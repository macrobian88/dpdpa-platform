import { Queue } from 'bullmq';
import { withTenantTransaction } from '../services/tenantContext.js';
import AuditSectionDelegate from '../models/AuditSectionDelegate.js';
import AuditEvent from '../models/AuditEvent.js';
import FrameworkSection from '../models/FrameworkSection.js';
import User from '../models/User.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';

/**
 * POST /api/audits/:auditId/delegates
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function createDelegatesHandler(req, res, next) {
  try {
    const { userId, sectionIds } = req.body;
    const auditId = req.audit.id;
    const tenantId = req.tenantId;

    const delegateUser = await User.findByPk(userId, { attributes: ['id', 'name', 'email'] });
    if (!delegateUser) {
      return res.status(404).json({ error: 'User not found', correlationId: req.correlationId });
    }

    const result = await withTenantTransaction(tenantId, async (transaction) => {
      const created = [];
      const skipped = [];

      for (const sectionId of sectionIds) {
        const existing = await AuditSectionDelegate.findOne({
          where: { auditId, sectionId, userId },
          transaction,
        });

        if (existing) {
          skipped.push(sectionId);
          continue;
        }

        const delegate = await AuditSectionDelegate.create({
          tenantId,
          auditId,
          sectionId,
          userId,
          createdBy: req.user.id,
        }, { transaction });

        created.push(delegate);
      }

      if (created.length) {
        await AuditEvent.create({
          tenantId,
          auditId,
          eventType: 'delegate_assigned',
          description: `${delegateUser.name || delegateUser.email} delegated to ${created.length} section(s)`,
          metadata: { userId, sectionIds: created.map((d) => d.sectionId) },
          createdBy: req.user.id,
        }, { transaction });
      }

      return { created, skipped };
    });

    if (result.created.length) {
      const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
      await emailQueue.add('delegation-notification', {
        to: delegateUser.email,
        template: 'audit-delegation',
        data: {
          userName: delegateUser.name || delegateUser.email,
          auditTitle: req.audit.title,
          sectionCount: result.created.length,
        },
      });
    }

    res.status(201).json({
      data: {
        created: result.created.length,
        skipped: result.skipped.length,
        delegates: result.created,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/audits/:auditId/delegates
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function listDelegatesHandler(req, res, next) {
  try {
    const delegates = await withTenantTransaction(req.tenantId, async (transaction) => {
      return AuditSectionDelegate.findAll({
        where: { auditId: req.audit.id },
        include: [
          { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
          { model: FrameworkSection, as: 'section', attributes: ['id', 'title', 'displayOrder'] },
          { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
        ],
        order: [['createdAt', 'ASC']],
        transaction,
      });
    });

    res.json({ data: delegates });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/audits/:auditId/delegates/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function removeDelegateHandler(req, res, next) {
  try {
    await withTenantTransaction(req.tenantId, async (transaction) => {
      const delegate = await AuditSectionDelegate.findByPk(req.params.id, {
        include: [
          { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
          { model: FrameworkSection, as: 'section', attributes: ['id', 'title'] },
        ],
        transaction,
      });

      if (!delegate || delegate.auditId !== req.audit.id) {
        throw Object.assign(new Error('Delegation not found'), { statusCode: 404 });
      }

      await delegate.destroy({ transaction });

      await AuditEvent.create({
        tenantId: req.tenantId,
        auditId: req.audit.id,
        eventType: 'delegate_removed',
        description: `${delegate.user?.name || delegate.user?.email} removed from section "${delegate.section?.title}"`,
        metadata: { userId: delegate.userId, sectionId: delegate.sectionId },
        createdBy: req.user.id,
      }, { transaction });
    });

    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
