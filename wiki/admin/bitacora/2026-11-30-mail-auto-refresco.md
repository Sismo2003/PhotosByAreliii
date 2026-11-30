# 2026-11-30 · Mail se actualiza solo

Reporte: en producción, `/admin/mail/inbox` no mostraba un correo recién enviado desde Gmail hasta
recargar. Ver [[2026-11-24-mail-en-vivo]] y `docs/mail.md`.

## Causas

- Solo había un intervalo de 60 s y nada al volver a la pestaña.
- La conexión IMAP queda abierta y `mailbox.exists` puede ir atrasado: la lista se calculaba sin
  el correo nuevo. Reproducido con GreenMail (sin `NOOP` → 0, con `NOOP` → 1).

## Cambios

- `admin/src/hooks/useAutoRefresh.js`: intervalo + `visibilitychange`, `focus` y `online`.
- Mail: cada 20 s; contadores del sidebar: cada 60 s. Ambos con el hook.
- `Backend/services/email/mailbox.js`: `NOOP` antes de listar.

Pendiente: sin ver en el navegador ni desplegado. Push instantáneo (IMAP IDLE + SSE) queda para
después.
