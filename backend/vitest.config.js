import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/helpers/setup.js'],
    include: ['tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      exclude: ['src/migrations/**', 'src/seeds/**'],
    },
    env: {
      NODE_ENV: 'test',
      DB_NAME: 'dpdpa_test',
      REDIS_URL: 'redis://localhost:6379/1',
      JWT_SECRET: 'test-jwt-secret-do-not-use-in-prod',
    },
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
