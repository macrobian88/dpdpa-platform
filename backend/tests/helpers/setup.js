import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load test environment variables before anything else
config({ path: resolve(__dirname, '../../.env.test') });

/**
 * Global test setup — runs once before the entire test suite.
 * Configures the test database connection and any shared fixtures.
 */
export async function setup() {
  // Test DB setup can be added here (run migrations, seed data, etc.)
}

/**
 * Global teardown — runs once after the entire test suite.
 */
export async function teardown() {
  // Cleanup: close DB connections, flush Redis test DB, etc.
}
