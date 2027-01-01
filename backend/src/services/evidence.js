import { Op } from 'sequelize';
import AuditEvidence from '../models/AuditEvidence.js';
import AuditResponse from '../models/AuditResponse.js';
import User from '../models/User.js';

const DEFAULT_STALE_MONTHS = 6;

/**
 * Lists evidence for an audit with optional filters.
 * Marks each evidence as stale if older than the configured threshold.
 * @param {string} auditId
 * @param {object} opts
 * @param {string} [opts.sectionId] - Filter by section (via audit_response.section_id)
 * @param {string} [opts.scanStatus] - Filter by scan status
 * @param {boolean} [opts.isStale] - Filter by stale flag
 * @param {number} [opts.staleThresholdMonths] - Configurable per-org threshold
 * @param {import('sequelize').Transaction} transaction
 * @returns {Promise<Array>}
 */
export async function listAuditEvidence(auditId, { sectionId, scanStatus, isStale, staleThresholdMonths }, transaction) {
  const threshold = staleThresholdMonths || DEFAULT_STALE_MONTHS;
  const staleDate = new Date();
  staleDate.setMonth(staleDate.getMonth() - threshold);

  const responseWhere = { auditId };
  if (sectionId) responseWhere.sectionId = sectionId;

  const evidenceWhere = {};
  if (scanStatus) evidenceWhere.scanStatus = scanStatus;

  const rows = await AuditEvidence.findAll({
    where: evidenceWhere,
    include: [
      {
        model: AuditResponse,
        as: 'response',
        attributes: ['id', 'sectionId', 'controlId'],
        where: responseWhere,
        required: true,
      },
      { model: User, as: 'uploader', attributes: ['id', 'email', 'fullName'] },
    ],
    order: [['createdAt', 'DESC']],
    transaction,
  });

  const results = rows.map((e) => {
    const plain = e.toJSON();
    plain.isStale = new Date(plain.createdAt) < staleDate;
    return plain;
  });

  if (isStale !== undefined) {
    const wantStale = isStale === true || isStale === 'true';
    return results.filter((r) => r.isStale === wantStale);
  }

  return results;
}

/**
 * Gets all versions of a specific evidence file.
 * @param {string} evidenceId
 * @param {import('sequelize').Transaction} transaction
 * @returns {Promise<Array>}
 */
export async function getEvidenceVersions(evidenceId, transaction) {
  const evidence = await AuditEvidence.findByPk(evidenceId, { transaction });
  if (!evidence) return null;

  const allVersions = await AuditEvidence.findAll({
    where: {
      auditResponseId: evidence.auditResponseId,
      fileName: evidence.fileName,
    },
    include: [
      { model: User, as: 'uploader', attributes: ['id', 'email', 'fullName'] },
    ],
    order: [['version', 'DESC']],
    transaction,
  });

  return allVersions;
}

/**
 * Gets a single evidence record if it's clean for preview/download.
 * @param {string} evidenceId
 * @param {import('sequelize').Transaction} transaction
 * @returns {Promise<{evidence: object|null, error: string|null}>}
 */
export async function getCleanEvidence(evidenceId, transaction) {
  const evidence = await AuditEvidence.findByPk(evidenceId, { transaction });
  if (!evidence) return { evidence: null, error: 'Evidence not found' };
  if (evidence.scanStatus !== 'clean') return { evidence: null, error: 'File is pending scan' };
  return { evidence, error: null };
}

/**
 * Gets all clean evidence for a zip download.
 * @param {string} auditId
 * @param {string} [sectionId]
 * @param {import('sequelize').Transaction} transaction
 * @returns {Promise<Array>}
 */
export async function getCleanEvidenceForDownload(auditId, sectionId, transaction) {
  const responseWhere = { auditId };
  if (sectionId) responseWhere.sectionId = sectionId;

  return AuditEvidence.findAll({
    where: { scanStatus: 'clean' },
    include: [{
      model: AuditResponse,
      as: 'response',
      attributes: ['id', 'sectionId', 'controlId'],
      where: responseWhere,
      required: true,
    }],
    transaction,
  });
}
