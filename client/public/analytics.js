// Cloudflare Web Analytics for the client portal (visits on the admin Overview —
// docs/overview-integraciones.md). This index.html also serves /login, which must not be counted,
// so the beacon is only added under /client/. A file, not inline, so the CSP stays script-src 'self'.
(function () {
  if (!location.pathname.startsWith("/client")) return;
  var s = document.createElement("script");
  s.defer = true;
  s.src = "https://static.cloudflareinsights.com/beacon.min.js";
  s.setAttribute("data-cf-beacon", '{"token": "08e4d182a6bb47638c3dcf8e465103c8"}');
  document.head.appendChild(s);
})();
