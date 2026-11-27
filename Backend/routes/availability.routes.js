import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { dayBody, weekBody } from '../validators/availability.schemas.js';
import { getWeek, saveDay, saveWeek } from '../controllers/availability.controller.js';

const router = Router();

router.use(requireAdmin);

router.get('/week', getWeek);
router.put('/week', validate(weekBody), saveWeek);
router.put('/days/:date', validate(dayBody), saveDay);

export default router;
