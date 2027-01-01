import { describe, it, expect } from 'vitest';
import { hasPermission, getAllowedActions, getAccessibleResources } from './permissions.js';

describe('permissions', () => {
  it('grants platform_admin full access to organizations', () => {
    expect(hasPermission('platform_admin', 'organizations', 'create')).toBe(true);
    expect(hasPermission('platform_admin', 'organizations', 'delete')).toBe(true);
  });

  it('denies viewer write access to audits', () => {
    expect(hasPermission('viewer', 'audits', 'create')).toBe(false);
    expect(hasPermission('viewer', 'audits', 'read')).toBe(true);
  });

  it('returns empty for unknown role', () => {
    expect(getAllowedActions('nonexistent', 'audits')).toEqual([]);
    expect(getAccessibleResources('nonexistent')).toEqual([]);
  });

  it('lists accessible resources for dpo', () => {
    const resources = getAccessibleResources('dpo');
    expect(resources).toContain('queries');
    expect(resources).toContain('audits');
  });
});
