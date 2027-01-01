import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

/** Default MSW request handlers for tests. */
export const handlers = [
  http.get('/api/auth/me', () => {
    return HttpResponse.json({
      id: '00000000-0000-0000-0000-000000000001',
      email: 'test@example.com',
      name: 'Test User',
      role: 'org_admin',
      org_id: '00000000-0000-0000-0000-000000000010',
    });
  }),

  http.post('/api/auth/login', () => {
    return HttpResponse.json({
      user: {
        id: '00000000-0000-0000-0000-000000000001',
        email: 'test@example.com',
        role: 'org_admin',
        org_id: '00000000-0000-0000-0000-000000000010',
      },
    });
  }),

  http.post('/api/auth/logout', () => {
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('/api/health', () => {
    return HttpResponse.json({
      status: 'healthy',
      checks: { database: 'ok', redis: 'ok', s3: 'ok' },
      timestamp: new Date().toISOString(),
    });
  }),
];

/** MSW test server instance. */
export const server = setupServer(...handlers);
