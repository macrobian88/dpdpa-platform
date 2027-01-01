import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { Parser as Json2CsvParser } from 'json2csv';
import csvParser from 'csv-parser';
import Framework from '../models/Framework.js';
import FrameworkSection from '../models/FrameworkSection.js';
import FrameworkControl from '../models/FrameworkControl.js';
import ControlQuestion from '../models/ControlQuestion.js';
import { sequelize } from '../config/db.js';
import redis from '../config/redis.js';
import logger from '../utils/logger.js';

const CSV_FIELDS = [
  'section_title',
  'section_description',
  'section_is_sdf_only',
  'control_ref',
  'title',
  'description',
  'guidance',
  'legal_reference',
  'is_sdf_only',
  'response_type',
  'risk_weight',
];

const VALID_RESPONSE_TYPES = ['simple_status', 'detailed_questionnaire'];
const IMPORT_CACHE_TTL = 900; // 15 minutes

/**
 * GET /api/frameworks/:id/export
 * Stream CSV of all controls grouped by section.
 */
export async function exportFrameworkHandler(req, res) {
  const framework = await Framework.findByPk(req.params.id, {
    include: [{
      model: FrameworkSection,
      as: 'sections',
      include: [{
        model: FrameworkControl,
        as: 'controls',
      }],
    }],
    order: [
      [{ model: FrameworkSection, as: 'sections' }, 'displayOrder', 'ASC'],
      [{ model: FrameworkSection, as: 'sections' }, { model: FrameworkControl, as: 'controls' }, 'displayOrder', 'ASC'],
    ],
  });

  if (!framework) {
    return res.status(404).json({ error: 'Framework not found', code: 'FRAMEWORK_NOT_FOUND', correlationId: req.correlationId });
  }

  const rows = [];
  for (const section of framework.sections || []) {
    for (const ctrl of section.controls || []) {
      rows.push({
        section_title: section.title,
        section_description: section.description || '',
        section_is_sdf_only: section.isSdfOnly ? 'true' : 'false',
        control_ref: ctrl.controlRef || '',
        title: ctrl.title,
        description: ctrl.description || '',
        guidance: ctrl.guidance || '',
        legal_reference: ctrl.legalReference || '',
        is_sdf_only: ctrl.isSdfOnly ? 'true' : 'false',
        response_type: ctrl.responseType,
        risk_weight: String(ctrl.riskWeight ?? 5),
      });
    }
  }

  const parser = new Json2CsvParser({ fields: CSV_FIELDS });
  const csv = parser.parse(rows);

  const filename = `${framework.name.replace(/[^a-zA-Z0-9]/g, '_')}_v${framework.version}.csv`;
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
}

/**
 * GET /api/frameworks/:id/export-template
 * Download an empty CSV template with column headers.
 */
