// The sign-in field takes an email, a phone number OR a username (studio accounts only; the page
// never mentions it, so labels, placeholder, icon and errors talk about email or phone). While typing we only need to know
// which one it is going to be:
//   - anything with "@" is an email;
//   - only digits and phone punctuation (+ ( ) - . space) is a phone;
//   - anything else (it starts with a letter) is a username.
// The phone itself is formatted and validated with libphonenumber-js (utils/phone.js) — this only
// picks the path. Same rules as Backend/utils/username.js.
import { formatPhoneInput } from "utils/phone";

const PHONE_CHARS = /^[\d\s()+.-]*$/;
export const USERNAME_RULE = /^[a-z][a-z0-9._-]{2,29}$/;

/** "phone" | "email" | "username" | null (nothing typed yet, or just "+"). */
export function identifierKind(value = "") {
  const v = String(value).trim();
  if (!v) return null;
  if (v.includes("@")) return "email";
  if (PHONE_CHARS.test(v)) return /\d/.test(v) ? "phone" : null;
  return "username";
}

export const isValidUsername = (value = "") => USERNAME_RULE.test(String(value).trim().toLowerCase());

/** What the field shows after a keystroke: a phone formatted as you type, otherwise without spaces. */
export function formatIdentifierInput(next, previous = "") {
  const kind = identifierKind(next);
  if (kind === "phone") return formatPhoneInput(next, previous);
  return String(next).replace(/\s/g, ""); // emails and usernames never have spaces
}
