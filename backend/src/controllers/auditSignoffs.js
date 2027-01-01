import { Queue } from 'bullmq';
import { withTenantTransaction } from '../services/tenantContext.js';
import { createOtp, verifyOtp } from '../services/auth.js';
import { sendOtpEmail } from '../services/email.js';
import { sendOtpSms } from '../services/sms.js';
import AuditSignoff from '../models/AuditSignoff.js';
import AuditEvent from '../models/AuditEvent.js';
import User from '../models/User.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';

/**
 * Resolves the sign-off role for the current user based on their org role.
 * @param {object} req
 * @returns {'assessor'|'org_admin'|null}
 */
function resolveSignoffRole(req) {
  if (req.user.isPlatformAdmin || req.userOrgRole === 'assessment_executive') {
    return 'assessor';
  }
  if (req.userOrgRole === 'org_admin') {
    return 'org_admin';
  }
  return null;
}

/**
 * POST /api/audits/:auditId/signoff — initiate sign-off (sends OTP)
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function initiateSignoffHandler(req, res, next) {
  try {
    const audit = req.audit;

    if (audit.status !== 'completed') {
      return res.status(409).json({
        error: 'Audit must be in completed status to sign off',
        correlationId: req.correlationId,
      });
    }

    const signoffRole = resolveSignoffRole(req);
    if (!signoffRole) {
      return res.status(403).json({
        error: 'You do not have a sign-off role for this audit',
        correlationId: req.correlationId,
      });
    }

    const existing = await withTenantTransaction(req.tenantId, async (transaction) => {
      return AuditSignoff.findOne({
        where: { auditId: audit.id, role: signoffRole, otpVerified: true },
        transaction,
      });
    });

    if (existing) {
      return res.status(409).json({
        error: `${signoffRole} sign-off already completed`,
        correlationId: req.correlationId,
      });
    }

    const otp = await createOtp(req.user.id, 'email');

    const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
    await emailQueue.add('signoff-otp', {
      to: req.user.email,
      template: 'signoff-otp',
      data: {
        userName: req.user.name || req.user.email,
        auditTitle: audit.title,
        role: signoffRole,
        otp,
      },
    });

    if (req.user.phone) {
      try {
        await sendOtpSms(req.user.phone, otp);
      } catch { /* SMS is best-effort */ }
    }

    await withTenantTransaction(req.tenantId, async (transaction) => {
      await AuditSignoff.upsert({
        tenantId: req.tenantId,
        auditId: audit.id,
        userId: req.user.id,
        role: signoffRole,
        otpVerified: false,
        ipAddress: req.ip,
      }, {
        conflictFields: ['audit_id', 'role'],
        transaction,
      });
    });

    res.json({
      data: {
        role: signoffRole,
        message: `OTP sent to ${req.user.email}`,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/audits/:auditId/signoff/verify — verify OTP and record sign-off
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function verifySignoffHandler(req, res, next) {
  try {
    const audit = req.audit;
    const { otp } = req.body;

    if (audit.status !== 'completed') {
      return res.status(409).json({
        error: 'Audit must be in completed status to sign off',
        correlationId: req.correlationId,
      });
    }

    const signoffRole = resolveSignoffRole(req);
    if (!signoffRole) {
      return res.status(403).json({
        error: 'You do not have a sign-off role for this audit',
        correlationId: req.correlationId,
      });
    }

    const otpTokenId = await verifyOtp(req.user.id, otp);
    if (!otpTokenId) {
      return res.status(401).json({
        error: 'Invalid or expired OTP',
        correlationId: req.correlationId,
      });
    }

    const signoff = await withTenantTransaction(req.tenantId, async (transaction) => {
      const [record] = await AuditSignoff.upsert({
        tenantId: req.tenantId,
        auditId: audit.id,
        userId: req.user.id,
        role: signoffRole,
        signedAt: new Date(),
        ipAddress: req.ip,
        otpVerified: true,
      }, {
        conflictFields: ['audit_id', 'role'],
        transaction,
      });

      await AuditEvent.create({
        tenantId: req.tenantId,
        auditId: audit.id,
        eventType: 'signoff_completed',
        description: `${signoffRole} sign-off completed by ${req.user.name || req.user.email}`,
        metadata: { role: signoffRole, userId: req.user.id, ipAddress: req.ip },
        createdBy: req.user.id,
      }, { transaction });

      return record;
    });

    res.json({ data: signoff });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/audits/:auditId/signoffs — list sign-offs for the audit
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function listSignoffsHandler(req, res, next) {
  try {
    const signoffs = await withTenantTransaction(req.tenantId, async (transaction) => {
      return AuditSignoff.findAll({
        where: { auditId: req.audit.id },
        include: [
          { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
        ],
        order: [['createdAt', 'ASC']],
        transaction,
      });
    });

    res.json({ data: signoffs });
  } catch (err) {
    next(err);
  }
}
