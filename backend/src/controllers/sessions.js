import {
  listActiveSessions,
  revokeSession,
  revokeAllSessions,
  queryAuthEvents,
  logAuthEvent,
} from '../services/session.js';
import { revokeAllRefreshTokens } from '../services/auth.js';
import logger from '../utils/logger.js';

/**
 * GET /api/auth/sessions
 * Lists the current user's active sessions.
 */
export async function listSessionsHandler(req, res, next) {
  try {
    const sessions = await listActiveSessions(req.user.id);
    res.status(200).json({ data: sessions });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/auth/sessions/:id
 * Revokes a specific session.
 */
export async function revokeSessionHandler(req, res, next) {
  try {
    const revoked = await revokeSession(req.params.id, req.user.id);
    if (!revoked) {
      return res.status(404).json({
        error: 'Session not found or already revoked',
        correlationId: req.correlationId,
      });
    }

    await logAuthEvent({
      userId: req.user.id,
      emailOrPhone: req.user.email,
      eventType: 'logout',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: { sessionId: req.params.id, type: 'single_revoke' },
    });

    res.status(200).json({ message: 'Session revoked' });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/auth/sessions
 * Force logout all sessions for the current user.
 */
export async function revokeAllSessionsHandler(req, res, next) {
  try {
    const count = await revokeAllSessions(req.user.id);
    await revokeAllRefreshTokens(req.user.id);

    await logAuthEvent({
      userId: req.user.id,
      emailOrPhone: req.user.email,
      eventType: 'force_logout_all',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: { sessionsRevoked: count },
    });

    logger.info(`User ${req.user.id} force-logged out ${count} sessions`);

    res.status(200).json({ message: `${count} session(s) revoked` });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/events
 * Platform admin only — query auth events with filters.
 */
export async function listAuthEventsHandler(req, res, next) {
  try {
    const { user_id, event_type, from, to, page, limit } = req.query;
    const result = await queryAuthEvents({
      userId: user_id,
      eventType: event_type,
      from,
      to,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? Math.min(parseInt(limit, 10), 100) : 20,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
