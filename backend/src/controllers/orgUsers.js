import User from '../models/User.js';
import UserMembership from '../models/UserMembership.js';
import { Op } from 'sequelize';

const ALLOWED_ORG_ROLES = ['org_executive_rw', 'org_executive_ro'];

/**
 * POST /api/orgs/:orgId/users — invite a user to the org.
 * Creates User (if new) + UserMembership row.
 * org_admin only; roles limited to org_executive_rw/ro.
 * @type {import('express').RequestHandler}
 */
export async function inviteOrgUserHandler(req, res) {
  const { orgId } = req;
  const { name, email, phone, role } = req.body;

  if (!ALLOWED_ORG_ROLES.includes(role)) {
    return res.status(400).json({
      error: `Org admins can only assign roles: ${ALLOWED_ORG_ROLES.join(', ')}`,
      code: 'INVALID_ROLE',
      correlationId: req.correlationId,
    });
  }

  const existing = await UserMembership.findOne({
    where: { organizationId: orgId },
    include: [{ model: User, as: 'user', where: { email: email.toLowerCase() } }],
  });

  if (existing) {
    return res.status(409).json({
      error: 'User is already a member of this organization',
      code: 'DUPLICATE_MEMBERSHIP',
      correlationId: req.correlationId,
    });
  }

  let user = await User.findOne({ where: { email: email.toLowerCase() } });
  if (!user) {
    user = await User.create({
      email: email.toLowerCase(),
      name: name?.trim() || null,
      phone: phone?.trim() || null,
      status: 'invited',
    });
  }

  const membership = await UserMembership.create({
    userId: user.id,
    organizationId: orgId,
    role,
  });

  return res.status(201).json({
    data: {
      id: membership.id,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: membership.role,
    },
  });
}

/**
 * GET /api/orgs/:orgId/users — list users in an org.
 * @type {import('express').RequestHandler}
 */
export async function listOrgUsersHandler(req, res) {
  const { orgId } = req;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  const search = req.query.search?.trim();

  const where = { organizationId: orgId };
  const userWhere = {};

  if (search) {
    userWhere[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { email: { [Op.iLike]: `%${search}%` } },
    ];
  }

  const { count, rows } = await UserMembership.findAndCountAll({
    where,
    include: [{
      model: User,
      as: 'user',
      attributes: ['id', 'email', 'name', 'phone', 'status', 'is_platform_admin'],
      where: Object.keys(userWhere).length ? userWhere : undefined,
    }],
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });

  const data = rows.map((m) => ({
    membershipId: m.id,
    userId: m.user.id,
    name: m.user.name,
    email: m.user.email,
    phone: m.user.phone,
    status: m.user.status,
    role: m.role,
  }));

  return res.json({
    data,
    meta: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    },
  });
}

/**
 * PATCH /api/orgs/:orgId/users/:userId — update a user's role within org.
 * org_admin only; target role limited to org_executive_rw/ro.
 * @type {import('express').RequestHandler}
 */
export async function updateOrgUserRoleHandler(req, res) {
  const { orgId } = req;
  const { userId } = req.params;
  const { role } = req.body;

  if (!ALLOWED_ORG_ROLES.includes(role)) {
    return res.status(400).json({
      error: `Org admins can only assign roles: ${ALLOWED_ORG_ROLES.join(', ')}`,
      code: 'INVALID_ROLE',
      correlationId: req.correlationId,
    });
  }

  const membership = await UserMembership.findOne({
    where: { userId, organizationId: orgId },
  });

  if (!membership) {
    return res.status(404).json({
      error: 'User is not a member of this organization',
      code: 'MEMBERSHIP_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (membership.role === 'org_admin') {
    return res.status(403).json({
      error: 'Cannot change the role of an org admin via this endpoint',
      code: 'CANNOT_DEMOTE_ADMIN',
      correlationId: req.correlationId,
    });
  }

  membership.role = role;
  await membership.save();

  return res.json({
    data: {
      membershipId: membership.id,
      userId,
      role: membership.role,
    },
  });
}
