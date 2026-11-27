import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { actionBody, listQuery, readQuery, sendBody } from '../validators/mail.schemas.js';
import { downloadAttachment, getFolders, getMessage, getMessages, postAction, postSend } from '../controllers/mail.controller.js';

const router = Router();

router.use(requireAdmin);

router.get('/folders', getFolders);
router.get('/messages', validate(listQuery, 'query'), getMessages);
router.get('/messages/:uid', validate(readQuery, 'query'), getMessage);
router.get('/messages/:uid/attachments/:index', validate(readQuery, 'query'), downloadAttachment);
router.post('/actions', validate(actionBody), postAction);
router.post('/send', validate(sendBody), postSend);

export default router;
