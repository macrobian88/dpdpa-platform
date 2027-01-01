/** Pagination defaults */
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
};

/** DPDPA-specific role constants */
export const ROLES = {
  PLATFORM_ADMIN: 'platform_admin',
  ORG_ADMIN: 'org_admin',
  DPO: 'dpo',
  OPERATOR: 'operator',
  AUDITOR: 'auditor',
  VIEWER: 'viewer',
};

/** Request status lifecycle */
export const REQUEST_STATUS = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  COMPLETED: 'completed',
  ESCALATED: 'escalated',
};

/** SLA defaults in hours */
export const SLA = {
  ACKNOWLEDGEMENT_HOURS: 48,
  RESOLUTION_DAYS: 30,
};

/** Consent purposes */
export const CONSENT_PURPOSES = {
  ESSENTIAL: 'essential',
  MARKETING: 'marketing',
  ANALYTICS: 'analytics',
  THIRD_PARTY: 'third_party',
};

/** BullMQ queue names */
export const QUEUES = {
  EMAIL: 'email',
  SLA_CHECK: 'sla-check',
  REPORT: 'report',
  ACTIVITY_LOG: 'activity-log',
  VIRUS_SCAN: 'virus-scan',
  ORG_EXPORT: 'org-export',
  AUDIT_SCHEDULE: 'audit-schedule',
  NOTIFICATION_DIGEST: 'notification-digest',
  SCHEDULED_REPORT: 'scheduled-report',
  OUTBOX: 'outbox',
};

/** Notification type constants */
export const NOTIFICATION_TYPES = [
  'query_raised',
  'query_response',
  'query_escalated',
  'query_closed',
  'audit_status_changed',
  'audit_created',
  'sdf_changed',
  'user_invited',
  'response_rejected',
  'signoff_requested',
  'recurring_audit_created',
  'org_suspended',
  'org_reactivated',
];

/** File upload limits */
export const UPLOAD = {
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10 MB
  ALLOWED_MIME_TYPES: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
};
