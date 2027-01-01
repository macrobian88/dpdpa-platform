import { v4 as uuidv4 } from 'uuid';
import { Op } from 'sequelize';
import { Queue } from 'bullmq';
import { withTenantTransaction } from '../services/tenantContext.js';
import AuditResponse from '../models/AuditResponse.js';
import AuditResponseAnswer from '../models/AuditResponseAnswer.js';
import AuditEvidence from '../models/AuditEvidence.js';
import AuditEvent from '../models/AuditEvent.js';
import FrameworkControl from '../models/FrameworkControl.js';
import { uploadToS3 } from '../utils/s3.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

const EVIDENCE_MAX_SIZE = 25 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

/**
 * PATCH /api/audits/:auditId/responses/:responseId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function updateResponseHandler(req, res, next) {
  try {
    const { status, notes } = req.body;
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      const response = await AuditResponse.findByPk(req.params.responseId, { transaction, lock: true });
      if (!response) throw Object.assign(new Error('Response not found'), { statusCode: 404 });

      const updates = {};
      if (status !== undefined) updates.status = status;
      if (notes !== undefined) updates.notes = notes;
      updates.respondedBy = req.user.id;

      await response.update(updates, { transaction });
      return response;
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/audits/:auditId/responses/:responseId/answers
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function saveAnswersHandler(req, res, next) {
  try {
    const { answers } = req.body;
    const responseId = req.params.responseId;

    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      const saved = [];
      for (const ans of answers) {
        const [answer, created] = await AuditResponseAnswer.findOrCreate({
          where: {
            auditResponseId: responseId,
            questionId: ans.questionId,
          },
          defaults: {
            tenantId: req.tenantId,
            auditResponseId: responseId,
            questionId: ans.questionId,
            answerText: ans.answerText || null,
            answerJson: ans.answerJson || null,
          },
          transaction,
        });

        if (!created) {
          await answer.update({
            answerText: ans.answerText || null,
            answerJson: ans.answerJson || null,
          }, { transaction });
        }

        saved.push(answer);
      }

      return saved;
    });

    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/audits/:auditId/responses/:responseId/evidence
 * Quarantine-and-release workflow: uploads to quarantine, enqueues virus scan.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function uploadEvidenceHandler(req, res, next) {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'No file uploaded', correlationId: req.correlationId });
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return res.status(400).json({ error: `File type ${file.mimetype} is not allowed`, correlationId: req.correlationId });
    }

    if (file.size > EVIDENCE_MAX_SIZE) {
      return res.status(400).json({ error: `File exceeds 25MB limit`, correlationId: req.correlationId });
    }

    const responseId = req.params.responseId;
    const uploadId = uuidv4();

    const evidence = await withTenantTransaction(req.tenantId, async (transaction) => {
      const existing = await AuditEvidence.findOne({
        where: { auditResponseId: responseId, fileName: file.originalname },
        order: [['version', 'DESC']],
        transaction,
      });
      const version = existing ? existing.version + 1 : 1;
      const previousVersionId = existing ? existing.id : null;

      const quarantinePath = `tenants/${req.tenantId}/quarantine/${uploadId}/${file.originalname}`;
      await uploadToS3({ buffer: file.buffer, key: quarantinePath, contentType: file.mimetype });

      return AuditEvidence.create({
        tenantId: req.tenantId,
        auditResponseId: responseId,
        fileName: file.originalname,
        filePath: quarantinePath,
        fileSize: file.size,
        mimeType: file.mimetype,
        version,
        previousVersionId,
        scanStatus: 'scanning',
        quarantinePath,
        permanentPath: null,
        uploadedBy: req.user.id,
      }, { transaction });
    });

    const virusScanQueue = new Queue(QUEUES.VIRUS_SCAN, { connection: redis });
    await virusScanQueue.add(`scan-${evidence.id}`, {
      evidenceId: evidence.id,
      tenantId: req.tenantId,
      auditId: req.audit.id,
      quarantinePath: evidence.quarantinePath,
      fileName: file.originalname,
    }, { jobId: `scan-${evidence.id}` });

    res.status(201).json({ data: {
      id: evidence.id,
      fileName: evidence.fileName,
      fileSize: evidence.fileSize,
      version: evidence.version,
      scanStatus: evidence.scanStatus,
      previousVersionId: evidence.previousVersionId,
    } });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/audits/:auditId/evidence/:evidenceId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function deleteEvidenceHandler(req, res, next) {
  try {
    await withTenantTransaction(req.tenantId, async (transaction) => {
      const evidence = await AuditEvidence.findByPk(req.params.evidenceId, { transaction });
      if (!evidence) {
        throw Object.assign(new Error('Evidence not found'), { statusCode: 404 });
      }
      await evidence.destroy({ transaction });
    });

    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/audits/:auditId/responses/:responseId/submit
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function submitResponseHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      const response = await AuditResponse.findByPk(req.params.responseId, { transaction, lock: true });
      if (!response) throw Object.assign(new Error('Response not found'), { statusCode: 404 });

      if (response.status === 'not_started') {
        throw Object.assign(new Error('Cannot submit a response that has not been started'), { statusCode: 409 });
      }

      await response.update({
        reviewStatus: 'pending',
        isLocked: true,
        lockedAt: new Date(),
      }, { transaction });

      await AuditEvent.create({
        tenantId: req.tenantId,
        auditId: req.audit.id,
        eventType: 'response_submitted',
        description: `Response for control ${response.controlId} submitted for review`,
        metadata: { responseId: response.id, controlId: response.controlId },
        createdBy: req.user.id,
      }, { transaction });

      return response;
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * Applies review logic to a single response within a transaction.
 * @param {object} params
 * @returns {Promise<object>}
 */
