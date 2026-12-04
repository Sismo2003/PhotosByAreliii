import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { changePassword, checkResetLink, forgotPassword, login, logout, me, resetPasswordWithLink } from '../controllers/auth.controller.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// Wrong "current password" guesses from a signed-in session: 5 per 15 minutes per account.
// Only wrong guesses count (the controller flags them) — not form mistakes, not successes.
// In memory, so it resets when the API restarts.
const changePasswordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  requestWasSuccessful: (_req, res) => !res.locals.wrongPassword,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user.id}`,
  handler: (_req, res) =>
    res.status(429).json({ error_message: 'Too many attempts. Try again in a few minutes.', message: 'Too many requests', error: true }),
});

// Per IP, on top of the per-email/phone limits in services/password-reset.js (those live in the
// database): stops one connection from sweeping many addresses. In memory.
const perIp = (name, windowMs, limit) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => `${name}:${ipKeyGenerator(req.ip)}`,
    handler: (_req, res) =>
      res.status(429).json({ error_message: 'Too many requests from this connection. Try again later.', message: 'Too many requests', error: true, details: { code: 'RATE_LIMITED' } }),
  });
const forgotLimit = perIp('forgot', 60 * 60 * 1000, 20);
const resetLimit = perIp('reset', 15 * 60 * 1000, 10);

router.post('/login', login);
router.post('/logout', optionalAuth, logout);
router.get('/me', requireAuth, me);
router.post('/change-password', requireAuth, changePasswordLimit, changePassword);
router.post('/forgot-password', forgotLimit, forgotPassword);
router.post('/reset-password/check', resetLimit, checkResetLink);
router.post('/reset-password', resetLimit, resetPasswordWithLink);

export default router;
