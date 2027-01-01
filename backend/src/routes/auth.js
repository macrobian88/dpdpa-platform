import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { csrfProtect } from '../middleware/csrfProtect.js';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { authLimiter, otpLimiter } from '../middleware/rateLimiter.js';
import { requestOtpSchema, verifyOtpSchema } from '../validators/auth.js';
import {
  requestOtpHandler,
  verifyOtpHandler,
  refreshTokenHandler,
  logoutHandler,
  heartbeatHandler,
} from '../controllers/auth.js';
import {
  listSessionsHandler,
  revokeSessionHandler,
  revokeAllSessionsHandler,
  listAuthEventsHandler,
} from '../controllers/sessions.js';

const router = Router();

router.post(
  '/request-otp',
  otpLimiter,
  validate(requestOtpSchema),
  requestOtpHandler
);

router.post(
  '/verify-otp',
  authLimiter,
  validate(verifyOtpSchema),
  verifyOtpHandler
);

router.post(
  '/refresh',
  authLimiter,
  csrfProtect,
  refreshTokenHandler
);

router.post(
  '/logout',
  auth,
  csrfProtect,
  logoutHandler
);

router.get(
  '/heartbeat',
  auth,
  heartbeatHandler
);

router.get(
  '/sessions',
  auth,
  csrfProtect,
  listSessionsHandler
);

router.delete(
  '/sessions/:id',
  auth,
  csrfProtect,
  revokeSessionHandler
);

router.delete(
  '/sessions',
  auth,
  csrfProtect,
  revokeAllSessionsHandler
);

router.get(
  '/events',
  auth,
  authorize('platform_admin'),
  listAuthEventsHandler
);

export default router;
