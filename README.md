# DPDPA Compliance Platform

A multi-tenant compliance management platform for India's Digital Personal Data Protection Act (DPDPA) 2023. Provides organizations with tools for data principal request handling, consent management, compliance auditing, SLA tracking, and regulatory reporting.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, Recharts, Lucide Icons, dnd-kit |
| **Backend** | Node.js, Express, Sequelize ORM, PostgreSQL 16, Redis 7 |
| **Auth** | JWT (access + refresh tokens), cookie-based sessions, CSRF double-submit |
| **Jobs** | BullMQ (email, SLA checks, reports, activity logging, virus scanning) |
| **Storage** | AWS S3 (documents, evidence, exports) |
| **Testing** | Vitest, Supertest, Testing Library, MSW |
| **Infrastructure** | Docker Compose, PostgreSQL RLS for tenant isolation |

## Folder Structure

```
├── backend/
│   ├── src/
│   │   ├── config/        # DB, Redis, env, constants
│   │   ├── middleware/     # Auth, RBAC, RLS, CSRF, rate limiting, validation
│   │   ├── models/        # Sequelize models
│   │   ├── migrations/    # Sequelize migrations
│   │   ├── seeds/         # DPDPA framework seed data
│   │   ├── routes/        # Express route files
│   │   ├── controllers/   # HTTP handlers (delegate to services)
│   │   ├── services/      # Business logic
│   │   ├── jobs/          # BullMQ job processors
│   │   ├── utils/         # Helpers, email, SMS, OTP, S3, logger
│   │   ├── validators/    # Joi schemas
│   │   └── app.js         # Express app setup
│   └── tests/
│       ├── unit/          # Service tests
│       ├── integration/   # API endpoint tests
│       ├── security/      # Auth, RBAC, RLS isolation tests
│       └── helpers/       # Test utilities
├── frontend/
│   ├── src/
│   │   ├── api/           # Axios client and service files
│   │   ├── components/    # Shared UI components
│   │   ├── context/       # Auth, Org, Notification, Branding contexts
│   │   ├── hooks/         # Custom React hooks
│   │   ├── layouts/       # Dashboard and Auth layouts
│   │   ├── pages/         # Feature-grouped page components
│   │   ├── routes/        # Route definitions with role guards
│   │   └── utils/         # Permissions, formatters, validators, constants
│   └── tests/
│       └── helpers/       # MSW server, render utilities
├── docker-compose.yml
├── CLAUDE.md              # Implementation rules for Claude Code
└── README.md
```

## Local Development Setup

### Prerequisites

- Node.js >= 20
- Docker and Docker Compose
- Git

### 1. Start infrastructure

```bash
docker compose up -d postgres redis
```

### 2. Backend setup

```bash
cd backend
cp .env.example .env
# Edit .env with your local credentials
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

The backend runs at **http://localhost:3000**.

### 3. Frontend setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend runs at **http://localhost:5173** and proxies API requests to the backend.

### 4. Full Docker setup (alternative)

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001
- PostgreSQL: localhost:5432
- Redis: localhost:6379

## Database Roles

| Role | Purpose |
|------|---------|
| `app_user` | Application queries — RLS enforced, tenant-scoped |
| `app_reporting` | Aggregate-only cross-tenant reads for dashboards |
| `app_platform_audit` | Row-level activity logs for platform admin |
| `app_migrator` | Schema migrations only — does NOT create views |
| `deployer` (CI/CD only) | Superuser for view creation/ownership — stored in secrets manager |

## Testing

### Backend

```bash
cd backend
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage report
```

### Frontend

```bash
cd frontend
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage report
```

## License

Proprietary. All rights reserved.
