import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { activityQuery, createUserBody, updateUserBody } from '../validators/user.schemas.js';
import { createUser, deactivateUser, listUsers, reactivateUser, resendUserInvite, sendUserResetLink, updateUser, userActivity } from '../controllers/user.controller.js';

const router = Router();

router.use(requireAdmin);

router.get('/', listUsers);
router.post('/', validate(createUserBody), createUser);
router.patch('/:id', validate(updateUserBody), updateUser);
router.post('/:id/invite', resendUserInvite);
router.post('/:id/reset-link', sendUserResetLink);
router.post('/:id/deactivate', deactivateUser);
router.post('/:id/reactivate', reactivateUser);
router.get('/:id/activity', validate(activityQuery, 'query'), userActivity);

export default router;
