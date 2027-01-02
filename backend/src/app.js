import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import env from './config/env.js';
import { testConnection } from './config/db.js';
import { testRedisConnection } from './config/redis.js';
import { warmTenantCacheFromDb } from './services/tenant.js';
import logger from './utils/logger.js';
import './models/index.js';

// Patch Express 4 Router.Layer to auto-catch async handler rejections.
// Without this, async route handlers that reject go unhandled in Express 4.
import Layer from 'express/lib/router/layer.js';
const _origHandle = Layer.prototype.handle_request;
Layer.prototype.handle_request = function patchedHandle(req, res, next) {
  const fn = this.handle;
  if (fn.length > 3) return next();
  try {
    const ret = fn(req, res, next);
    if (ret && typeof ret.catch === 'function') ret.catch(next);
  } catch (err) {
    next(err);
  }
};

import { correlationId } from './middleware/correlationId.js';
import { globalLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';

import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import orgUsersRoutes from './routes/orgUsers.js';
import meRoutes from './routes/me.js';
import organizationsRoutes from './routes/organizations.js';
import orgExportRoutes from './routes/orgExport.js';
import frameworkRoutes, { controlRouter, controlMoveRouter, questionRouter } from './routes/frameworks.js';
import auditRoutes, { orgAuditRouter } from './routes/audits.js';
import auditScheduleRoutes, { orgScheduleRouter } from './routes/auditSchedules.js';
import auditResponseRoutes from './routes/auditResponses.js';
import auditDelegateRoutes from './routes/auditDelegates.js';
import auditSignoffRoutes from './routes/auditSignoffs.js';
import { auditQueryRouter, queryRouter } from './routes/auditQueries.js';
import notificationRoutes from './routes/notifications.js';
import queryTemplateRoutes from './routes/queryTemplates.js';
import dashboardRoutes from './routes/dashboard.js';
import auditReportRoutes from './routes/auditReport.js';
import { auditGapRouter, remediationRouter } from './routes/gapAnalysis.js';
import comparisonReportRoutes from './routes/comparisonReports.js';
import scheduledReportRoutes from './routes/scheduledReports.js';
import activityLogRoutes from './routes/activityLogs.js';
import { auditEvidenceRouter, evidenceRouter } from './routes/evidence.js';
import { platformTemplateRouter, tenantTemplateRouter, controlTemplateRouter, templateDownloadRouter } from './routes/evidenceTemplates.js';
import { platformSettingsRouter, orgSettingsRouter } from './routes/settings.js';
import brandingRouter from './routes/branding.js';
import adminUsersRoutes from './routes/adminUsers.js';

const app = express();

// ---------------------------------------------------------------------------
// Global middleware chain (order per spec)
// ---------------------------------------------------------------------------

// 1. Cookie parsing — first, so CSRF and auth can read cookies
app.use(cookieParser());

// 2. Correlation ID — so every log and response carries it
app.use(correlationId);

// 3. Security headers
app.use(helmet());

// 4. CORS — credentials: true for httpOnly cookies
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Correlation-ID'],
  })
);

// 5. Body parsing
app.use(express.json({ limit: '10mb' }));

// 6. Request logging (winston stream)
const winstonStream = { write: (message) => logger.http(message.trim()) };
app.use(morgan('combined', { stream: winstonStream }));

// 7. Global rate limiter
app.use(globalLimiter);

// ---------------------------------------------------------------------------
// Routes
// Per-route middleware applied in route files in this order:
//   auth → resolveOrg → authorize → resolveTenant → csrfProtect →
//   resolveAudit → validate → lockCheck
// ---------------------------------------------------------------------------

app.use('/api/admin', adminUsersRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/me', meRoutes);
app.use('/api/orgs/:orgId/users', orgUsersRoutes);
app.use('/api/organizations', organizationsRoutes);
app.use('/api/organizations/:orgId/export', orgExportRoutes);
app.use('/api/frameworks', frameworkRoutes);
app.use('/api/sections/:sectionId/controls', controlRouter);
app.use('/api/controls/:controlId', controlMoveRouter);
app.use('/api/controls/:controlId/questions', questionRouter);
app.use('/api/audits', auditRoutes);
app.use('/api/orgs/:orgId/audits', orgAuditRouter);
app.use('/api/audit-schedules', auditScheduleRoutes);
app.use('/api/organizations/:orgId/audit-schedules', orgScheduleRouter);
app.use('/api/audits', auditResponseRoutes);
app.use('/api/audits', auditDelegateRoutes);
app.use('/api/audits', auditSignoffRoutes);
app.use('/api/audits', auditQueryRouter);
app.use('/api/queries', queryRouter);
app.use('/api/notifications', notificationRoutes);
app.use('/api/query-templates', queryTemplateRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/audits', auditReportRoutes);
app.use('/api/audits', auditGapRouter);
app.use('/api/remediation', remediationRouter);
app.use('/api/reports', comparisonReportRoutes);
app.use('/api/scheduled-reports', scheduledReportRoutes);
app.use('/api/activity-logs', activityLogRoutes);
app.use('/api/audits', auditEvidenceRouter);
app.use('/api/evidence', evidenceRouter);
app.use('/api/platform-evidence-templates', platformTemplateRouter);
app.use('/api/evidence-templates', tenantTemplateRouter);
app.use('/api/controls/:controlId/templates', controlTemplateRouter);
app.use('/api/evidence-templates', templateDownloadRouter);
app.use('/api/settings/platform', platformSettingsRouter);
app.use('/api/organizations/:orgId/settings', orgSettingsRouter);
app.use('/api/organizations/:orgId/branding', brandingRouter);

// ---------------------------------------------------------------------------
// 404 catch-all
// ---------------------------------------------------------------------------
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ---------------------------------------------------------------------------
// Global error handler — must be last
// ---------------------------------------------------------------------------
app.use(errorHandler);

// ---------------------------------------------------------------------------
// Server startup
// ---------------------------------------------------------------------------
if (process.env.NODE_ENV !== 'test') {
  const PORT = env.PORT;

  const start = async () => {
    await testConnection();
    await testRedisConnection();
    await warmTenantCacheFromDb();

    app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT} [${env.NODE_ENV}]`);
    });
  };

  start().catch((err) => {
    logger.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
