import User from '../models/User.js';
import UserMembership from '../models/UserMembership.js';
import { listActiveSessions, revokeSession } from '../services/session.js';
import { logAuthEvent } from '../services/session.js';

/**
 * GET /api/me — current user profile with org assignments.
 * @type {import('express').RequestHandler}
 */
export async function getProfileHandler(req, res) {
  const user = await User.findByPk(req.user.id, {
    attributes: ['id', 'email', 'name', 'phone', 'status', 'is_platform_admin', 'created_at'],
  });

  if (!user) {
    return res.status(404).json({
      error: 'User not found',
      code: 'USER_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  const memberships = await UserMembership.findAll({
    where: { userId: req.user.id },
    attributes: ['id', 'organization_id', 'role', 'created_at'],
    order: [['created_at', 'ASC']],
  });

  return res.json({
    data: {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      status: user.status,
      isPlatformAdmin: user.isPlatformAdmin,
      createdAt: user.created_at,
      memberships: memberships.map((m) => ({
        id: m.id,
        orgId: m.organizationId,
        role: m.role,
      })),
    },
  });
}

/**
 * PATCH /api/me — update own name and phone.
 * @type {import('express').RequestHandler}
 */
export async function updateProfileHandler(req, res) {
  const { name, phone } = req.body;

  const user = await User.findByPk(req.user.id);
  if (!user) {
    return res.status(404).json({
      error: 'User not found',
      code: 'USER_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone?.trim() || null;
  await user.save();

  return res.json({
    data: {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
    },
  });
}

/**
 * GET /api/me/sessions — list own active sessions.
 * @type {import('express').RequestHandler}
 */
export async function listMySessionsHandler(req, res) {
  const sessions = await listActiveSessions(req.user.id);
  return res.json({ data: sessions });
}

/**
 * DELETE /api/me/sessions/:id — revoke own session.
 * @type {import('express').RequestHandler}
 */
export async function revokeMySessionHandler(req, res) {
  const { id } = req.params;
  const revoked = await revokeSession(id, req.user.id);

  if (!revoked) {
    return res.status(404).json({
      error: 'Session not found or already revoked',
      code: 'SESSION_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  await logAuthEvent({
    userId: req.user.id,
    emailOrPhone: req.user.email,
    eventType: 'logout',
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
    metadata: { sessionId: id, source: 'self_revoke' },
  });

  return res.json({ message: 'Session revoked' });
}
