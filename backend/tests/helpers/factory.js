import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import env from '../../src/config/env.js';

/**
 * Generates a valid JWT for testing authenticated routes.
 * @param {object} [overrides] - Token payload overrides
 * @returns {string} Signed JWT
 */
export function createTestToken(overrides = {}) {
  const payload = {
    sub: uuidv4(),
    email: 'test@example.com',
    role: 'org_admin',
    org_id: uuidv4(),
    ...overrides,
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Builds an authorization header object for Supertest requests.
 * @param {object} [tokenOverrides] - Token payload overrides
 * @returns {object} Header object with Authorization
 */
export function authHeader(tokenOverrides = {}) {
  return { Authorization: `Bearer ${createTestToken(tokenOverrides)}` };
}
