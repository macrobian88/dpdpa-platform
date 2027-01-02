/**
 * Per-org role-based permission matrix.
 * Maps role → resource → allowed actions.
 * Platform admin bypasses this matrix entirely.
 * @type {Record<string, Record<string, string[]>>}
 */
const PERMISSION_MATRIX = {
  org_admin: {
    organizations: ['create', 'read', 'update', 'list'],
    users: ['create', 'read', 'update', 'delete', 'list'],
    audits: ['create', 'read', 'update', 'delete', 'list', 'assign'],
    queries: ['create', 'read', 'update', 'list', 'assign'],
    reports: ['create', 'read', 'list', 'export'],
    evidence: ['create', 'read', 'update', 'delete', 'list'],
    settings: ['read', 'update'],
    'activity-logs': ['read', 'list'],
  },
  assessment_executive: {
    audits: ['read', 'update', 'list'],
    queries: ['read', 'update', 'list'],
    frameworks: ['read', 'list'],
    evidence: ['create', 'read', 'update', 'list'],
    reports: ['read', 'list'],
  },
  org_executive_rw: {
    audits: ['read', 'respond', 'list'],
    queries: ['read', 'respond', 'list'],
    evidence: ['create', 'read', 'upload', 'list'],
    reports: ['read', 'list'],
  },
  org_executive_ro: {
    audits: ['read', 'list'],
    queries: ['read', 'list'],
    evidence: ['read', 'list'],
    reports: ['read', 'list'],
  },
};

/**
 * Finds the user's role for a specific organization from their memberships.
 * @param {object} user
 * @param {boolean} user.isPlatformAdmin
 * @param {Array<{orgId: string, role: string}>} user.memberships
 * @param {string} orgId
 * @returns {string|null} The user's role for this org, or null
 */
export function getRoleForOrg(user, orgId) {
  if (!user || !orgId) return null;
  if (user.isPlatformAdmin) return 'platform_admin';
  const membership = user.memberships?.find((m) => m.orgId === orgId);
  return membership?.role || null;
}

/**
 * Checks whether a user can perform an action on a resource for a SPECIFIC org.
 * Platform admin: all resources, all actions.
 * Other roles: looked up from PERMISSION_MATRIX using the user's role for this org.
 *
 * @param {object} user - User object with isPlatformAdmin and memberships
 * @param {string} orgId - The organization to check access for
 * @param {string} resource - Resource name (e.g., 'audits', 'queries')
 * @param {string} action - Action name (e.g., 'read', 'respond', 'delete')
 * @returns {boolean}
 */
export function canAccess(user, orgId, resource, action) {
  if (!user) return false;
  if (user.isPlatformAdmin) return true;

  const role = getRoleForOrg(user, orgId);
  if (!role) return false;

  return PERMISSION_MATRIX[role]?.[resource]?.includes(action) ?? false;
}

/**
 * Checks whether a user has ANY assignment to the given org.
 * Platform admin always returns true.
 * @param {object} user
 * @param {string} orgId
 * @returns {boolean}
 */
export function hasOrgAccess(user, orgId) {
  if (!user) return false;
  if (user.isPlatformAdmin) return true;
  return user.memberships?.some((m) => m.orgId === orgId) ?? false;
}

/**
 * Returns all allowed actions for a user on a resource in a specific org.
 * @param {object} user
 * @param {string} orgId
 * @param {string} resource
 * @returns {string[]}
 */
export function getAllowedActions(user, orgId, resource) {
  if (!user) return [];
  if (user.isPlatformAdmin) {
    return ['create', 'read', 'update', 'delete', 'list', 'assign', 'respond', 'upload', 'export'];
  }
  const role = getRoleForOrg(user, orgId);
  if (!role) return [];
  return PERMISSION_MATRIX[role]?.[resource] ?? [];
}

/**
 * Returns all resources accessible by a user in a specific org.
 * @param {object} user
 * @param {string} orgId
 * @returns {string[]}
 */
export function getAccessibleResources(user, orgId) {
  if (!user) return [];
  if (user.isPlatformAdmin) {
    return Object.keys(
      Object.values(PERMISSION_MATRIX).reduce((acc, roles) => {
        for (const key of Object.keys(roles)) acc[key] = true;
        return acc;
      }, {})
    );
  }
  const role = getRoleForOrg(user, orgId);
  if (!role) return [];
  return Object.keys(PERMISSION_MATRIX[role] ?? {});
}

/**
 * Returns all resources accessible by a user across ALL their org memberships.
 * Used by Sidebar to determine which nav items to show.
 * @param {object} user
 * @returns {string[]}
 */
export function getAllAccessibleResources(user) {
  if (!user) return [];
  if (user.isPlatformAdmin) return getAccessibleResources(user);
  const resources = new Set();
  for (const m of user.memberships ?? []) {
    for (const r of getAccessibleResources(user, m.orgId)) {
      resources.add(r);
    }
  }
  return [...resources];
}

/**
 * Legacy compatibility: checks whether a role has permission on a resource/action.
 * Prefer canAccess() for per-org checks.
 * @param {string} role
 * @param {string} resource
 * @param {string} action
 * @returns {boolean}
 */
export function hasPermission(role, resource, action) {
  if (role === 'platform_admin') return true;
  return PERMISSION_MATRIX[role]?.[resource]?.includes(action) ?? false;
}
