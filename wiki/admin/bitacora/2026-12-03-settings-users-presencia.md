# 2026-12-03 · Settings → Users: admins, invitación por correo, bitácora y en línea

Pedido de Alexis: una pestaña **Users** en Settings con una tabla de los usuarios **administradores**,
crear y editar, ver la bitácora de cada uno en un modal y saber si está en línea y cuándo se conectó
por última vez — y antes de empezar, explicar cómo se hace un estado en línea preciso.

## Decisiones (de Alexis)

- Presencia con **conexión abierta (SSE)** + periodo de gracia + estado **Away**, no "activo hace N
  min". Explicación y límites: `docs/presencia.md`.
- Usuario nuevo: **le llega un correo para elegir su contraseña** (no contraseña temporal).
- Quitar a alguien = **desactivar con soft delete** (`User.deletedAt`), conservando su bitácora.

## Qué se hizo

- Migración `database/prisma/migrations/20261203183031_add_admin_users/` (`User.lastSeenAt`,
  `User.deletedAt`, `PasswordResetToken.purpose`, índice de ActivityEvent por actor).
- API `/api/admin/users` y `/api/admin/presence` (`docs/api-users.md`, `docs/presencia.md`).
- Login, sesión (`requireAuth`) y "Forgot password" rechazan a un admin desactivado.
- Inicios y cierres de sesión de admins quedan en ActivityEvent con dispositivo e IP
  (`Backend/services/activity.js`, `Backend/utils/user-agent.js`).
- Correo nuevo `account.team_invite` (EN/ES, bloqueado) y página `/client/reset-password` en el
  portal (sirve para la invitación y para "Forgot password"), con el checklist de contraseña
  extraído a `client/src/components/PasswordFields.jsx`.
- Admin: `admin/src/app/pages/settings/users/` (tabla con la estructura de la skill `admin-tables`,
  `UserDialog`, `ActivityDialog`), `slices/users`, `services/users.js`, `utils/presence.js`.

## Trampas encontradas

- **El correo de "Forgot password" salía sin enlace**: el link se guardaba en `secrets.resetUrl`
  pero `services/email/context.js` nunca lo pasaba a `reset.url`, y la página
  `/client/reset-password` no existía. Ahora ambos funcionan (`account.password_reset` pasó a
  `wired: true`) y `reset.expiresIn` se escribe en el idioma del correo con Luxon.
- **Prisma 7 no regenera el cliente con `migrate dev`**: después de migrar hay que correr
  `npx prisma generate` en `database/`, o el Backend falla con "Unknown field".
- **macOS no distingue mayúsculas**: un `settings/Users.jsx` que reexporta `./users` se importa a sí
  mismo y rompe el build. La ruta apunta a `settings/users/index.jsx` directamente.

## Verificación

| Qué | Cómo | Resultado |
|---|---|---|
| Crear, validar (teléfono, usuario, duplicados), editar | curl contra la API local | OK |
| Correo de invitación con enlace de 3 días | Mailpit local | OK |
| Revisar enlace, elegir contraseña, entrar | curl (`/auth/reset-password/check`, `/reset-password`, `/login`) | OK, `purpose: INVITE` |
| Online → Away → Offline tras 15 s, `lastSeenAt` | dos streams con `curl -N` + `pong` | OK |
| Desactivar: no a uno mismo, sesión abierta → 401, login rechazado; reactivar | curl | OK |
| Bitácora con target (booking/galería) y sign-in con IP | curl | OK |
| `npx eslint` + `npx vite build` | `admin/` y `client/` | OK |

**Sin verificar:** la UI en el navegador (tabla, modales, punto en vivo, página del enlace),
el cierre por pong perdido (70 s) en un navegador real, y SSE a través de nginx/Cloudflare en
producción. Queda en la base local un admin de prueba ("Sofia Test").

Relacionado: [[admin]], [[correos]], [[portal-cliente]].
