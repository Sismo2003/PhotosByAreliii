# 2026-11-24 · Mail: buzón de Hostinger en vivo, estilo Gmail

Pedido: que Areli vea su buzón en la plataforma **sin descargar los correos** (para no ocupar
espacio), con aviso cuando los clientes respondan, y que sea "una copia de Gmail" para usarlo de
memoria. Diseño completo y API: `docs/mail.md`.

## Decisiones

- **Lectura en vivo por IMAP** (ImapFlow) en lugar de sincronizar `.eml` a disco (plan viejo de
  `docs/correos.md` §7). Cero espacio en el servidor; cuesta ~1 s al abrir un correo y depende de
  que Hostinger responda.
- **Gmail como patrón**: palabras (Compose, Inbox, Starred, Report spam, Mark as unread, Display
  images below, "1–50 of N"), lugares e íconos. Colores y tipografía del admin. Es una excepción
  consciente a la skill `admin-tables`.
- **Responder desde el admin** (Reply, Reply all, Forward, Compose): sale por el SMTP de Hostinger
  y se copia a Sent por IMAP, para que también aparezca en el webmail y el teléfono de Areli.
- **Aviso**: `GET /api/admin/summary` (no existía; el contador de Requests del sidebar tampoco
  salía) con `unreadMail`; el sidebar sondea cada minuto y muestra un toast "You have new mail".
- La carpeta `admin/src/app/pages/mail/` y el item Mail del menú habían sido quitados (era un
  placeholder); se volvieron a crear.
- **Desarrollo con GreenMail** (IMAP local) porque Mailpit no tiene IMAP.

## Verificado

| Qué | Cómo |
|---|---|
| Carpetas, no leídos, lista con extracto, Starred, búsqueda, Spam | Servicio contra GreenMail y por HTTP (instancia temporal en :4100 con sesión firmada en local) |
| Abrir: HTML saneado, `<script>` fuera, imágenes remotas ocultas / visibles con `images=1` | Script + HTTP |
| Adjunto | Descarga con `Content-Disposition: attachment` y `nosniff` |
| Reply / Forward | Llegan a Mailpit; copia en Sent; original marcado `\Answered`; Forward lleva el adjunto |
| Archive, Move to Inbox, star, unread | Script + HTTP |
| Validación To inválido; sin sesión | 400 con el texto de Gmail; 401 |
| Admin | `eslint` sin errores, `vite build` ok |

**Sin verificar:** la pantalla en el navegador (escritorio, iPad, teléfono, modo oscuro, los dos
skins), y contra el buzón real de Hostinger (special-use de sus carpetas, velocidad).

**Ojo:** `Backend/.env` local tiene `NODE_ENV=production`: la API de `:4000` lee el buzón real
configurado en Settings → Email, no GreenMail.

## Pendiente

Conversaciones por hilo, borradores, rebotes, formato y adjuntos al redactar, etiquetas
(lista en `docs/mail.md`).

## Más tarde el mismo día

- **Fallaba con el buzón real** ("Hostinger didn't accept the email or password"): `imap.user`
  se había quedado en `hola@` después de cambiar el SMTP a `bookings@`, y con `useSmtpPassword` se
  probaba la contraseña de `bookings@` contra `hola@`. Ahora, con contraseña compartida, el
  usuario también es el del SMTP (`mailbox.js` y `email.controller.js`). Probado solo leyendo
  contra Hostinger: entra como `bookings@`, carpetas `INBOX.Sent`, `INBOX.Junk`… con special-use.
- **Caché** para que se sienta instantáneo, sin Redis: ver `docs/mail.md` § Caché. Verificado el del
  servidor (2.ª apertura sin descargar); el del navegador, solo con `eslint` y `vite build`.
