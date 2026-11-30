# /book · verificación anti-bots (Cloudflare Turnstile)

## INTEGRATION(cloudflare-turnstile)

Pedido de Alexis (2026-11-30): comprobar que no sea un bot antes de enviar la solicitud (paso 5,
"Review & send"). Se suma al honeypot y a los límites por IP (`docs/api-public-booking.md`).

**Interruptor:** encendido solo si el backend tiene las dos claves. Sin ellas el formulario funciona
como antes y no se carga nada de Cloudflare. **No hace falta reconstruir la landing**: la site key
llega en `GET /api/public/catalog` (`settings.turnstileSiteKey`).

### Activarlo (3 pasos)

1. **Cloudflare** → *Turnstile → Add widget*: modo **Managed**, hostnames `photosbyareliii.com` (y el
   dominio temporal si se usa). Copia la *Site Key* y la *Secret Key*.
2. **`Backend/.env` del servidor**: `TURNSTILE_SITE_KEY=…` y `TURNSTILE_SECRET_KEY=…`.
3. Recrea la API (un rollout normal o `docker compose up -d api`). La CSP de `Frontend/nginx.conf` ya
   permite `challenges.cloudflare.com`; tiene que estar desplegada la imagen `web` con ese cambio.

En desarrollo, con las claves de prueba públicas de Cloudflare (ver `Backend/.env.example`):
site `1x00000000000000000000AA` + secret `1x0000000000000000000000000000000AA` siempre pasa;
site `2x00000000000000000000AB` + secret `2x0000000000000000000000000000000AA` siempre falla.

### Cómo funciona

| Parte | Qué hace |
|---|---|
| `Frontend/src/views/book/turnstile.ts` | carga el script al llegar al paso 5 y pinta el widget; cada token sirve una vez, así que tras un envío fallido se pide otro |
| `POST /api/public/bookings` | `turnstileToken` → `middlewares/bot-check.middleware.js` → `services/turnstile.js` (siteverify), antes de tocar la base |

| `details.code` | HTTP | Cuándo |
|---|---|---|
| `BOT_CHECK_FAILED` | 403 | sin token, vencido, usado o rechazado |
| `BOT_CHECK_UNAVAILABLE` | 503 | no se pudo preguntar a Cloudflare (8 s) o la secret key está mal |

### Dudas abiertas

- **D1.** Resuelta (2026-11-30): la política de privacidad menciona Turnstile en "Cookies and browser
  storage" (`privacy` en `Frontend/src/i18n/*.json`), con "may use" porque es un interruptor.
- **D2.** Si Cloudflare no responde, la solicitud **se rechaza** (el mensaje invita a escribir
  directamente). Dejar pasar en ese caso sería la alternativa.
- **D3.** No se envía `remoteip` (opcional). Conviene revisar en el servidor si el `nginx-proxy`
  compartido traduce la IP real detrás de Cloudflare: si no, `$remote_addr` es la de Cloudflare y los
  límites por IP de `/book` y del login se comparten entre visitantes. Sin comprobar.
- **D4.** El dominio donde se resolvió el token no se revisa en el backend; lo limita la lista de
  hostnames del widget en Cloudflare.
- **D5.** Sin ver en el navegador ni probado con claves reales.
