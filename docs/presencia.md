# Presencia — En línea / Ausente / Desconectado (Settings → Users)

Decidido con Alexis el 2026-12-03: el mismo modelo que Slack, Discord o Google Chat, en vez de
"activo en los últimos N minutos" (que marca desconectado a quien lee sin hacer clic y deja "en línea"
a quien ya cerró).

## Cómo funciona

1. Cada pestaña abierta del admin mantiene **una conexión SSE** (`GET /api/admin/presence/stream`,
   `admin/src/utils/presence.js`, arrancada en `app/contexts/auth/Provider.jsx`).
2. El servidor (`Backend/services/presence.js`, en memoria) cuenta las conexiones de cada persona:
   - **Online**: al menos una pestaña visible y usada (mouse, teclado, toque, scroll) en los últimos 5 min.
   - **Away**: pestañas abiertas pero todas ocultas o sin uso 5 min. La pestaña lo avisa con
     `POST /api/admin/presence/pong { connectionId, state: active|idle }` en cuanto cambia.
   - **Offline**: ninguna pestaña. Se decide **15 s** después de cerrar la última (recargar no
     parpadea) y entonces se guarda `User.lastSeenAt`.
3. **Conexiones muertas** (laptop dormida, wifi caído — no cierran el socket): el servidor manda
   `ping` cada 25 s y la pestaña contesta `pong`; sin respuesta en 70 s, la conexión se cierra.
   Peor caso para marcar offline a alguien que desapareció sin cerrar: ~85 s.
4. Los cambios se transmiten por el mismo stream (`presence`), así que la tabla se actualiza sola.
   `lastSeenAt` también se escribe al conectar y cada 5 min mientras está en línea.

## Límites conocidos

- En memoria: correcto con **una** instancia de la API (producción tiene una). Con varias, el mapa
  pasaría a Redis.
- Tras reiniciar la API (deploy), las pestañas se reconectan solas en ~3 s; quien no tenía pestaña
  abierta conserva su `lastSeenAt` de la base (puede tener hasta 5 min de atraso si la API se cayó
  sin avisar).
- nginx: `location /api/` ya tiene `proxy_buffering off` y 300 s de timeout; el ping de 25 s mantiene
  viva la conexión (también detrás de Cloudflare, cuyo límite es 100 s). La respuesta manda además
  `X-Accel-Buffering: no`. No hizo falta tocar `deploy/`.
