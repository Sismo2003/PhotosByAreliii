// Phone numbers — project rule: always libphonenumber-js (never regex or string slicing).
// Same helpers as client/src/utils/phone.js and admin/src/utils/phone.js; default country US.
import { AsYouType, getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

export const DEFAULT_COUNTRY: CountryCode = "US";

export function parsePhone(input?: string | null, country: CountryCode = DEFAULT_COUNTRY) {
  if (!input) return null;
  const phone = parsePhoneNumberFromString(String(input), country);
  return phone?.isPossible() ? phone : null;
}

/** "(480) 555-0100" for US numbers, "+52 55 1234 5678" for others. */
export function formatPhone(input?: string | null, country: CountryCode = DEFAULT_COUNTRY) {
  const phone = parsePhone(input, country);
  if (!phone) return input ?? "";
  return phone.country === country ? phone.formatNational() : phone.formatInternational();
}

/** "tel:+14805550100". */
export const telHref = (input?: string | null) => {
  const e164 = parsePhone(input)?.number;
  return e164 ? `tel:${e164}` : undefined;
};

/** "sms:+14805550100?&body=…" (the "?&" form works on both iOS and Android). */
export const smsHref = (input?: string | null, body = "") => {
  const e164 = parsePhone(input)?.number;
  return e164 ? `sms:${e164}${body ? `?&body=${encodeURIComponent(body)}` : ""}` : undefined;
};

// ─── Country selector (/book) ────────────────────────────────────────────

/** Listed first in the selector; the rest follow by name. */
const PREFERRED: CountryCode[] = ["US", "MX", "CA"];

/** "🇺🇸" — the two regional-indicator letters of an ISO country code. */
export const flagOf = (country: string) => String.fromCodePoint(...[...country].map((c) => 0x1f1a5 + c.charCodeAt(0)));

export const toCountry = (value?: string | null): CountryCode => (getCountries().includes(value as CountryCode) ? (value as CountryCode) : DEFAULT_COUNTRY);

export const dialCode = (country: CountryCode) => `+${getCountryCallingCode(country)}`;

/** Every country for a <select>, named in the page language. */
export function countryOptions(lang: string) {
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const rank = (c: CountryCode) => (PREFERRED.includes(c) ? PREFERRED.indexOf(c) : PREFERRED.length);
  return getCountries()
    .map((country) => ({ country, name: names.of(country) ?? country }))
    .sort((a, b) => rank(a.country) - rank(b.country) || a.name.localeCompare(b.name, lang))
    .map(({ country, name }) => ({ country, label: `${flagOf(country)} ${name} (${dialCode(country)})` }));
}

/** Format while typing, in the country's national style. */
export const formatAsTyped = (input: string, country: CountryCode) => new AsYouType(country).input(input);

/**
 * A number typed or autofilled with its own prefix ("+52 55…"): the country it belongs to and the national
 * form to leave in the field (the prefix is already shown by the selector). Null until it is complete.
 */
export function splitInternational(input: string) {
  if (!input.trim().startsWith("+")) return null;
  const phone = parsePhoneNumberFromString(input);
  if (!phone?.country || !phone.isValid()) return null;
  return { country: phone.country, national: phone.formatNational() };
}

/**
 * What is sent and shown for (selected country, typed text). The API reads a number without prefix as US,
 * so any other calling code goes out in international form.
 */
export function withPrefix(input: string, country: CountryCode) {
  const phone = parsePhoneNumberFromString(input, country);
  if (!phone || phone.countryCallingCode === getCountryCallingCode(DEFAULT_COUNTRY)) return input.trim();
  return phone.formatInternational();
}
