# API — Settings → Users (`/api/admin/users`)

Solo admin (`requireAdmin`). Lista y administra a las personas que pueden entrar al admin; los
clientes nunca aparecen aquí. Código: `Backend/routes/user.routes.js`,
`Backend/controllers/user.controller.js`, `Backend/validators/user.schemas.js`. Presencia en línea:
`docs/presencia.md`.

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/` | Todos los admins (también desactivados) con `status`, `inviteExpiresAt` y `presence` |
| POST | `/` | `{ name, email, phone?, username? }` → crea la cuenta y manda la invitación. 201 |
| PATCH | `/:id` | Solo los campos que cambiaron. 409 si el email/teléfono/usuario ya lo usa alguien |
| POST | `/:id/invite` | Reenvía la invitación mientras no haya elegido contraseña (espera de 5 min) |
| POST | `/:id/reset-link` | Manda a otro admin el correo de "Forgot password" (enlace de 30 min). No a uno mismo, ni invitado, ni desactivado. Espera de 5 min; no gasta su límite diario |
| POST | `/:id/deactivate` | Soft delete. No a uno mismo ni al último admin activo |
| POST | `/:id/reactivate` | Quita el soft delete |
| GET | `/:id/activity?page&pageSize` | Bitácora: lo que hizo, más reciente primero (máx. 100 por página) |

## Fila (`GET /`)

```json
{ "id": 2, "name": "Sofia Example", "email": "sofia@example.com", "username": null,
  "phone": "(480) 555-0101", "phoneE164": "+14805550101", "isMe": false,
  "status": "active | invited | deactivated", "inviteExpiresAt": null,
  "presence": { "status": "online | away | offline", "since": "…", "lastSeenAt": "…" },
  "lastLoginAt": "…", "createdAt": "…", "deletedAt": null }
```

`status: invited` con `inviteExpiresAt: null` = la invitación expiró (el admin muestra "Invite expired").

## Invitación

- La cuenta nace con una contraseña aleatoria que nadie conoce (`invitedAt = ahora`).
- Se manda `account.team_invite` (catálogo de correos, `locked`) con un enlace de un solo uso a
  `/client/reset-password#t=…`, **válido 72 h**. Es la misma tabla `password_reset_tokens` con
  `purpose = INVITE`; un enlace nuevo invalida el anterior.
- Al elegir contraseña: `passwordChangedAt` se llena (deja de estar "Invited") y se registra
  `user.invite_accepted`. No se manda el aviso "tu contraseña cambió".

## Contraseñas

- **La tuya:** en tu fila, "Change password" → `POST /api/auth/change-password { currentPassword, newPassword }`
  (el mismo endpoint de los clientes, ahora también para admins; la regla "sin tu nombre" usa `User.name`).
  Corta todas las demás sesiones, manda `account.password_changed` y registra `auth.password_changed`.
  Después el admin cierra sesión y abre `/login?login_hint=<email>&password=updated`: el correo ya
  viene escrito y el foco queda en la contraseña (`client/src/app/pages/auth/SignIn.jsx`).
- **La de otro:** "Send reset link" (solo `status: active` y no tú) → `POST /:id/reset-link`, registra
  `user.reset_sent`.

## Desactivar (soft delete)

`User.deletedAt` = ahora. Efectos: el login responde igual que una cuenta inexistente,
`requireAuth` rechaza sus sesiones abiertas en la siguiente petición, sus pestañas pierden la
conexión de presencia al instante, y los enlaces pendientes (invitación/reset) se anulan. Su
bitácora se conserva.

## Bitácora

Son los `ActivityEvent` con `actorType = ADMIN` y `actorId = id`. Ya existían los de reservas,
clientes, galerías y ajustes; ahora también: `auth.signed_in`, `auth.signed_out` (con dispositivo e
IP), `auth.password_reset`, `auth.password_changed`, `user.created`, `user.updated`, `user.invite_sent`, `user.reset_sent`,
`user.invite_accepted`, `user.deactivated`, `user.reactivated`. Cada fila trae `target`
(`booking` / `client` / `gallery`) cuando el evento apunta a algo.
