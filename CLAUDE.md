# CLAUDE.md — DPDPA Platform Implementation Rules

Master rules for Claude Code when working on this repository.

## 1. Architecture

- **Monorepo**: `/backend` (Express API) + `/frontend` (React SPA).
- Backend follows controller → service → model layering. Controllers handle HTTP only; all domain logic lives in services.
- Frontend follows page → hook → API layering. Pages call hooks; hooks call API service files.
- Never put business logic in controllers, middleware, or React components.

## 2. Database & Tenant Isolation

- PostgreSQL with Row-Level Security (RLS). Every tenant-scoped table has an `org_id` column.
- The `resolveTenant` middleware sets `SET app.current_org_id` on every authenticated request.
- Four DB roles: `app_user` (RLS), `app_reporting` (cross-tenant aggregates), `app_platform_audit` (activity logs), `app_migrator` (migrations only).
- `deployer` role is CI/CD-only (secrets manager) — never in `.env` files.
- Migrations use `app_migrator`. Views are created by `deploy-views.sql` using the `deployer` role.
- Always include `org_id` in WHERE clauses for tenant-scoped queries, even though RLS enforces it — defense in depth.

## 3. Authentication & Authorization

- JWT access tokens (short-lived) + refresh tokens (HTTP-only cookie).
- CSRF protection via double-submit cookie pattern (`X-CSRF-Token` header vs `csrf_token` cookie).
- Role-based access control: `platform_admin`, `org_admin`, `dpo`, `operator`, `auditor`, `viewer`.
- Permission matrix in `frontend/src/utils/permissions.js` must stay in sync with backend `authorize` middleware.
- Never hardcode role checks — always use `hasPermission(role, resource, action)` on frontend and `authorize(...roles)` on backend.

## 4. API Conventions

- All routes prefixed with `/api`.
- RESTful: `GET /api/resources`, `POST /api/resources`, `GET /api/resources/:id`, `PUT /api/resources/:id`, `DELETE /api/resources/:id`.
- Paginated responses use envelope: `{ data: [], meta: { total, page, limit, totalPages } }`.
- Errors: `{ error: "message", correlationId: "uuid" }`.
- Validation with Joi schemas in `validators/` directory — applied via `validate()` middleware.

## 5. Testing

- Backend: Vitest + Supertest. Unit tests for services, integration tests for API endpoints, security tests for RBAC/RLS.
- Frontend: Vitest + Testing Library + MSW for API mocking.
- Always mock external services (S3, SMTP, SMS) in tests — never hit real services.
- Test DB is `dpdpa_test` — separate from development.

## 6. Code Style

- ES modules (`import`/`export`) throughout — no CommonJS except `sequelize-cli-config.cjs`.
- JSDoc comments on all exported functions, components, hooks, and utilities.
- No inline `// TODO` without a linked issue or ticket.
- Tailwind CSS for styling — no CSS modules or styled-components.
- No `any` types in JSDoc. Prefer specific types.

## 7. Middleware Chain (Backend)

Per-request middleware executes in this order:

1. `correlationId` — attach UUID for tracing
2. `helmet` — security headers
3. `cors` — cross-origin policy
4. `globalLimiter` — rate limiting
5. `morgan` — request logging
6. Body parsing (`express.json`, `express.urlencoded`)
7. `cookieParser` — parse cookies

Route-level middleware (applied per route as needed):

8. `auth` — verify JWT
9. `resolveOrg` — extract org from token
10. `authorize(...roles)` — role check
11. `resolveTenant` — set RLS session var
12. `csrfProtect` — CSRF double-submit check
13. `resolveAudit` — build audit context
14. `validate(schema)` — Joi validation
15. `lockCheck(resource)` — Redis optimistic lock

## 8. File Uploads

- Multer for multipart handling.
- Upload to S3 with `AES256` server-side encryption.
- Virus scan via BullMQ job before marking file as safe.
- Max 10 MB per file. Allowed: PDF, JPEG, PNG, CSV, XLSX.

## 9. Background Jobs

- BullMQ with Redis. Queue names defined in `constants.js`.
- Queues: `email`, `sla-check`, `report`, `activity-log`, `virus-scan`.
- Jobs must be idempotent — they may be retried.

## 10. Git Conventions

- Branch naming: `feature/<short-name>`, `fix/<short-name>`, `chore/<short-name>`.
- Commit messages: imperative mood, < 72 chars first line, body explains why.
- Never commit `.env` or secrets. Use `.env.example` as template.

## 11. Do NOT

- Do not add ORMs or query builders besides Sequelize.
- Do not add state management libraries (Redux, Zustand) — use React context + hooks.
- Do not add CSS-in-JS libraries — use Tailwind.
- Do not bypass RLS with raw queries unless explicitly required for cross-tenant platform admin operations.
- Do not store secrets in code, env files committed to git, or client-side code.
- Do not create database views in migrations — views are managed by `deploy-views.sql`.
