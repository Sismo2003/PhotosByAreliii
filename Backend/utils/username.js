// Usernames (User.username) — the third way to sign in, next to email and phone.
// Rules: 3–30 characters, a-z 0-9 . _ -, starting with a letter, stored lower-case. Starting with a
// letter and having no "@" means a username can never be mistaken for a phone number or an email,
// so the sign-in field can tell the three apart (identifierKind below).
import { toE164 } from './phone.js';

export const USERNAME_RULE = /^[a-z][a-z0-9._-]{2,29}$/;
export const USERNAME_HINT = 'A username has 3–30 letters, numbers, dots, dashes or underscores and starts with a letter';

/** "Alexis " → "alexis" (no validation). */
export const normalizeUsername = (value) => String(value ?? '').trim().toLowerCase();

export const isValidUsername = (value) => USERNAME_RULE.test(normalizeUsername(value));

/**
 * What someone typed in the sign-in field → { kind: 'email' | 'phone' | 'username', value } or null.
 * "@" → email; a valid phone (libphonenumber-js) → phone in E.164; else a valid username.
 */
export function parseIdentifier(input) {
  const typed = String(input ?? '').trim();
  if (!typed) return null;
  if (typed.includes('@')) return { kind: 'email', value: typed.toLowerCase() };
  const e164 = toE164(typed);
  if (e164) return { kind: 'phone', value: e164 };
  const username = normalizeUsername(typed);
  return USERNAME_RULE.test(username) ? { kind: 'username', value: username } : null;
}
