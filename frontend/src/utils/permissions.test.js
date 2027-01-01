import { describe, it, expect } from 'vitest';
import { canAccess, hasOrgAccess, getAllowedActions, getAccessibleResources, hasPermission } from './permissions.js';

const ORG_ID = 'org-1';

const platformAdmin = { isPlatformAdmin: true, memberships: [] };
const orgAdmin = { isPlatformAdmin: false, memberships: [{ orgId: ORG_ID, role: 'org_admin' }] };
const execRo = { isPlatformAdmin: false, memberships: [{ orgId: ORG_ID, role: 'org_executive_ro' }] };
const noAccess = { isPlatformAdmin: false, memberships: [{ orgId: 'org-other', role: 'org_admin' }] };

describe('canAccess', () => {
  it('grants platform admin full access to any org', () => {
    expect(canAccess(platformAdmin, ORG_ID, 'audits', 'delete')).toBe(true);
    expect(canAccess(platformAdmin, 'any-org', 'users', 'create')).toBe(true);
  });

  it('grants org_admin write access to audits in their org', () => {
    expect(canAccess(orgAdmin, ORG_ID, 'audits', 'create')).toBe(true);
    expect(canAccess(orgAdmin, ORG_ID, 'audits', 'read')).toBe(true);
  });

  it('denies org_executive_ro write access to audits', () => {
    expect(canAccess(execRo, ORG_ID, 'audits', 'create')).toBe(false);
    expect(canAccess(execRo, ORG_ID, 'audits', 'read')).toBe(true);
  });

  it('denies access if user has no membership to the org', () => {
    expect(canAccess(noAccess, ORG_ID, 'audits', 'read')).toBe(false);
  });

  it('returns false for null user', () => {
    expect(canAccess(null, ORG_ID, 'audits', 'read')).toBe(false);
  });
});

describe('hasOrgAccess', () => {
  it('returns true for platform admin on any org', () => {
    expect(hasOrgAccess(platformAdmin, ORG_ID)).toBe(true);
  });

  it('returns true if user has membership to the org', () => {
    expect(hasOrgAccess(orgAdmin, ORG_ID)).toBe(true);
  });

  it('returns false if user has no membership to the org', () => {
    expect(hasOrgAccess(noAccess, ORG_ID)).toBe(false);
  });
});

describe('getAllowedActions', () => {
  it('returns all actions for platform admin', () => {
    const actions = getAllowedActions(platformAdmin, ORG_ID, 'audits');
    expect(actions).toContain('create');
    expect(actions).toContain('delete');
  });

  it('returns empty for user with no org membership', () => {
    expect(getAllowedActions(noAccess, ORG_ID, 'audits')).toEqual([]);
  });
});

describe('getAccessibleResources', () => {
  it('returns all resources for platform admin', () => {
    const resources = getAccessibleResources(platformAdmin, ORG_ID);
    expect(resources).toContain('audits');
    expect(resources).toContain('users');
  });

  it('returns resources for org_admin in their org', () => {
    const resources = getAccessibleResources(orgAdmin, ORG_ID);
    expect(resources).toContain('audits');
    expect(resources).toContain('queries');
  });
});

describe('hasPermission (legacy)', () => {
  it('grants platform_admin full access', () => {
    expect(hasPermission('platform_admin', 'audits', 'create')).toBe(true);
  });

  it('denies org_executive_ro write access', () => {
    expect(hasPermission('org_executive_ro', 'audits', 'create')).toBe(false);
    expect(hasPermission('org_executive_ro', 'audits', 'read')).toBe(true);
  });

  it('returns false for unknown role', () => {
    expect(hasPermission('nonexistent', 'audits', 'read')).toBe(false);
  });
});
