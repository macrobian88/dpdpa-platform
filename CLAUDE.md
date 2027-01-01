# CLAUDE.md — DPDPA Platform Implementation Rules

Master rules for Claude Code when working on this repository.

## 1. Architecture

- **Monorepo**: `/backend` (Express API) + `/frontend` (React SPA).
- Backend follows controller → service → model layering. Controllers handle HTTP only; all domain logic lives in services.
- Frontend follows page → hook → API layering. Pages call hooks; hooks call API service files.
- Never put business logic in controllers, middleware, or React components.

## 2. Database & Tenant Isolation

### 2.1 Tenant ID Column
- Every tenant-scoped table has a `tenant_id UUID NOT NULL` column with an index.
- For `organizations`: `tenant_id = id` for root orgs, `tenant_id = root parent's id` for sub-orgs.
- Platform-level tables (users, user_memberships, user_sessions, user_ip_whitelist, auth_events, activity_logs, frameworks, framework_sections, framework_questions) have NO `tenant_id` and NO RLS.

### 2.2 Mandatory RLS Transaction Architecture
- Tenant context is NOT middleware. No middleware makes tenant-scoped database queries.
- The `resolveTenant` middleware only resolves `tenant_id` from Redis — it does NOT call `set_config`.
- All tenant-scoped DB work MUST use `withTenantTransaction(tenantId, callback)` from `services/tenantContext.js`.
- `withTenantTransaction` wraps the callback in a Sequelize managed transaction and sets `set_config('app.current_tenant_id', tenantId, true)` on the transaction's connection.
- All queries inside the callback MUST use the provided transaction object.
- Always include `tenant_id` in WHERE clauses for tenant-scoped queries, even though RLS enforces it — defense in depth.

### 2.3 Fail-Closed Context Functions
- `safe_current_tenant_id()` — returns `current_setting('app.current_tenant_id', true)::uuid`, or nil UUID on any error (matches nothing).
- `safe_current_org_id()` — returns `current_setting('app.current_org_id', true)::uuid`, or nil UUID on any error (matches nothing).
- Both are `STABLE` PL/pgSQL functions, created by the tenant_id migration.
- `v_org_activity_logs` uses `safe_current_org_id()` for database-enforced org isolation.

### 2.4 RLS Policies
- Every tenant-scoped table has a single `tenant_isolation` policy (combined USING + WITH CHECK).
- All policies check `tenant_id = safe_current_tenant_id()` (fail-closed: no context = no rows).
- Both `ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` are enabled.

### 2.5 Database Roles (7 roles — NO app_admin)
- `app_schema_owner` (NOLOGIN, NO BYPASSRLS) — owns all tables and sequences.
- `app_user` (LOGIN, NO BYPASSRLS) — runtime DML via explicit per-table grants (NOT blanket defaults). Member of `app_activity_reader`.
- `app_migrator` (LOGIN, NO BYPASSRLS) — USAGE only on schema. DDL via `SET ROLE app_schema_owner` on a dedicated connection. Member of `app_schema_owner` (INHERIT FALSE). Does NOT create views.
- `app_view_owner` (NOLOGIN, BYPASSRLS) — owns all views. SELECT-only on specific base tables.
- `app_reporting` (LOGIN, NO BYPASSRLS) — SELECT on aggregate-only reporting views.
- `app_platform_audit` (LOGIN, NO BYPASSRLS) — SELECT on `v_all_activity_logs` only.
- `app_activity_reader` (NOLOGIN, NO BYPASSRLS) — SELECT on `v_org_activity_logs` only. Granted to `app_user`.

### 2.6 Runtime Privileges
- `app_user` does NOT receive default DML grants on all tables. Platform tables contain sensitive data and lack RLS.
- Explicit per-table grants applied by `/backend/scripts/deploy-privileges.sql` (run by superuser after migrations).
- New tables do NOT automatically receive `app_user` privileges — each must be added to `deploy-privileges.sql`.
- Default privileges apply to sequences only (USAGE, SELECT).

### 2.7 Migration Pattern
- Every migration uses `withSchemaOwner(queryInterface, callback)` from `migrations/helpers/withSchemaOwner.cjs`.
- This acquires a dedicated connection, runs `SET ROLE app_schema_owner`, executes DDL, and runs `RESET ROLE` in a finally block.
- If `RESET ROLE` fails, the connection is destroyed — never returned to the pool.

### 2.8 Deployment Order
1. `bootstrap-roles.sql` (run by superuser, idempotent — creates roles + sequence defaults)
2. `sequelize-cli db:migrate` (run as `app_migrator` — DDL via SET ROLE)
3. `deploy-privileges.sql` (run by superuser — explicit per-table grants)
4. `deploy-views.sql` (run by superuser — views owned by `app_view_owner`)
5. `verify-permissions.sql` (run by superuser — 29 security tests, deployment fails on any failure)
6. `warmTenantCache.js` (run as app — populates Redis org→tenant cache before accepting requests)

### 2.9 Sequelize Instances (Connection Isolation)
- **`sequelize`** (app_user) — primary instance for all normal operations including platform admin writes (with `withTenantTransaction`).
- **`reportingDb`** (app_reporting) — SELECT on aggregate-only views (v_compliance_scores, v_audit_summary, v_query_stats). CANNOT write. Controllers MUST NOT access.
- **`platformAuditDb`** (app_platform_audit) — SELECT on v_all_activity_logs only. CANNOT write. Controllers MUST NOT access.
- Only `platformAdmin.js` service may use `reportingDb` and `platformAuditDb`.

### 2.10 Views (owned by app_view_owner NOLOGIN BYPASSRLS)
- `v_compliance_scores` — aggregate compliance by tenant/section. Granted to `app_reporting`.
- `v_audit_summary` — aggregate audit stats by tenant. Granted to `app_reporting`.
- `v_query_stats` — aggregate query metrics by tenant. Granted to `app_reporting`.
- `v_org_activity_logs` — org-scoped activity via `safe_current_org_id()` (fail-closed, restricted columns). Granted to `app_activity_reader` → `app_user`.
- `v_org_tenant_map` — org→tenant mapping for cache warming. Granted to `app_user`.
- `v_all_activity_logs` — all columns, all tenants. Granted to `app_platform_audit` only.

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
