# Plan — Recuperar y cambiar contraseña (portal del cliente y Areli)

> Estado: **plan, sin implementar** (2026-11-17). Cierra el pendiente de `docs/portal-cliente-plan.md` §11.
> Skills a seguir: `auth-gallery`, `client-portal`, `backend`, `db-migrations`, `admin-tables` (si aplica), `bitacora` (al terminar).

## 0. Cómo funciona hoy (lo que ya existe)

| Pieza | Estado |
|---|---|
| `User` (login) vs `Client` (perfil) | Separados. Crear un cliente a mano **no crea `User`**. El `User` nace en `issueTemporaryLogin()` (`Backend/services/email/login.js`) cuando se **envía** "Your photos are ready". |
| Login `/api/auth/login` | Email o teléfono + contraseña. Sin `User` o cliente borrado → `401 Invalid credentials` (misma respuesta que una cuenta inexistente). |
| Primera contraseña | `mustChangePassword` → `/client/welcome` → `POST /api/auth/change-password` sin contraseña actual. |
| Cambio posterior | **El backend ya lo soporta** (`changePassword` con `currentPassword`, rate limit, mata otras sesiones vía `passwordChangedAt`, envía `account.password_changed`). **Falta la UI** en `/client/profile`. |
| Reset | Modelo `PasswordResetToken` ya en el schema (sin usar). Plantilla `account.password_reset` ya en `Backend/emails/defaults.js` (`wired: false`). En `SignIn.jsx` solo hay el texto "mándale un mensaje a Areli". |
| Outbox de correos | `EmailOutbox` guarda `status` (`PENDING/SENDING/SENT/FAILED/…`), `lastError`, `attempts` y `bouncedAt` (rebotes por IMAP). Es la base para analizar errores (§3). |

### Cliente creado a mano, sin galería
- No tiene `User` → nadie puede entrar. En `/login` recibe el mismo "Invalid credentials" que un email inventado.
- En "Forgot password" se trata **igual que un email que no existe** (§2): no se crea token, no se envía nada,
  la pantalla responde igual y cuenta los mismos 5 min. El reset **nunca crea cuentas**.

## 1. Decisiones (Alexis, 2026-11-17)

1. **Respuesta igual** exista o no la cuenta, con la misma espera de 5 min.
2. Se envía solo si existe `User` y: `CLIENT` con cliente no borrado, o `ADMIN` (**Areli también puede recuperar**).
3. Email o teléfono (como el login); el enlace va **siempre al email del `User`**. Sin SMS.
4. Token: 32 bytes aleatorios (base64url); en la base solo el **SHA-256**. **Vida: 30 min únicamente. Un solo uso.**
   Cada envío nuevo invalida los enlaces anteriores sin usar.
5. Enlace con el token en el **fragmento** (`/client/reset-password#t=…`): no llega a nginx ni a logs.
   La página manda `Referrer-Policy: no-referrer`.
6. Al restablecer: mismas 4 reglas de contraseña, `passwordChangedAt = ahora` (cierra **todas** las sesiones),
   `mustChangePassword = false`, y **se redirige a `/login`** con el aviso "Password updated — sign in". No se inicia sesión.
7. Se envía `account.password_changed` (aviso de seguridad), también a Areli.
8. `account.password_reset` es `switch: 'locked'`: sale aunque el interruptor general de correos esté apagado.
9. **Límites de envío** (§2): 1 solicitud cada 5 min; máximo 5 en 24 h.
10. **Botón "Send reset link"** en la ficha del cliente del admin (§5).

## 2. Límites de envío

Se cuentan **por identificador** (email en minúsculas o teléfono en E.164), no por cuenta, para que un email
inexistente se comporte exactamente igual que uno real. Se guardan en la base (no en memoria: un reinicio
de la API no debe borrar el bloqueo).

| Regla | Comportamiento |
|---|---|
| **Espera de 5 min** | Tras una solicitud aceptada, la siguiente para ese identificador da `429 COOLDOWN` con `retryAt`. El botón **"Resend"** se habilita solo al llegar a `retryAt` (cuenta regresiva en pantalla). |
| **Máximo 5 en 24 h** | Si ya hay 5 solicitudes aceptadas dentro de 24 h, se bloquea **hasta 24 h después de la última** (`429 DAILY_LIMIT`, `retryAt`). Pantalla: "You've asked for too many links. Try again on <fecha y hora de Phoenix>, or message Areli." |
| **Email que no tenemos** | **Ni se intenta**: no hay token ni correo. Se registra la solicitud igual y se aplica la misma espera de 5 min y el mismo tope. |
| Solicitudes rechazadas (429) | **No cuentan** ni alargan el bloqueo (si no, insistir lo extendería para siempre). |
| Por IP (además) | `express-rate-limit` 20/hora + zona `limit_req` en nginx como la de `/api/auth/login` (`deploy/nginx/pba.conf.template:77`). Evita barrer muchos emails desde un solo lugar. |

