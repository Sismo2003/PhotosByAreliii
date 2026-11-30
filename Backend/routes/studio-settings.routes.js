import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { studioBody } from '../validators/studio.schemas.js';
import { getStudioSettings, saveStudioSettings } from '../controllers/studio-settings.controller.js';

const router = Router();

router.use(requireAdmin);

router.get('/studio', getStudioSettings);
router.put('/studio', validate(studioBody), saveStudioSettings);

export default router;
