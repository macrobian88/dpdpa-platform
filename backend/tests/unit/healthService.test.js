import { describe, it, expect, vi } from 'vitest';

// Mock external dependencies before importing the service
vi.mock('../../src/config/db.js', () => ({
  testConnection: vi.fn().mockResolvedValue(true),
  default: {},
}));
vi.mock('../../src/config/redis.js', () => ({
  testRedisConnection: vi.fn().mockResolvedValue(true),
  default: {},
}));
vi.mock('../../src/utils/s3.js', () => ({
  testS3Connection: vi.fn().mockResolvedValue(true),
}));

const { checkHealth } = await import('../../src/services/healthService.js');

describe('healthService.checkHealth', () => {
  it('should return healthy when all checks pass', async () => {
    const result = await checkHealth();

    expect(result.status).toBe('healthy');
    expect(result.checks.database).toBe('ok');
    expect(result.checks.redis).toBe('ok');
    expect(result.checks.s3).toBe('ok');
  });
});
