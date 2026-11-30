# 2026-11-30 · Notificaciones push: correo nuevo y solicitudes

Pedido: avisar a Areli de correo nuevo y de solicitudes nuevas, pidiendo el permiso de forma
intuitiva. Detalle en `docs/notificaciones.md`. Ver [[2026-11-30-mail-auto-refresco]].

## Decisiones

- Web Push (VAPID), sin servicios de pago. Llaves autogeneradas: nada que tocar en el servidor.
- Ventana propia antes de la pregunta del navegador (patrón habitual): no se gasta el permiso.
- Watcher IMAP aparte, con `autoIdleDelay` de 1 s (con los 15 s por defecto el aviso tardaba ~12 s
  en la prueba; después ~1.6 s).
- Migración `add_push_subscriptions`; dependencia `web-push` en Backend.

## Verificado

Local, con GreenMail y un servicio push falso: correo → aviso cifrado, correo propio ignorado,
ráfaga resumida, solicitud, dispositivo 410 borrado, correo llegado con el watcher apagado,
validador de direcciones. Lint y build del admin.

## Pendiente

Sin ver en el navegador ni probar en un teléfono real; sin desplegar. No se probó un `/book` real
de punta a punta ni contra Hostinger.
