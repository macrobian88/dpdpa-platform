import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';

const router = Router();

/**
 * @route GET /api/health
 * @description Health-check endpoint — reports DB, Redis, and S3 status
 * @access Public
 */
router.get('/', getHealth);

export default router;
