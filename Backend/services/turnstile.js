// INTEGRATION(cloudflare-turnstile): bot check of the public /book form (docs/turnstile-integracion.md).
// A switch: it is on only when BOTH keys are in the environment. Without them the form works as before
// (honeypot + rate limits). The browser gets the site key from GET /api/public/catalog, so turning it on
// or off never needs a rebuild of the landing.
import { TURNSTILE_SECRET_KEY, TURNSTILE_SITE_KEY } from '../config/main.js';
import { HttpError } from '../utils/http.js';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ACTION = 'book'; // same as Frontend/src/views/book/turnstile.ts
const TIMEOUT_MS = 8000;

const enabled = Boolean(TURNSTILE_SITE_KEY && TURNSTILE_SECRET_KEY);
if (!enabled && (TURNSTILE_SITE_KEY || TURNSTILE_SECRET_KEY)) {
  console.warn('[turnstile] off: set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY');
}

/** Public site key for the browser, or null while the check is off. */
export const turnstileSiteKey = () => (enabled ? TURNSTILE_SITE_KEY : null);

const failed = () => new HttpError(403, 'Complete the security check and try again.', { code: 'BOT_CHECK_FAILED' });
const unavailable = () => new HttpError(503, 'The security check isn’t available. Try again, or message me directly.', { code: 'BOT_CHECK_UNAVAILABLE' });

/**
 * Resolves when the request may go on; throws an HttpError otherwise. A token works once and lasts
 * 5 minutes. If Cloudflare can't be asked, the request is refused (the page offers text/email).
 * The visitor's IP is not sent: it is optional, and a wrong one (a proxy's) would count against them.
 */
export async function verifyTurnstile(token) {
  if (!enabled) return;
  if (!token) throw failed();

  let result;
  try {
    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({ secret: TURNSTILE_SECRET_KEY, response: token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    result = await res.json();
  } catch (error) {
    console.error('[turnstile] siteverify failed:', error.message);
    throw unavailable();
  }

  if (result?.success) {
    // A token solved for another form of the same widget doesn't count (test keys send no action).
    if (result.action && result.action !== ACTION) throw failed();
    return;
  }
  const codes = result?.['error-codes'] ?? [];
  // Our fault (wrong secret) or Cloudflare's: not something the visitor can fix by trying again.
  if (codes.some((c) => c === 'missing-input-secret' || c === 'invalid-input-secret' || c === 'internal-error')) {
    console.error('[turnstile] siteverify error:', codes.join(', '));
    throw unavailable();
  }
  throw failed();
}
