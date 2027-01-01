/**
 * Role-based permission matrix.
 * Maps role → resource → allowed actions for consistent UI/API access control.
 * @type {Record<string, Record<string, string[]>>}
 */
const PERMISSION_MATRIX = {
  platform_admin: {
    organizations: ['create', 'read', 'update', 'delete', 'list'],
    users: ['create', 'read', 'update', 'delete', 'list'],
    frameworks: ['create', 'read', 'update', 'delete', 'list'],
    audits: ['create', 'read', 'update', 'delete', 'list'],
    queries: ['create', 'read', 'update', 'delete', 'list', 'assign'],
    reports: ['create', 'read', 'list', 'export'],
    settings: ['read', 'update'],
    'activity-logs': ['read', 'list', 'export'],
  },
  org_admin: {
    organizations: ['read', 'update'],
    users: ['create', 'read', 'update', 'delete', 'list'],
    frameworks: ['read', 'list'],
    audits: ['create', 'read', 'update', 'list'],
    queries: ['create', 'read', 'update', 'list', 'assign'],
    reports: ['create', 'read', 'list', 'export'],
    settings: ['read', 'update'],
    'activity-logs': ['read', 'list'],
  },
  dpo: {
    organizations: ['read'],
    users: ['read', 'list'],
    frameworks: ['read', 'list'],
    audits: ['create', 'read', 'update', 'list'],
    queries: ['create', 'read', 'update', 'list', 'assign'],
    reports: ['create', 'read', 'list', 'export'],
    settings: ['read'],
    'activity-logs': ['read', 'list'],
  },
  operator: {
    queries: ['read', 'update', 'list'],
    audits: ['read', 'list'],
    reports: ['read', 'list'],
  },
  auditor: {
    audits: ['read', 'list'],
    reports: ['read', 'list', 'export'],
    'activity-logs': ['read', 'list'],
  },
  viewer: {
    audits: ['read', 'list'],
    reports: ['read', 'list'],
  },
};

/**
 * Checks whether a role is allowed to perform an action on a resource.
 * Used in both UI rendering (show/hide buttons) and route guards.
 * @param {string} role - User role
 * @param {string} resource - Resource name (e.g., 'queries', 'audits')
 * @param {string} action - Action name (e.g., 'create', 'read', 'delete')
 * @returns {boolean} True if the action is permitted
 */
export function hasPermission(role, resource, action) {
  return PERMISSION_MATRIX[role]?.[resource]?.includes(action) ?? false;
}

/**
 * Returns all allowed actions for a role on a resource.
 * @param {string} role
 * @param {string} resource
 * @returns {string[]}
 */
export function getAllowedActions(role, resource) {
  return PERMISSION_MATRIX[role]?.[resource] ?? [];
}

/**
 * Returns all resources accessible by a role.
 * @param {string} role
 * @returns {string[]}
 */
export function getAccessibleResources(role) {
  return Object.keys(PERMISSION_MATRIX[role] ?? {});
}
