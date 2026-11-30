# Notificaciones push (admin)

Avisan en el teléfono o computadora de Areli, aunque el admin esté cerrado, de:

| Evento | Título / texto | Al tocarla |
|---|---|---|
| Correo nuevo en Inbox | Remitente / asunto (4 o más juntos: "N new emails") | `/admin/mail/inbox/:uid` |
| Solicitud desde `/book` | "New booking request" / cliente · servicio, fecha | `/admin/bookings/:id` |

Web Push estándar: lo entrega el servicio del navegador (Apple, Google, Mozilla, Microsoft), sin
costo ni cuentas, con el contenido cifrado.

## Cómo funciona

- **Correo** (`Backend/services/email/mail-watcher.js`): conexión IMAP propia con INBOX en solo
  lectura. Hostinger avisa al llegar (IDLE) y además se revisa cada minuto. Recuerda el último
  correo en `mail-watch.json`: un reinicio no repite ni se salta. La primera vez (o con otro buzón)
  solo toma nota. No avisa de correos ya leídos ni de los que manda el propio estudio (el
  "New request" por correo avisaría dos veces).
- **Solicitudes**: `public-booking.controller.js` avisa después de guardar la solicitud.
- **Envío** (`Backend/services/push/`): librería `web-push`. Las llaves VAPID se crean solas en
  `push-keys.json` (privada cifrada con `CONFIG_SECRET_KEY`). No hay que tocar `.env`. Como
  contacto del remitente se manda la URL pública del sitio.
- Los tres archivos viven junto a `settings.json` (producción: `/data/config`).
- **Dispositivos**: tabla `push_subscriptions`. Solo admins. Se borran al cerrar sesión, al apagar
  el interruptor o cuando el servicio responde 404/410. Tras cambiar la contraseña no recibe nada
  el dispositivo que no vuelva a abrir el admin. Si la sesión solo expira (7 días), siguen llegando
  y al tocarlas pide iniciar sesión.
- Solo se aceptan direcciones de los servicios push conocidos (`validators/push.schemas.js`).

## API (`/api/admin/push`, `requireAdmin`)

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/key` | Llave pública VAPID |
| PUT | `/subscription` `{ endpoint, keys }` | Registra o renueva este dispositivo |
| DELETE | `/subscription` `{ endpoint }` | Lo quita |
| POST | `/test` `{ endpoint }` | Notificación de prueba a ese dispositivo |

## Admin

- `public/sw.js`: solo notificaciones, sin caché.
- `components/push/PushPrompt.jsx`: al entrar sin permiso abre una ventana propia; la pregunta del
  navegador sale al tocar **Turn on notifications** (los navegadores exigen ese toque y un "Block"
  no se puede volver a preguntar). Bloqueadas → pasos para desbloquear según el navegador. "Not
  now" espera 1 día (7 si hay que hacer algo fuera de la app).
- **Settings → Notifications**: encender/apagar este dispositivo y mandar prueba.
- `site.webmanifest` usa `scope: "/"` para que la app instalada abra `/login` dentro de la app.

## Límites

- **Brave** trae apagado el servicio de entrega: con el permiso aceptado, registrar falla
  (`AbortError: push service error`). Hay que activar `brave://settings/privacy` → *Use Google
  services for push messaging*; la ventana lo explica.
- iPhone/iPad: iOS 16.4+ y la app en la pantalla de inicio (la ventana explica cómo).
- Computadora: según el navegador, debe estar abierto al menos en segundo plano, y el sistema debe
  permitirle notificar.
- "Allow" ya es permanente en la mayoría de los navegadores; el sistema o el navegador pueden
  quitarlo (por ejemplo Chrome en sitios sin uso), y entonces la ventana vuelve a salir.
