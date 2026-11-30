# 2026-11-30 · Settings → Studio: Zelle, Cash App y plazos del depósito

Pedido: completar Settings → Studio con los campos de Zelle y Cash App, y dejar listo el correo
de confirmación que le manda al cliente los datos para pagar el depósito.

## Decisiones

- **Las cuentas de pago pasan a `StudioSettings`** (`zelleHandle`, `cashAppHandle`, columnas que ya
  existían sin uso). Esto revierte la decisión del 2026-10-19 de tenerlas solo en `shared/site.js`:
  desde el FAQ (2026-11-30) la landing ya no las muestra, solo el correo del depósito y el portal.
  `shared/site.js` `PAYMENTS` queda como respaldo mientras la columna esté vacía.
- **Normalización en el backend** (`Backend/validators/studio.schemas.js`): Zelle acepta email
  (se guarda en minúsculas) o teléfono (libphonenumber-js → E.164, se muestra `(480) 555-0100`);
  Cash App se guarda como `$cashtag`.
- **Plazos editables**: horas para pagar (`depositDueHours`) y recordatorio (`depositReminderHours`,
  debe ser menor). El **% del depósito** se muestra pero no se edita: la landing lo tiene fijo en
  `shared/services.js` `POLICY` y quedarían distintos.
- **No se agregaron** los valores por defecto de galerías ni el texto de la política: nada en el
  código los usa todavía (GalleryCreate tiene los valores fijos). Mostrar inputs que no hacen nada
  confundiría a Areli.

## Qué se tocó

- API: `GET/PUT /api/admin/settings/studio` (`routes/controllers/models/studio-settings*`), registra
  `settings.studio_updated` en ActivityEvent.
- Correos: `emails/format.js` `paymentVars()` lee la base en cada envío; `sampleData()` ahora es
  async para que el preview y "Send test" muestren las cuentas reales.
- Portal: `/api/client/payments` devuelve `howToPay`; `client/.../payments` ya no importa `PAYMENTS`.
- Admin: `admin/src/app/pages/settings/Studio.jsx` con vista previa de la tarjeta "Deposit and how
  to pay" del correo y enlace al editor de la plantilla `booking.accepted_pay_deposit`.

## Verificación

- Validador probado con teléfono, email, cashtag inválido y recordatorio ≥ plazo.
- Preview del correo EN/ES contra la base local con cuentas de prueba (se restauró la base después).
- Sin ver en el navegador.
