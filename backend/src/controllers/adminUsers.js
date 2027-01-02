import { Op } from 'sequelize';
import { randomUUID } from 'node:crypto';
import User from '../models/User.js';
import UserMembership from '../models/UserMembership.js';
import UserSession from '../models/UserSession.js';
import AuthEvent from '../models/AuthEvent.js';
import Organization from '../models/Organization.js';
import { PAGINATION } from '../config/constants.js';

/**
 * GET /api/admin/users — list all users with memberships.
 */
export async function listUsersHandler(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || PAGINATION.DEFAULT_PAGE);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || PAGINATION.DEFAULT_LIMIT));
  const offset = (page - 1) * limit;

  const where = {};
  if (req.query.search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${req.query.search}%` } },
      { email: { [Op.iLike]: `%${req.query.search}%` } },
    ];
  }
  if (req.query.status) where.status = req.query.status;
  if (req.query.role === 'platform_admin') {
    where.isPlatformAdmin = true;
  }

  const { count, rows } = await User.findAndCountAll({
    where,
    attributes: ['id', 'name', 'email', 'phone', 'isPlatformAdmin', 'status', 'createdAt'],
    include: [{
      model: UserMembership,
      as: 'memberships',
      attributes: ['id', 'organizationId', 'role'],
    }],
    order: [['createdAt', 'DESC']],
    limit,
    offset,
    distinct: true,
  });

  let filteredRows = rows;
  if (req.query.role && req.query.role !== 'platform_admin') {
    filteredRows = rows.filter((u) =>
      u.memberships.some((m) => m.role === req.query.role)
    );
  }

  const data = filteredRows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    is_platform_admin: u.isPlatformAdmin,
    status: u.status,
    createdAt: u.createdAt,
    memberships: u.memberships.map((m) => ({
      id: m.id,
      orgId: m.organizationId,
      role: m.role,
    })),
  }));

  res.json({
    data,
    meta: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
  });
}

/**
 * GET /api/admin/users/:id — get single user detail.
 */
export async function getUserHandler(req, res) {
  const user = await User.findByPk(req.params.id, {
    attributes: ['id', 'name', 'email', 'phone', 'isPlatformAdmin', 'status', 'createdAt'],
    include: [{
      model: UserMembership,
      as: 'memberships',
      attributes: ['id', 'organizationId', 'role'],
      include: [{ model: Organization, as: 'organization', attributes: ['id', 'name'] }],
    }],
  });

  if (!user) return res.status(404).json({ error: 'User not found' });

  res.json({
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      is_platform_admin: user.isPlatformAdmin,
      status: user.status,
      createdAt: user.createdAt,
      memberships: user.memberships.map((m) => ({
        id: m.id,
        orgId: m.organizationId,
        orgName: m.organization?.name,
        role: m.role,
      })),
    },
  });
}

/**
 * POST /api/admin/users — invite / create user.
 */
export async function createUserHandler(req, res) {
  const { name, email, phone, isPlatformAdmin, memberships } = req.body;

  const existing = await User.findOne({ where: { email } });
  if (existing) return res.status(409).json({ error: 'User with this email already exists' });

  const user = await User.create({
    id: randomUUID(),
    name,
    email,
    phone: phone || null,
    isPlatformAdmin: isPlatformAdmin || false,
    status: 'invited',
  });

  if (memberships?.length) {
    await UserMembership.bulkCreate(
      memberships.map((m) => ({
        id: randomUUID(),
        userId: user.id,
        organizationId: m.orgId,
        role: m.role,
      }))
    );
  }

  res.status(201).json({ data: { id: user.id, name: user.name, email: user.email, status: user.status } });
}

/**
 * PUT /api/admin/users/:id — update user.
 */
export async function updateUserHandler(req, res) {
  const user = await User.findByPk(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { name, email, phone, status } = req.body;
  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email;
  if (phone !== undefined) user.phone = phone;
  if (status !== undefined) user.status = status;
  await user.save();

  res.json({ data: { id: user.id, name: user.name, email: user.email, status: user.status } });
}

/**
 * PUT /api/admin/users/:id/deactivate — deactivate user + kill sessions.
 */
export async function deactivateUserHandler(req, res) {
  const user = await User.findByPk(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.status = 'inactive';
  await user.save();

  await UserSession.destroy({ where: { userId: user.id } });

  res.json({ data: { id: user.id, status: user.status } });
}

/**
 * GET /api/admin/users/:userId/memberships
 */
export async function listUserMembershipsHandler(req, res) {
  const memberships = await UserMembership.findAll({
    where: { userId: req.params.userId },
    include: [{ model: Organization, as: 'organization', attributes: ['id', 'name'] }],
  });

  res.json({
    data: memberships.map((m) => ({
      id: m.id,
      orgId: m.organizationId,
      orgName: m.organization?.name,
      role: m.role,
    })),
  });
}

/**
 * POST /api/admin/users/:userId/memberships
 */
export async function addMembershipHandler(req, res) {
  const { orgId, role } = req.body;

  const existing = await UserMembership.findOne({
    where: { userId: req.params.userId, organizationId: orgId },
  });
  if (existing) return res.status(409).json({ error: 'User already has membership in this organization' });

  const membership = await UserMembership.create({
    id: randomUUID(),
    userId: req.params.userId,
    organizationId: orgId,
    role,
  });

  res.status(201).json({ data: { id: membership.id, orgId, role } });
}

/**
 * DELETE /api/admin/users/:userId/memberships/:membershipId
 */
export async function removeMembershipHandler(req, res) {
  const deleted = await UserMembership.destroy({
    where: { id: req.params.membershipId, userId: req.params.userId },
  });
  if (!deleted) return res.status(404).json({ error: 'Membership not found' });
  res.status(204).end();
}

/**
 * GET /api/admin/users/:userId/sessions
 */
export async function listUserSessionsHandler(req, res) {
  const sessions = await UserSession.findAll({
    where: { userId: req.params.userId },
    attributes: ['id', 'ipAddress', 'userAgent', 'createdAt', 'expiresAt'],
    order: [['createdAt', 'DESC']],
  });
  res.json({ data: sessions });
}

/**
 * DELETE /api/admin/users/:userId/sessions/:sessionId
 */
export async function deleteUserSessionHandler(req, res) {
  await UserSession.destroy({
    where: { id: req.params.sessionId, userId: req.params.userId },
  });
  res.status(204).end();
}

/**
 * DELETE /api/admin/users/:userId/sessions — all sessions
 */
export async function deleteAllUserSessionsHandler(req, res) {
  await UserSession.destroy({ where: { userId: req.params.userId } });
  res.status(204).end();
}

/**
 * GET /api/admin/users/:userId/auth-events
 */
export async function listUserAuthEventsHandler(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const where = { userId: req.params.userId };
  if (req.query.eventType) where.eventType = req.query.eventType;

  const { count, rows } = await AuthEvent.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit,
    offset: (page - 1) * limit,
  });

  res.json({
    data: rows,
    meta: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
  });
}

/**
 * GET /api/admin/organizations — simple org list for dropdowns.
 */
export async function listOrganizationsHandler(_req, res) {
  const orgs = await Organization.findAll({
    attributes: ['id', 'name', 'status'],
    where: { status: 'active' },
    order: [['name', 'ASC']],
  });
  res.json({ data: orgs });
}
