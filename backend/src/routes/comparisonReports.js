import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { compareAuditsSchema, compareOrgsSchema } from '../validators/comparisonReports.js';
import { compareAuditsHandler, compareOrgsHandler } from '../controllers/comparisonReports.js';

const router = Router();

router.get(
  '/compare-audits',
  auth,
  validate(compareAuditsSchema, 'query'),
  compareAuditsHandler
);

router.get(
  '/compare-orgs',
  auth,
  validate(compareOrgsSchema, 'query'),
  compareOrgsHandler
);

export default router;
