import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { endpointBody, subscriptionBody } from '../validators/push.schemas.js';
import { getKey, removeSubscription, saveSubscription, sendTest } from '../controllers/push.controller.js';

const router = Router();

router.use(requireAdmin);

router.get('/key', getKey);
router.put('/subscription', validate(subscriptionBody), saveSubscription);
router.delete('/subscription', validate(endpointBody), removeSubscription);
router.post('/test', validate(endpointBody), sendTest);

export default router;
