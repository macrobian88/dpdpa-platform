import { validateSessionActivity, logAuthEvent } from '../services/session.js';

/**
 * Middleware that checks session validity based on last_active_at timeout.
 * Applied after auth middleware on routes that need session enforcement.
 * If the user's JWT contains a sessionId, validates it; if timed out,
 * rejects the request and logs a session_expired event.
 * @returns {import('express').RequestHandler}
 */
export function sessionCheck() {
  return async (req, res, next) => {
    if (!req.user?.sessionId) {
      return next();
    }

    try {
      const { valid } = await validateSessionActivity(req.user.sessionId);
      if (!valid) {
        await logAuthEvent({
          userId: req.user.id,
          emailOrPhone: req.user.email || null,
          eventType: 'session_expired',
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
          metadata: { sessionId: req.user.sessionId },
        });

        return res.status(401).json({
          error: 'Session expired due to inactivity',
          code: 'SESSION_EXPIRED',
          correlationId: req.correlationId,
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
