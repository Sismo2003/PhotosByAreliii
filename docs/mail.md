# Admin · Mail — el buzón de Hostinger en vivo

Decisión del dueño (2026-11-24): Areli ve su buzón de Hostinger **dentro del admin, sin descargar
los correos**. Cada lista, correo y adjunto se le pide a Hostinger por IMAP en el momento; en el
servidor no se guarda nada (ni `.eml`, ni filas, ni disco aparte). Reemplaza el plan de
sincronizar y guardar copias de `docs/correos.md` §7.

La pantalla copia a **Gmail** para que Areli la use de memoria: mismos lugares, palabras e íconos.
Por eso no usa el shell de tablas del admin (skill `admin-tables`); sí usa `Skeleton` al cargar.

## Pantalla (`admin/src/app/pages/mail/`)

| Gmail | Aquí |
|---|---|
| "Search mail" arriba | Igual; busca en Hostinger (IMAP `SEARCH TEXT`) |
| Compose + carpetas a la izquierda | Inbox, Starred, Sent, Drafts, Spam, Trash, Archive y sus carpetas propias; número de no leídos en negrita |
| Barra: casilla, Refresh, "1–50 of N", ‹ › | Igual. Con selección: Archive · Report spam · Delete · Mark as read/unread (en Spam: Not spam · Delete forever; en Trash: Move to Inbox · Delete forever) |
| Fila | casilla · estrella · remitente · asunto - extracto · 📎 · fecha (hora hoy, "Nov 20" este año, "11/20/25" antes). No leídos en negrita sobre blanco, leídos sobre gris. Al pasar el mouse, acciones en lugar de la fecha |
| Correo abierto | ← Back, asunto + carpeta, avatar, "to me ▾", fecha "(2 days ago)", estrella, Reply; "Images in this message are hidden. Display images below"; adjuntos; Reply · Reply all · Forward |
| New Message | Ventana abajo a la derecha (pantalla completa en teléfono), To / Cc / Bcc / Subject, Send, ⌘/Ctrl+Enter |
| Teléfono | Fila de Gmail móvil (avatar con inicial), carpetas en un menú, botón flotante Compose |

Extra de la plataforma: si el remitente es un `Client` (por email) sale "· Client" en la fila y
"Client: Nombre" en el correo, con enlace a su ficha.

## Aviso de correo nuevo

- Sidebar: número de no leídos junto a **Mail** (`GET /api/admin/summary` → `unreadMail`, IMAP
  `STATUS INBOX (UNSEEN)`, en caché 30 s). Se actualiza cada minuto, al cambiar de página y al
  volver a la pestaña.
- Si el número sube y Areli no está en Mail: toast "You have new mail" con botón **View**.
- En Mail, la lista y las carpetas se refrescan solas cada 20 s mientras la pestaña está a la
  vista, y de inmediato al volver a ella (`hooks/useAutoRefresh.js`); la pestaña dice "Inbox (3)".
  El servidor manda `NOOP` antes de listar, para que el conteo incluya lo recién llegado.

## Caché (que se sienta instantáneo)

Sin Redis: dos cachés simples.

- **Navegador** (`admin/src/utils/mailCache.js`). Solo la primera visita muestra skeleton. Después,
  cada entrada o recarga pinta al instante la última lista conocida (carpetas, contadores, página y
  el medidor "Mailbox storage", que en IMAP tarda en calcularse),
  guardada en `localStorage` (solo encabezados y extractos, últimas 20 páginas), y la refresca en
  silencio: sin spinner (el ícono Refresh solo gira si Areli lo toca). Lo que llegó nuevo entra con
  una animación (`.mail-row-in` en `styles/index.css`: la fila se abre, aparece y deja una línea
  que se desvanece; nada con `prefers-reduced-motion`). Los correos abiertos quedan **solo en
  memoria**, nunca en el disco del equipo, y se reabren sin preguntar a Hostinger. Las acciones
  (Archive, Delete, estrella, leído) cambian la pantalla primero y vuelven atrás si Hostinger dice
  que no. Todo se borra al cerrar sesión, al expirar la sesión y si cambia el buzón.
