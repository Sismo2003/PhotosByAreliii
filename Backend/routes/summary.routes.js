import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { getSummary } from '../controllers/summary.controller.js';

const router = Router();

router.get('/', requireAdmin, getSummary);

export default router;
