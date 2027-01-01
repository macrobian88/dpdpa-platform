import sequelize from '../config/db.js';

/**
 * Sets the PostgreSQL session variable for RLS tenant isolation.
 * Must run after auth and resolveOrg so req.orgId is available.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function resolveTenant(req, res, next) {
  try {
    const orgId = req.orgId;
    if (!orgId) {
      return res.status(403).json({ error: 'Tenant context not resolved' });
    }
    await sequelize.query(`SET app.current_org_id = :orgId`, {
      replacements: { orgId },
      type: sequelize.QueryTypes.RAW,
    });
    next();
  } catch (error) {
    next(error);
  }
}
