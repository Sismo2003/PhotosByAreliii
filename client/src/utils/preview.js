// "Preview as client" (docs/portal-cliente-plan.md §5). The admin opens
// /client/galleries/<slug>?preview=<clientId> in a new tab; from then on this tab is that client's
// portal, read only. The id lives in sessionStorage (this tab only) so in-app navigation and a reload
// keep it. The server decides everything: it only honors the id for an ADMIN session, and only GETs.
const KEY = "previewClientId";

function readInitial() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("preview");
    if (fromUrl && /^\d+$/.test(fromUrl)) {
      sessionStorage.setItem(KEY, fromUrl);
      return fromUrl;
    }
    const saved = sessionStorage.getItem(KEY);
    return saved && /^\d+$/.test(saved) ? saved : null;
  } catch {
    return null;
  }
}

export const previewClientId = readInitial();
export const isPreview = Boolean(previewClientId);

/** Plain URLs (<img src>, ZIP, original, .ics) can't carry the header: the id goes in the query. */
export function withPreview(url) {
  if (!previewClientId) return url;
  return `${url}${url.includes("?") ? "&" : "?"}preview=${previewClientId}`;
}

/** Leave the preview: forget the id in this tab, close the tab the admin opened (or go back to the studio). */
export function exitPreview(href) {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* private mode: nothing saved */
  }
  window.close(); // only works for the tab the admin opened; otherwise the line below runs
  window.location.replace(href);
}
