import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { csrfProtect } from '../middleware/csrfProtect.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/me.js';
import {
  getProfileHandler,
  updateProfileHandler,
  listMySessionsHandler,
  revokeMySessionHandler,
} from '../controllers/me.js';

const router = Router();

router.get('/', auth, getProfileHandler);

router.patch(
  '/',
  auth,
  csrfProtect,
  validate(updateProfileSchema),
  updateProfileHandler
);

router.get('/sessions', auth, listMySessionsHandler);

router.delete(
  '/sessions/:id',
  auth,
  csrfProtect,
  revokeMySessionHandler
);

export default router;