Respuesta aceptada: `200 { message, retryAt, remaining }` (`remaining` = envíos que quedan en la ventana).
Las horas se calculan y se muestran con Luxon (`America/Phoenix`); viajan en ISO UTC.

### Tabla nueva (migración, skill `db-migrations`)
```prisma
model PasswordResetRequest {
  id        Int      @id @default(autoincrement())
  keyHash   String   // sha256 del identificador normalizado (no guardamos el email/teléfono en claro)
  userId    Int?     // null si no tenemos esa cuenta
  outboxId  Int?     // el correo que se encoló (para analizar errores en el siguiente intento)
  source    ResetSource @default(SELF) // SELF | ADMIN
  createdAt DateTime @default(now())
  @@index([keyHash, createdAt])
  @@map("password_reset_requests")
}
```
Limpieza en el scheduler: borrar solicitudes de más de 2 días y tokens vencidos/usados de más de 7 días.

## 3. Errores de envío

**Quien pide el enlace nunca ve el resultado del envío** (decidido 2026-11-17): mostrar "tu buzón no existe" o
"falló el envío" solo para emails registrados delataría que la cuenta existe. Siempre ve la misma pantalla.

Lo único que se le muestra son **errores que se detectan con cualquier email** (no revelan nada, se muestran desde
el 1.er intento y no cuentan para el límite): formato inválido, dominio sin registros MX (`dns.resolveMx` con
timeout corto), typo de dominio común (`gmial.com`, `hotmial.com`, `gmail.con` → "Did you mean gmail.com?"),
teléfono inválido (`libphonenumber-js`).

Si el correo anterior sigue `PENDING`/`SENDING` cuando pide otro, se cancela y se encola el nuevo.
Los fallos de nuestro lado (`EAUTH`, `ECONNECTION`…) ya avisan a soporte (`support.email_failures`).

## 4. Backend

### 4.1 Endpoints (`Backend/routes/auth.routes.js`, `controllers/auth.controller.js`)

**`POST /api/auth/forgot-password { identifier }`**
1. Validar formato (§3, errores para cualquiera) → `400` con `code`.
2. Normalizar → `keyHash`. Revisar límites (§2) → `429` con `code` y `retryAt`.
3. `findUserForLogin()` (ya existe). Si no cumple §1.2 → registrar solicitud y responder `200` (nada más).
4. Si cumple: cancelar el correo anterior si sigue pendiente, crear token (invalida los anteriores), encolar
   `account.password_reset`, registrar solicitud con `outboxId`. Responder `200`, idéntico al paso 3.

**`POST /api/auth/reset-password { token, newPassword }`**
- `sha256(token)` → token con `usedAt = null` y `expiresAt > ahora`. Si no → `400 INVALID_TOKEN`
  ("This link expired or was already used" + botón para pedir otro).
- Cliente no borrado (si es CLIENT), `PASSWORD_MAX`, `checkPassword()`; para ADMIN se pasa `{ displayName: user.name }`.
- **Transacción**: marcar token usado, borrar los demás, `setPassword()` con `passwordChangedAt`, `mustChangePassword = false`.
- Encolar `account.password_changed`. **Sin cookie**: responde `200` y el portal manda a `/login`.
- Rate limit por IP (10 / 15 min).

> **Ojo — contraseña pisada:** `issueTemporaryLogin()` genera contraseña temporal nueva si `lastLoginAt` es null.
> Como el reset ya no inicia sesión, alguien que restablece y aún no entra perdería su contraseña en la siguiente
> galería entregada. **Cambio obligatorio:** no emitir temporal si el `User` existe con `mustChangePassword = false`.

### 4.2 Modelo (`Backend/models/user.model.js` + nuevo `password-reset.model.js`)
- `recentRequests(keyHash, since)`, `recordRequest({ keyHash, userId, outboxId, source })`.
- `createResetToken(userId, tokenHash, expiresAt)` — borra los sin usar y crea el nuevo.
- `consumeResetToken(tokenHash, newHash, now)` — la transacción; devuelve el usuario o null.

