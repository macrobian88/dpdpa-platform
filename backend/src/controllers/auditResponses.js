import { v4 as uuidv4 } from 'uuid';
import { withTenantTransaction } from '../services/tenantContext.js';
import AuditResponse from '../models/AuditResponse.js';
import AuditResponseAnswer from '../models/AuditResponseAnswer.js';
import AuditEvidence from '../models/AuditEvidence.js';
import AuditEvent from '../models/AuditEvent.js';
import { uploadToS3 } from '../utils/s3.js';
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

    const evidence = await withTenantTransaction(req.tenantId, async (transaction) => {
      const existing = await AuditEvidence.findOne({
        where: { auditResponseId: responseId, fileName: file.originalname },
        order: [['version', 'DESC']],
        transaction,
      });
      const version = existing ? existing.version + 1 : 1;

      const s3Key = `evidence/${req.tenantId}/${req.audit.id}/${responseId}/${uuidv4()}-${file.originalname}`;
      await uploadToS3({ buffer: file.buffer, key: s3Key, contentType: file.mimetype });

      return AuditEvidence.create({
        tenantId: req.tenantId,
        auditResponseId: responseId,
        fileName: file.originalname,
        filePath: s3Key,
        fileSize: file.size,
        mimeType: file.mimetype,
        version,
        uploadedBy: req.user.id,
      }, { transaction });
    });

    res.status(201).json({ data: {
      id: evidence.id,
      fileName: evidence.fileName,
      filePath: evidence.filePath,
      fileSize: evidence.fileSize,
      version: evidence.version,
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