- **Servidor** (`mailbox.js`): correos ya leídos y parseados en memoria (60 correos / 25 MB, clave
  carpeta + UIDVALIDITY + UID). Un correo no cambia, así que no hay que invalidarlo. Se pierde al
  reiniciar, y no pasa nada.

Correo nuevo con el admin cerrado: notificación push (`docs/notificaciones.md`), con su propia
conexión IMAP IDLE.

## API (`/api/admin/mail`, `requireAdmin`)

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/folders` | Carpetas con `unread`/`total` y `me` (la dirección del buzón) |
| GET | `/messages?folder&page&q` | 50 por página, lo más nuevo primero, con extracto (primeros 600 bytes de la parte de texto) |
| GET | `/messages/:uid?folder&images=1` | Correo completo; HTML saneado (`sanitize-html`), imágenes remotas ocultas salvo `images=1`. Lo marca como leído |
| GET | `/messages/:uid/attachments/:index?folder` | Descarga (`attachment`, `nosniff`), nunca en línea |
| POST | `/actions` `{ folder, uids, action }` | read · unread · star · unstar · archive · trash · spam · notSpam · moveToInbox · deleteForever |
| POST | `/send` `{ mode, to, cc, bcc, subject, text, original? }` | new · reply · replyAll · forward. Cita el original (o lo reenvía con adjuntos), lo manda por el SMTP de Settings → Email, lo copia a **Sent** por IMAP y marca el original como respondido |

**Sent tiene todo lo que sale de la cuenta**, como Gmail: lo que Areli escribe (`/send`) y también
cada correo automático del outbox (reservas, reset de contraseña, invitaciones…), que el worker
(`Backend/services/email/worker.js`, `copyToSent`) copia por IMAP después de enviarlo. Mismo switch
`copyToSentFolder`. En la copia se quitan los enlaces de un solo uso y las contraseñas temporales
("[one-time link — removed from this copy]"). Los "Send test" también se copian ([TEST] en el asunto). Los correos
enviados antes de este cambio no están en Sent.

Código: `Backend/services/email/mailbox.js` (una conexión IMAP compartida con ImapFlow, se rehace
si se cae o se guarda Settings → Email), `message-html.js` (saneado), `compose.js` (envío).
Login: el mismo usuario y contraseña del SMTP (`imap.useSmtpPassword`), servidor
`imap.hostinger.com:993` SSL. Sin buzón configurado → 409 `MAIL_NOT_SET_UP` y la pantalla manda a
Settings → Email.

Seguridad del cuerpo: además del saneado, se muestra en un `<iframe sandbox>` **sin scripts**.
Lleva `allow-same-origin` solo para que el admin lea la altura y ajuste el marco; sin
`allow-scripts` el correo no puede usarlo.

## Desarrollo

Mailpit no tiene IMAP, así que en desarrollo (`NODE_ENV` ≠ production) el módulo lee un
**GreenMail** (`database/docker-compose.yml`, IMAP `localhost:3143`, buzón
`areli@photosbyareliii.test`, cualquier contraseña). Llenarlo con correos de prueba:
`NODE_ENV=development node scripts/dev-mailbox.js [emailDeUnCliente]` desde `Backend/`.
Lo que se envía en desarrollo sigue yendo a Mailpit.

## No hecho todavía

- Conversaciones agrupadas (Gmail agrupa por hilo; aquí cada correo es una fila).
- Guardar borradores (Drafts se puede ver, pero cerrar New Message no guarda).
- Detectar rebotes (`docs/correos.md` §7.4) y enlazarlos a `EmailOutbox`.
- Formato en el texto (negritas, listas) y adjuntar archivos al redactar.
- Etiquetas y "Move to" a carpetas propias.

## Espacio del buzón

`GET /folders` trae también `quota: { usedBytes, limitBytes, messages, messagesLimit }`, leída con
IMAP QUOTA (RFC 2087, `mailboxQuota()` en `Backend/services/email/mailbox.js`). Hostinger reporta
**5 GB** y **100,000 mensajes**. El admin la muestra bajo las carpetas, como Gmail ("Mailbox storage", misma
barra y colores que el almacenamiento de fotos); el conteo de mensajes solo aparece si ese límite
está más cerca que el de espacio. `null` si el servidor no la reporta (GreenMail en dev no tiene
límite, así que en dev no se ve).
