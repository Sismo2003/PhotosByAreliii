// "Chrome on macOS" from a User-Agent header, for the activity log (Settings → Users). Only a label
// for people to read: it is never used to decide anything.
const BROWSERS = [
  ['Edge', /Edg\//],
  ['Opera', /OPR\//],
  ['Samsung Internet', /SamsungBrowser\//],
  ['Firefox', /Firefox\/|FxiOS\//],
  ['Chrome', /Chrome\/|CriOS\//],
  ['Safari', /Safari\//],
];
const SYSTEMS = [
  ['iPhone', /iPhone/],
  ['iPad', /iPad/],
  ['Android', /Android/],
  ['Windows', /Windows/],
  ['macOS', /Mac OS X|Macintosh/],
  ['ChromeOS', /CrOS/],
  ['Linux', /Linux/],
];

const pick = (list, ua) => list.find(([, re]) => re.test(ua))?.[0] ?? null;

/** → "Chrome on macOS", "Safari on iPhone", or null when nothing is recognized. */
export function deviceLabel(userAgent) {
  const ua = String(userAgent ?? '');
  if (!ua) return null;
  const browser = pick(BROWSERS, ua);
  const system = pick(SYSTEMS, ua);
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system;
}
