import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { withTenantTransaction } from '../services/tenantContext.js';
import {
  listPlatformTemplates,
  getPlatformTemplate,
  createPlatformTemplate,
  updatePlatformTemplate,
  deletePlatformTemplate,
  listTenantTemplates,
  getTenantTemplate,
  createTenantTemplate,
  updateTenantTemplate,
  deleteTenantTemplate,
  getTemplatesForControl,
} from '../services/evidenceTemplates.js';
import { uploadToS3, getPresignedUrl } from '../utils/s3.js';
import PlatformEvidenceTemplate from '../models/PlatformEvidenceTemplate.js';
import TenantEvidenceTemplate from '../models/TenantEvidenceTemplate.js';
import logger from '../utils/logger.js';

// --- Platform template handlers ---

export async function listPlatformHandler(req, res, next) {
  try {
    const templates = await listPlatformTemplates({ isActive: req.query.is_active });
    res.json({ data: templates });
  } catch (err) { next(err); }
}

export async function getPlatformHandler(req, res, next) {
  try {
    const template = await getPlatformTemplate(req.params.id);
    if (!template) return res.status(404).json({ error: 'Template not found' });
    res.json({ data: template });
  } catch (err) { next(err); }
}

export async function createPlatformHandler(req, res, next) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded' });

    const s3Key = `templates/platform/${uuidv4()}/${file.originalname}`;
    await uploadToS3({ buffer: file.buffer, key: s3Key, contentType: file.mimetype });

    const template = await createPlatformTemplate({
      controlId: req.body.control_id || null,
      name: req.body.name,
      description: req.body.description || null,
      filePath: s3Key,
      fileName: file.originalname,
      createdBy: req.user.id,
    });

    res.status(201).json({ data: template });
  } catch (err) { next(err); }
}

export async function updatePlatformHandler(req, res, next) {
  try {
    const updates = {};
    if (req.body.control_id !== undefined) updates.controlId = req.body.control_id;
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.description !== undefined) updates.description = req.body.description;
    if (req.body.is_active !== undefined) updates.isActive = req.body.is_active;

    const template = await updatePlatformTemplate(req.params.id, updates);
    if (!template) return res.status(404).json({ error: 'Template not found' });
    res.json({ data: template });
  } catch (err) { next(err); }
}

export async function deletePlatformHandler(req, res, next) {
  try {
    const deleted = await deletePlatformTemplate(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Template not found' });
    res.status(204).end();
  } catch (err) { next(err); }
}

// --- Tenant template handlers ---

export async function listTenantHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      return listTenantTemplates({ isActive: req.query.is_active }, transaction);
    });
    res.json({ data: result });
  } catch (err) { next(err); }
}

export async function getTenantHandler(req, res, next) {
  try {
    const template = await withTenantTransaction(req.tenantId, async (transaction) => {
      return getTenantTemplate(req.params.id, transaction);
    });
    if (!template) return res.status(404).json({ error: 'Template not found' });
    res.json({ data: template });
  } catch (err) { next(err); }
}

export async function createTenantHandler(req, res, next) {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded' });

    const s3Key = `templates/tenants/${req.tenantId}/${uuidv4()}/${file.originalname}`;
    await uploadToS3({ buffer: file.buffer, key: s3Key, contentType: file.mimetype });

    const template = await withTenantTransaction(req.tenantId, async (transaction) => {
      return createTenantTemplate({
        tenantId: req.tenantId,
        controlId: req.body.control_id || null,
        name: req.body.name,
        description: req.body.description || null,
        filePath: s3Key,
        fileName: file.originalname,
        createdBy: req.user.id,
      }, transaction);
    });

    res.status(201).json({ data: template });
  } catch (err) { next(err); }
}

export async function updateTenantHandler(req, res, next) {
  try {
    const updates = {};
    if (req.body.control_id !== undefined) updates.controlId = req.body.control_id;
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.description !== undefined) updates.description = req.body.description;
    if (req.body.is_active !== undefined) updates.isActive = req.body.is_active;

    const template = await withTenantTransaction(req.tenantId, async (transaction) => {
      return updateTenantTemplate(req.params.id, updates, transaction);
    });
    if (!template) return res.status(404).json({ error: 'Template not found' });
    res.json({ data: template });
  } catch (err) { next(err); }
}

export async function deleteTenantHandler(req, res, next) {
  try {
    const deleted = await withTenantTransaction(req.tenantId, async (transaction) => {
      return deleteTenantTemplate(req.params.id, transaction);
    });
    if (!deleted) return res.status(404).json({ error: 'Template not found' });
    res.status(204).end();
  } catch (err) { next(err); }
}

// --- Merged templates for a control ---

export async function controlTemplatesHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      return getTemplatesForControl(req.params.controlId, transaction);
    });
    res.json({ data: result });
  } catch (err) { next(err); }
}

// --- Download template ---

export async function downloadTemplateHandler(req, res, next) {
  try {
    let template = await PlatformEvidenceTemplate.findByPk(req.params.id);
    if (!template) {
      template = await withTenantTransaction(req.tenantId, async (transaction) => {
        return TenantEvidenceTemplate.findByPk(req.params.id, { transaction });
      });
    }
    if (!template) return res.status(404).json({ error: 'Template not found' });

    const url = await getPresignedUrl(template.filePath, 300);
    res.json({ data: { url, fileName: template.fileName } });
  } catch (err) { next(err); }
}