async function applyReview({ responseId, tenantId, auditId, reviewStatus, reviewNotes, reviewerId, transaction }) {
  const response = await AuditResponse.findByPk(responseId, {
    include: [{ model: FrameworkControl, as: 'control', attributes: ['controlRef', 'title'] }],
    transaction,
    lock: true,
  });
  if (!response) throw Object.assign(new Error(`Response ${responseId} not found`), { statusCode: 404 });
  if (response.auditId !== auditId) throw Object.assign(new Error('Response does not belong to this audit'), { statusCode: 403 });

  if (response.reviewStatus !== 'pending') {
    throw Object.assign(new Error(`Response ${responseId} is not pending review`), { statusCode: 409 });
  }

  const controlRef = response.control?.controlRef || response.controlId;

  if (reviewStatus === 'accepted') {
    await response.update({
      reviewStatus: 'accepted',
      reviewNotes: reviewNotes || null,
      reviewedBy: reviewerId,
      isLocked: true,
      lockedAt: new Date(),
    }, { transaction });

    await AuditEvent.create({
      tenantId,
      auditId,
      eventType: 'response_accepted',
      description: `Control ${controlRef} accepted by assessor`,
      metadata: { responseId, controlRef, reviewerId },
      createdBy: reviewerId,
    }, { transaction });
  } else {
    await response.update({
      reviewStatus: 'rejected',
      reviewNotes: reviewNotes || null,
      reviewedBy: reviewerId,
      isLocked: false,
    }, { transaction });

    await AuditEvent.create({
      tenantId,
      auditId,
      eventType: 'response_rejected',
      description: `Control ${controlRef} rejected by assessor: ${reviewNotes || '(no notes)'}`,
      metadata: { responseId, controlRef, reviewerId, reviewNotes },
      createdBy: reviewerId,
    }, { transaction });
  }

  return response;
}

/**
 * PATCH /api/audits/:auditId/responses/:responseId/review
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function reviewResponseHandler(req, res, next) {
  try {
    const { reviewStatus, reviewNotes } = req.body;
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      return applyReview({
        responseId: req.params.responseId,
        tenantId: req.tenantId,
        auditId: req.audit.id,
        reviewStatus,
        reviewNotes,
        reviewerId: req.user.id,
        transaction,
      });
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/audits/:auditId/bulk-review
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function bulkReviewHandler(req, res, next) {
  try {
    const { responseIds, reviewStatus, reviewNotes } = req.body;
    const results = await withTenantTransaction(req.tenantId, async (transaction) => {
      const outcomes = [];
      for (const responseId of responseIds) {
        try {
          await applyReview({
            responseId,
            tenantId: req.tenantId,
            auditId: req.audit.id,
            reviewStatus,
            reviewNotes,
            reviewerId: req.user.id,
            transaction,
          });
          outcomes.push({ responseId, status: 'success' });
        } catch (err) {
          outcomes.push({ responseId, status: 'error', error: err.message });
        }
      }
      return outcomes;
    });

    const hasErrors = results.some((r) => r.status === 'error');
    res.status(hasErrors ? 207 : 200).json({ data: results });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/audits/:auditId/responses/:responseId/unlock
 * Assessor unlocks a previously accepted response so org users can edit it again.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function unlockResponseHandler(req, res, next) {
  try {
    const { reason } = req.body;
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      const response = await AuditResponse.findByPk(req.params.responseId, {
        include: [{ model: FrameworkControl, as: 'control', attributes: ['controlRef', 'title'] }],
        transaction,
        lock: true,
      });
      if (!response) throw Object.assign(new Error('Response not found'), { statusCode: 404 });
      if (response.auditId !== req.audit.id) throw Object.assign(new Error('Response does not belong to this audit'), { statusCode: 403 });

      if (!response.isLocked) {
        throw Object.assign(new Error('Response is not locked'), { statusCode: 409 });
      }

      await response.update({
        isLocked: false,
        lockedAt: null,
        reviewStatus: null,
        reviewNotes: null,
      }, { transaction });

      const controlRef = response.control?.controlRef || response.controlId;

      await AuditEvent.create({
        tenantId: req.tenantId,
        auditId: req.audit.id,
        eventType: 'response_unlocked',
        description: `Control ${controlRef} unlocked by assessor: ${reason}`,
        metadata: { responseId: response.id, controlRef, reason, unlockedBy: req.user.id },
        createdBy: req.user.id,
      }, { transaction });

      return response;
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}
