// The logo — ONE place to change it for the landing, the client portal (and /login) and the admin.
// Paths are relative to this folder (shared/). To swap the logo: drop the new files in shared/brand/
// and edit the two paths below; every page picks them up on the next build. Transparent PNGs,
// about 3:1 wide, sized by height in each app.
// Tracked in git on purpose (unlike shared/site.js): it holds no private data, and CI builds work
// without the SITE_JS_B64 secret being re-encoded.

// The app icon (browser tab + home screen) is the logo's own script "P", white on `ink` (#151515),
// square corners. Source set in shared/brand/icons/; `node shared/brand/sync-icons.mjs` copies it
// into Frontend/, admin/ and client/ public/.

export const LOGO = {
  // Dark ink, for light backgrounds (the default theme and the landing).
  onLight: "brand/logo-on-light.png",
  // Light ink, for the dark theme of the portals.
  onDark: "brand/logo-on-dark.png",
};

// Small-size lockup (the admin's sidebar and headers, ≤ 56 px tall): only the script, cropped and
// pre-scaled to 144 px tall (Lanczos), with "PHOTOGRAPHY" set as live text below it. At those sizes
// the word inside the full PNG would be ~4 px tall and unreadable. Regenerate both from the files
// above when the logo changes (crop rows above "PHOTOGRAPHY", trim, resize to 144 px tall).
export const LOGO_SCRIPT = {
  onLight: "brand/logo-script-on-light.png",
  onDark: "brand/logo-script-on-dark.png",
};
