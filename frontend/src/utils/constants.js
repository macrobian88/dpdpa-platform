/** Role display labels */
export const ROLE_LABELS = {
  platform_admin: 'Platform Admin',
  org_admin: 'Organization Admin',
  dpo: 'Data Protection Officer',
  operator: 'Operator',
  auditor: 'Auditor',
  viewer: 'Viewer',
};

/** Request status display configuration */
export const STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'yellow' },
  in_progress: { label: 'In Progress', color: 'blue' },
  approved: { label: 'Approved', color: 'green' },
  rejected: { label: 'Rejected', color: 'red' },
  completed: { label: 'Completed', color: 'green' },
  escalated: { label: 'Escalated', color: 'orange' },
};

/** Sidebar navigation items */
export const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: 'LayoutDashboard' },
  { key: 'organizations', label: 'Organizations', path: '/organizations', icon: 'Building2' },
  { key: 'frameworks', label: 'Frameworks', path: '/frameworks', icon: 'Shield' },
  { key: 'audits', label: 'Audits', path: '/audits', icon: 'ClipboardCheck' },
  { key: 'queries', label: 'Queries', path: '/queries', icon: 'MessageSquare' },
  { key: 'reports', label: 'Reports', path: '/reports', icon: 'BarChart3' },
  { key: 'users', label: 'Users', path: '/users', icon: 'Users' },
  { key: 'activity-logs', label: 'Activity Logs', path: '/activity-logs', icon: 'ScrollText' },
  { key: 'settings', label: 'Settings', path: '/settings', icon: 'Settings' },
];

/** Pagination defaults */
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  PAGE_SIZE_OPTIONS: [10, 20, 50, 100],
};
