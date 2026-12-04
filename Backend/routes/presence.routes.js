import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { pongBody } from '../validators/user.schemas.js';
import { presencePong, presenceStream } from '../controllers/presence.controller.js';

const router = Router();

router.use(requireAdmin);

router.get('/stream', presenceStream);
router.post('/pong', validate(pongBody), presencePong);

export default router;
