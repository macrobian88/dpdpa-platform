import {
  getTemplatesForOrg,
  listPlatformTemplates,
  createPlatformTemplate,
  updatePlatformTemplate,
  deletePlatformTemplate,
  listTenantTemplates,
  createTenantTemplate,
  updateTenantTemplate,
  deleteTenantTemplate,
} from '../services/queryTemplates.js';

/**
 * GET /api/query-templates/merged — merged platform + tenant templates for an org
 */
export async function getMergedTemplatesHandler(req, res, next) {
  try {
    const result = await getTemplatesForOrg(req.tenantId);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Platform template CRUD (platform_admin only, no RLS)
// ---------------------------------------------------------------------------

/** GET /api/query-templates/platform */
export async function listPlatformHandler(req, res, next) {
  try {
    const templates = await listPlatformTemplates();
    res.json({ data: templates });
  } catch (err) {
    next(err);
  }
}

/** POST /api/query-templates/platform */
export async function createPlatformHandler(req, res, next) {
  try {
    const template = await createPlatformTemplate({
      ...req.body,
      createdBy: req.user.id,
    });
    res.status(201).json({ data: template });
  } catch (err) {
    next(err);
  }
}

/** PUT /api/query-templates/platform/:id */
export async function updatePlatformHandler(req, res, next) {
  try {
    const template = await updatePlatformTemplate(req.params.id, req.body);
    if (!template) {
      return res.status(404).json({ error: 'Template not found', correlationId: req.correlationId });
    }
    res.json({ data: template });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/query-templates/platform/:id */
export async function deletePlatformHandler(req, res, next) {
  try {
    const result = await deletePlatformTemplate(req.params.id);
    if (!result) {
      return res.status(404).json({ error: 'Template not found', correlationId: req.correlationId });
    }
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------------
// Tenant template CRUD (platform_admin + assessment_executive, via RLS)
// ---------------------------------------------------------------------------

/** GET /api/query-templates/tenant */
export async function listTenantHandler(req, res, next) {
  try {
    const templates = await listTenantTemplates(req.tenantId);
    res.json({ data: templates });
  } catch (err) {
    next(err);
  }
}

/** POST /api/query-templates/tenant */
export async function createTenantHandler(req, res, next) {
  try {
    const template = await createTenantTemplate(req.tenantId, {
      ...req.body,
      createdBy: req.user.id,
    });
    res.status(201).json({ data: template });
  } catch (err) {
    next(err);
  }
}

/** PUT /api/query-templates/tenant/:id */
export async function updateTenantHandler(req, res, next) {
  try {
    const template = await updateTenantTemplate(req.tenantId, req.params.id, req.body);
    if (!template) {
      return res.status(404).json({ error: 'Template not found', correlationId: req.correlationId });
    }
    res.json({ data: template });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/query-templates/tenant/:id */
export async function deleteTenantHandler(req, res, next) {
  try {
    const result = await deleteTenantTemplate(req.tenantId, req.params.id);
    if (!result) {
      return res.status(404).json({ error: 'Template not found', correlationId: req.correlationId });
    }
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
}
