# Overview · integraciones pendientes

## INTEGRATION(cloudflare-analytics): visitas al sitio

Decisión del usuario (2026-10-05): usar **Cloudflare Web Analytics** (gratis, sin cookies ni
banner) y no Google Analytics.

**Qué cuenta el widget:** "visits" de Cloudflare, que son las páginas vistas que empiezan una
visita. Es decir, alguien que cae en cualquier ruta del sitio llegando desde fuera (Google,
Instagram, un enlace o escribiendo la URL). Abajo del número también se muestran las páginas
vistas en total.

### Receta (3 pasos)

1. **Cloudflare:** en *Analytics & Logs → Web Analytics*, el sitio `photosbyareliii.com` va en
   **JS snippet installation**, no en *Automatic setup*. La automática se inyectaría en todas las
   rutas (también `/admin`) y, de hecho, en producción no llegó a inyectarse nunca (por eso el
   widget marcaba 0 el 2026-12-08).
2. **Beacon a mano, solo en `/` y `/client`** (token público `08e4d182…`):
   - Landing: `Frontend/src/layouts/Layout.astro`, antes de `</body>` (todas las páginas públicas).
   - Portal: `client/public/analytics.js`, cargado desde `client/index.html`. Ese HTML también
     sirve `/login`, así que el script solo agrega el beacon si la ruta empieza con `/client`.
   - `admin/` no lo lleva: sus visitas no cuentan.
   - CSP: `Frontend/nginx.conf` y `client/nginx.conf` permiten `https://static.cloudflareinsights.com`
     en `script-src` y `https://cloudflareinsights.com` en `connect-src`. Sin eso el navegador bloquea
     el beacon sin avisar y el contador se queda en 0.
3. **Backend:** en `Backend/.env` (o en el `.env` del despliegue) define:
   - `CF_ACCOUNT_ID`: el Account ID, a la derecha en el dashboard.
   - `CF_SITE_TAG`: el *site tag* del sitio. Se ve en la URL o en *Manage site*; no es el token
     del beacon.
   - `CF_API_TOKEN`: *My Profile → API Tokens → Create Token → Custom*, con el permiso
     **Account → Account Analytics → Read**.

   En el servidor ese archivo es `Backend/.env` (lo carga `api` en `deploy/docker-compose.yml`);
   recrea el contenedor `api` para que lea las variables. El widget pasa de "Not connected" al número.

Código: `Backend/services/cloudflare-analytics.js` (consulta GraphQL
`rumPageloadEventsAdaptiveGroups`, caché de 10 min) y
`admin/src/app/pages/overview/VisitsWidget.jsx`.

### Dudas abiertas (para quien lo conecte)

- **D1.** La consulta GraphQL se escribió según la documentación de Cloudflare y **no se ha
  probado contra una cuenta real**. Si responde error, revisa en el GraphQL explorer de
  Cloudflare:
  - el nombre del filtro (`siteTag`);
  - `orderBy: [date_ASC]`;
  - el límite de días del plan gratis (hasta ahora, 6 meses de historia y rangos por consulta
    limitados).
- **D2.** `date` de Cloudflare está en UTC; el corte "últimos 30 días" se calcula desde el día
  del estudio. Puede haber unas horas de diferencia en los bordes, lo cual se consideró
  aceptable.
- **D3.** Los bots que Cloudflare no filtra cuentan como visitas.
- **D4.** No hay desglose por ruta. Si Areli quiere ver las páginas más visitadas, se agrega
  `dimensions { requestPath }` a la misma consulta.
