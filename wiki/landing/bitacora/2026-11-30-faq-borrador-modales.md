---
fecha: 2026-11-30
tema: landing
---

# FAQ, borrador de /book que se retoma y modales de políticas

Pedido de Alexis: que el cliente sepa qué hacer después de solicitar (depósito y captura), con texto corto.
Parte de [[landing]]; continúa [[2026-11-10-book-flujo-real]].

## Decisiones (de Alexis)

- Zelle y Cash App: las cuentas **solo en el correo y en el portal**, no en la landing.
  Como `PAYMENTS` está vacío, el texto **no afirma** que vengan en el correo ni en el portal: pide escribir
  para recibir los datos de pago. Se quitó también la pregunta "¿Dónde es la sesión?" (Alexis).
- La captura del pago se manda **por texto o respondiendo el correo**.
- Reprogramar: se publica **una sola vez**, aunque el admin no tenga límite.
- **Sin plazos** de entrega de fotos ni duración fija de galería; se dice que el portal muestra el día en que
  se borran y que hay aviso por correo.

## Qué se hizo

- `/faq/` y `/es/faq/` (`Frontend/src/views/FaqView.astro`, textos en `faq.*` de i18n). El JSON-LD `FAQPage`
  se movió de `/policies` a `/faq`. Enlaces en header (solo desde `lg`), footer, `/book` y `/policies`.
- Borrador de `/book` en `localStorage` (`Frontend/src/views/book/draft.ts`): vence 2 h después del último
  cambio, retoma el paso y revisa que el horario siga libre. La política de privacidad lo dice.
- Tres modales con `<dialog>` (`components/site/Dialog.astro`, `utils/dialogs.ts`): cómo pagar, política de
  reserva y uso de fotos. En el paso 5 la lista larga de políticas quedó en cuatro líneas + modal.
- Correos `booking.accepted_pay_deposit` y `booking.deposit_reminder`: dicen a dónde mandar la captura.
- Portal: la nota de pago pide la captura y la tarjeta de galería muestra el día en que se borran las fotos.

## Los mismos datos viven en varios sitios

Instrucciones de pago: `faq`, `payDeposit`, `book.s5.howItems`, `book.done.steps` y `policies.items`
(i18n de la landing), `Backend/emails/defaults.js` y `payments.howToPay` del portal. Cambiarlos juntos.
Las 2 h del borrador están en `draft.ts` y en la política de privacidad; las 48 h del aviso de borrado en
`shared/services.js` (`POLICY.photoWarningHours`) y en `StudioSettings.expiryReminderHours`.

## Trampas

- Sin las cuentas en `PAYMENTS` (`shared/site.js`) el correo del depósito oculta esas filas.
- La cuenta del portal se crea al entregar la galería: en la primera reserva las cuentas llegan solo por correo.
- Si Areli publicó su versión de un correo desde el admin, `defaults.js` no la cambia.

## Verificado

| Qué | Cómo |
|---|---|
| Compilan la landing y el portal | `npm run build` en `Frontend/` y `client/` |
| Mismas claves EN/ES | script sobre los cuatro JSON |
| `/faq` sin variables sin reemplazar, un `h1`, JSON-LD válido, sin JS inline | revisión de `dist/` |
| Borrador: vencimiento, casillas, borrar, JSON roto, almacenamiento bloqueado | script con Node sobre `draft.ts` |
| Los dos correos renderizan y se pueden publicar, EN y ES | `render` y `validateForPublish` con datos de ejemplo |

## Sin verificar

- Nada en el navegador: retomar el borrador, el botón Back, los modales, anclas de la FAQ, header en tablet.
- Revisión de tipos de TypeScript (no hay `tsc` instalado).
- Sin commit ni despliegue.