export async function exportTemplateHandler(req, res) {
  const framework = await Framework.findByPk(req.params.id);
  if (!framework) {
    return res.status(404).json({ error: 'Framework not found', code: 'FRAMEWORK_NOT_FOUND', correlationId: req.correlationId });
  }

  const parser = new Json2CsvParser({ fields: CSV_FIELDS });
  const csv = parser.parse([]);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="framework_import_template.csv"`);
  return res.send(csv);
}

/**
 * POST /api/frameworks/:id/import
 * Upload CSV, validate rows, store validated payload in Redis.
 * Returns validation result with import_id for confirmation.
 */
export async function importFrameworkHandler(req, res) {
  const framework = await Framework.findByPk(req.params.id);
  if (!framework) {
    return res.status(404).json({ error: 'Framework not found', code: 'FRAMEWORK_NOT_FOUND', correlationId: req.correlationId });
  }

  if (framework.status !== 'draft') {
    return res.status(409).json({ error: 'Can only import into draft frameworks', code: 'FRAMEWORK_NOT_DRAFT', correlationId: req.correlationId });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'CSV file is required', code: 'FILE_REQUIRED', correlationId: req.correlationId });
  }

  const rows = [];
  const errors = [];

  await new Promise((resolve, reject) => {
    const stream = Readable.from(req.file.buffer);
    let rowNum = 0;

    stream
      .pipe(csvParser())
      .on('data', (row) => {
        rowNum += 1;
        const rowErrors = validateRow(row, rowNum, rows);
        if (rowErrors.length) {
          errors.push(...rowErrors);
        }
        rows.push({ ...row, _row: rowNum });
      })
      .on('end', resolve)
      .on('error', reject);
  });

  // Check for duplicate control_refs within the file
  const refs = rows.filter((r) => r.control_ref).map((r) => r.control_ref);
  const seen = new Set();
  for (let i = 0; i < refs.length; i++) {
    if (seen.has(refs[i])) {
      errors.push({ row: rows.find((r) => r.control_ref === refs[i] && r._row > 1)?._row || i + 2, field: 'control_ref', message: `Duplicate control_ref "${refs[i]}" in CSV` });
    }
    seen.add(refs[i]);
  }

  const validCount = rows.length - errors.length;
  const importId = randomUUID();

  // Store validated payload in Redis for the confirm step
  if (errors.length === 0 && rows.length > 0) {
    const payload = rows.map(({ _row, ...rest }) => rest);
    await redis.set(
      `fw:import:${importId}`,
      JSON.stringify({ frameworkId: framework.id, userId: req.user.id, rows: payload }),
      'EX',
      IMPORT_CACHE_TTL,
    );
  }

  return res.json({
    data: {
      importId: errors.length === 0 && rows.length > 0 ? importId : null,
      totalRows: rows.length,
      validCount: errors.length === 0 ? rows.length : validCount,
      errorCount: errors.length,
      errors: errors.slice(0, 100),
    },
  });
}

/**
 * POST /api/frameworks/:id/import/confirm
 * Commit a previously validated import.
 */
export async function confirmImportHandler(req, res) {
  const { importId } = req.body;
  if (!importId) {
    return res.status(400).json({ error: 'importId is required', code: 'IMPORT_ID_REQUIRED', correlationId: req.correlationId });
  }

  const cached = await redis.get(`fw:import:${importId}`);
  if (!cached) {
    return res.status(410).json({ error: 'Import session expired or not found. Re-upload the CSV.', code: 'IMPORT_EXPIRED', correlationId: req.correlationId });
  }

  const { frameworkId, userId, rows } = JSON.parse(cached);

  if (frameworkId !== req.params.id) {
    return res.status(400).json({ error: 'Import does not match this framework', code: 'IMPORT_MISMATCH', correlationId: req.correlationId });
  }

  const framework = await Framework.findByPk(frameworkId);
  if (!framework || framework.status !== 'draft') {
    return res.status(409).json({ error: 'Framework is no longer in draft status', code: 'FRAMEWORK_NOT_DRAFT', correlationId: req.correlationId });
  }

  const result = await sequelize.transaction(async (transaction) => {
    // Group rows by section
    const sectionMap = new Map();
    for (const row of rows) {
      const key = row.section_title;
      if (!sectionMap.has(key)) {
        sectionMap.set(key, {
          title: row.section_title,
          description: row.section_description || '',
          isSdfOnly: row.section_is_sdf_only === 'true',
          controls: [],
        });
      }
      sectionMap.get(key).controls.push(row);
    }

    // Load existing sections for upsert matching
    const existingSections = await FrameworkSection.findAll({
      where: { frameworkId },
      include: [{ model: FrameworkControl, as: 'controls' }],
      transaction,
    });

    const sectionByTitle = new Map(existingSections.map((s) => [s.title, s]));

    let createdControls = 0;
    let updatedControls = 0;
    let createdSections = 0;
    let sectionOrder = existingSections.length;

    for (const [, sectionDef] of sectionMap) {
      let section = sectionByTitle.get(sectionDef.title);

      if (!section) {
        sectionOrder += 1;
        section = await FrameworkSection.create({
          frameworkId,
          title: sectionDef.title,
          description: sectionDef.description,
          isSdfOnly: sectionDef.isSdfOnly,
          displayOrder: sectionOrder,
        }, { transaction });
        createdSections += 1;
      }

      // Build a map of existing controls by ref for upsert
      const existingControls = section.controls || [];
      const controlByRef = new Map(existingControls.filter((c) => c.controlRef).map((c) => [c.controlRef, c]));

      let controlOrder = existingControls.length;

      for (const row of sectionDef.controls) {
        const controlData = {
          sectionId: section.id,
          controlRef: row.control_ref || null,
          title: row.title,
          description: row.description || null,
          guidance: row.guidance || null,
          legalReference: row.legal_reference || null,
          isSdfOnly: row.is_sdf_only === 'true',
          responseType: row.response_type || 'simple_status',
          riskWeight: parseInt(row.risk_weight, 10) || 5,
        };

        const existing = row.control_ref ? controlByRef.get(row.control_ref) : null;

        if (existing) {
          await existing.update(controlData, { transaction });
          updatedControls += 1;
        } else {
          controlOrder += 1;
          await FrameworkControl.create(
            { ...controlData, displayOrder: controlOrder },
            { transaction },
          );
          createdControls += 1;
        }
      }
    }

    return { createdSections, createdControls, updatedControls };
  });

  // Clean up Redis
  await redis.del(`fw:import:${importId}`);

  logger.info(`Framework ${frameworkId} import confirmed by user ${userId}: ${result.createdControls} created, ${result.updatedControls} updated`);

  return res.json({
    data: {
      ...result,
      message: `Import complete: ${result.createdSections} sections created, ${result.createdControls} controls created, ${result.updatedControls} controls updated.`,
    },
  });
}

/**
 * Validate a single CSV row.
 * @param {object} row
 * @param {number} rowNum
 * @param {object[]} priorRows
 * @returns {{ row: number, field: string, message: string }[]}
 */
function validateRow(row, rowNum, priorRows) {
  const errs = [];

  if (!row.section_title?.trim()) {
    errs.push({ row: rowNum, field: 'section_title', message: 'section_title is required' });
  }

  if (!row.title?.trim()) {
    errs.push({ row: rowNum, field: 'title', message: 'title is required' });
  }

  if (row.response_type && !VALID_RESPONSE_TYPES.includes(row.response_type)) {
    errs.push({ row: rowNum, field: 'response_type', message: `Invalid response_type "${row.response_type}". Must be: ${VALID_RESPONSE_TYPES.join(', ')}` });
  }

  if (row.risk_weight) {
    const w = parseInt(row.risk_weight, 10);
    if (Number.isNaN(w) || w < 1 || w > 10) {
      errs.push({ row: rowNum, field: 'risk_weight', message: 'risk_weight must be 1-10' });
    }
  }

  if (row.is_sdf_only && !['true', 'false', ''].includes(row.is_sdf_only)) {
    errs.push({ row: rowNum, field: 'is_sdf_only', message: 'is_sdf_only must be "true" or "false"' });
  }

  if (row.section_is_sdf_only && !['true', 'false', ''].includes(row.section_is_sdf_only)) {
    errs.push({ row: rowNum, field: 'section_is_sdf_only', message: 'section_is_sdf_only must be "true" or "false"' });
  }

  return errs;
}
