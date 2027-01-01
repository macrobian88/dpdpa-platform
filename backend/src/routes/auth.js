import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { csrfProtect } from '../middleware/csrfProtect.js';
import { auth } from '../middleware/auth.js';
import { authLimiter, otpLimiter } from '../middleware/rateLimiter.js';
import { requestOtpSchema, verifyOtpSchema } from '../validators/auth.js';
import {
  requestOtpHandler,
  verifyOtpHandler,
  refreshTokenHandler,
  logoutHandler,
  heartbeatHandler,
} from '../controllers/auth.js';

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
  csrfProtect,
  logoutHandler
);

router.get(
  '/heartbeat',
  auth,
  heartbeatHandler
);

export default router;
