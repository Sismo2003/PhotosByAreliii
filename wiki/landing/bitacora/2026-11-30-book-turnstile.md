---
fecha: 2026-11-30
tema: landing
---

# /book: verificación anti-bots y catálogo en desarrollo

Pedido de Alexis. Parte de [[landing]]; el envío viene de [[2026-11-10-book-flujo-real]].

## Decisiones

- Cloudflare Turnstile en el paso 5, como interruptor `INTEGRATION(cloudflare-turnstile)`: activo solo
  con `TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY` en `Backend/.env`. Detalle, activación y dudas
  abiertas: `docs/turnstile-integracion.md`.
- Alexis pidió mencionarlo en la política de privacidad (EN/ES); `LEGAL_UPDATED` ya era 2026-11-30.
- La site key llega por `/api/public/catalog`, no como variable de build.
- Aparte: `astro dev` respondía 404 a `/api/*` (`trailingSlash: "always"` va antes del proxy). Se relaja
  solo en desarrollo (`Frontend/astro.config.mjs`).

## Verificado

- API con las claves de prueba de Cloudflare: apagado, con una sola clave, pasa, falla y secret errónea.
- `astro build` de la landing.

## Sin verificar

- El widget en el navegador (ni mobile ni desktop) y la CSP en nginx. Sin desplegar.