### 4.3 Correo
- `Backend/emails/catalog.js`: `account.password_reset` → `wired: true`, quitar `pending`.
- **El enlace es un secreto**: va en `secrets` (`secretsEnc`, se anula al enviar), **no** en `extra.reset`.
  `Backend/services/email/context.js:117` hoy copia `reset` de la fila ("no secrets there"); leer `reset.url` de los secretos.
- CLIENT: `{ clientId }`. ADMIN (sin `clientId`): `queueEmail()` ya acepta `{ to: user.email, toName: user.name, locale: 'en' }`.
  Igual para `account.password_changed` (hoy `changePassword` solo lo manda si hay `clientId`).

## 5. Admin (`admin/`)

- Ficha del cliente: botón **"Send reset link"**, solo si el cliente tiene `User` (si no, ahí irá "Create login").
- `POST /api/clients/:id/password-reset` (solo ADMIN) → misma lógica, `source: ADMIN`.
  Respeta la **espera de 5 min** (evita doble clic); **no cuenta** para el tope de 5 en 24 h del cliente.
- Botón deshabilitado con cuenta regresiva hasta `retryAt`. Debajo, una línea con el estado del último enlace
  (enviado / falló, con el `lastError` del outbox) — solo Areli lo ve; sin repetir lo que ya muestra la ficha.
- Spinner solo en el botón; nada de "Loading…".

## 6. Portal del cliente (`client/`)

Rutas **fuera** del guard de sesión, bajo `/client/` (nginx ya las sirve):

| Ruta | Qué hace |
|---|---|
| `/client/forgot-password` | Campo "Email or phone" → "Check your email" (siempre igual) + cuenta regresiva de 5 min y botón **"Resend"** que se habilita al terminar. Muestra el bloqueo de 24 h con fecha. |
| `/client/reset-password#t=…` | Lee el token y lo quita de la URL (`history.replaceState`). "New" + "Repeat" con el checklist de `ChoosePassword.jsx` (extraer a componente compartido). Éxito → `/login` con aviso. Token inválido → mensaje + enlace a pedir otro. |

- `SignIn.jsx:169`: enlace "Forgot your password?" → `/client/forgot-password` (dejar "o escríbele a Areli").
- El aviso tras el reset en `/login` vale para ambos roles; Areli inicia sesión y el rol la lleva a `/admin/`.
- **`/client/profile` → "Change password"**: actual + nueva + repetir, contra el endpoint que ya existe.
  Manejar `WRONG_PASSWORD` (400) y `429`. Avisar que se cerraron las otras sesiones.
- Textos EN/ES. Mobile-first. Teléfonos con `libphonenumber-js`, fechas y cuenta regresiva con Luxon.

## 7. Verificación

1. Email existente → llega el enlace; funciona una sola vez; a los 30 min ya no.
2. Email inexistente / cliente sin `User` / cliente borrado → misma respuesta y misma espera, **sin correo ni token**.
3. Por teléfono → llega al email del usuario.
4. Pedir dentro de los 5 min → 429 con `retryAt`; el botón "Resend" se habilita justo al llegar.
5. 5 solicitudes aceptadas → la 6.ª da `DAILY_LIMIT` hasta 24 h después de la 5.ª; los 429 intermedios no alargan el bloqueo.
6. Reiniciar la API → los bloqueos siguen.
7. Simular SMTP caído (`EAUTH`): quien pide el enlace ve la pantalla de siempre; el admin ve "falló" en la ficha y llega el aviso a soporte.
8. `gmial.com` → sugerencia "Did you mean gmail.com?" desde el primer intento, sin consumir límite.
9. Solo sirve el último enlace enviado.
10. Tras el reset: va a `/login`, la sesión vieja en otro navegador da 401, entra con la nueva.
11. Cliente que nunca entró → restablece y luego se le entrega otra galería → **no** se genera temporal nueva.
12. Areli: email o teléfono → enlace en inglés → `/login` → `/admin/`; le llega "Password changed".
13. Admin "Send reset link": cuenta regresiva de 5 min y estado del último envío.
14. Interruptor general de correos apagado → el reset sale igual.
15. Profile → Change password: actual incorrecta da error claro; correcta cambia y llega el aviso.

## 8. Decisiones cerradas

- Quien pide el enlace no ve errores de envío (§3).
- Areli tiene los mismos límites que todos. Si se queda fuera, contacta a Alexis y él le da acceso. Sin script ni excepción.

## 9. Documentación a actualizar al terminar
- `docs/portal-cliente-plan.md` §11, `docs/correos.md` (#14 cableado, secreto en `secretsEnc`),
  `docs/api-overview.md` (endpoints nuevos), `docs/api-clients.md` (botón admin), wiki con `bitacora`, `handoff.md`.
