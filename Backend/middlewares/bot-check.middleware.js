// Bot check of a public form (services/turnstile.js). Goes after validate(): reads the clean body.
import { verifyTurnstile } from '../services/turnstile.js';
import { sendError } from '../utils/http.js';

export async function botCheck(req, res, next) {
  try {
    await verifyTurnstile(req.valid.body.turnstileToken);
    next();
  } catch (error) {
    return sendError(res, error, 'Failed to send the request');
  }
}
