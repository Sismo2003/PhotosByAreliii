// Checks on an email address that don't depend on who has an account — so they can be answered to
// anybody without revealing whether the address is registered (docs/recuperar-password-plan.md §3):
// the format, a common typo in the domain, and a domain that can't receive mail.
import { promises as dns } from 'node:dns';

// Simple shape check (the forms validate with yup first): something@domain.tld, no spaces.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Misspelled domain → the one they meant.
const TYPOS = {
  'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yahoo.co': 'yahoo.com',
  'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com', 'icloud.con': 'icloud.com', 'icoud.com': 'icloud.com',
};

const DNS_TIMEOUT_MS = 3000;
const NO_DOMAIN = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

const withTimeout = (promise) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), DNS_TIMEOUT_MS).unref?.())]);

async function domainReceivesMail(domain) {
  try {
    const mx = await withTimeout(dns.resolveMx(domain));
    if (mx.length) return true;
  } catch (error) {
    if (!NO_DOMAIN.has(error.code)) return true; // DNS trouble on our side: don't block the person
  }
  // No MX: mail can still go to the domain's own address (RFC 5321 §5.1).
  try {
    return (await withTimeout(dns.resolve4(domain))).length > 0;
  } catch (error) {
    return !NO_DOMAIN.has(error.code);
  }
}

/**
 * null when the address looks deliverable, else { code, suggestion? }:
 * EMAIL_INVALID · EMAIL_TYPO (with the domain they probably meant) · EMAIL_DOMAIN (can't receive mail).
 */
export async function checkEmailAddress(email) {
  const value = String(email ?? '').trim().toLowerCase();
  if (!EMAIL_SHAPE.test(value)) return { code: 'EMAIL_INVALID' };
  const [local, domain] = [value.slice(0, value.lastIndexOf('@')), value.slice(value.lastIndexOf('@') + 1)];
  if (TYPOS[domain]) return { code: 'EMAIL_TYPO', suggestion: `${local}@${TYPOS[domain]}` };
  if (!(await domainReceivesMail(domain))) return { code: 'EMAIL_DOMAIN' };
  return null;
}
