# 2026-11-24 · Settings → Business hours (horario y días cerrados)

Pedido del usuario: que Areli elija qué días y a qué horas abre citas, que pueda cerrar días y
horas, con UI sencilla al estilo de Apple (HIG) y el diseño actual, y que la landing y Bookings del
admin muestren solo los días que trabaja. Contrato: `docs/api-availability.md`.

## Decisiones

- **Pestaña de Settings** `/settings/hours`, llamada **Business hours** (el nombre que usan Google
  Business Profile, Square, Apple Maps). Primero fue una página `/availability` en el sidebar; el
  usuario la movió el mismo día: quiere nombres y lugares que la gente ya conoce de otros sistemas.
  Código en `admin/src/app/pages/settings/hours/`.
- **Guardar al instante**, como en Ajustes de iOS: los interruptores y las hojas guardan solos.
  La pantalla cambia primero y vuelve atrás con un toast si el servidor dice que no.
- **Cerrar un día de la semana no borra sus horas** (`active: false`): al reabrirlo vuelven.
  Quitar la última hora de un día lo cierra.
- **Cerrar una sola hora de un día** necesitó la tabla nueva `BlockedTime`, porque `BlockedDate` es
  todo el día. Si se cierran todas las horas, el día cuenta como `CLOSED`.
- **Cerrar no cancela reservas**: la hoja del día lista las sesiones que ya hay ese día.
- El calendario de Availability lee `GET /bookings/calendar` (que ahora trae `schedule`) para no
  tener otro endpoint de mes.
- En New booking los días no laborables solo **avisan**: Areli puede reservar a mano cuando quiera.
- La landing no cambió de código: `/book` ya ofrecía solo días con horas; ahora también salta
  `BlockedTime`.

## Verificado

| Qué | Cómo |
|---|---|
| Migración `add_blocked_times` | `migrate diff` (solo la tabla nueva) + `migrate deploy` en MySQL de dev |
| Cerrar hora / día, `/book` y calendario | Script con los modelos contra la base dev: 5 dic sin 8:00, 6 dic cerrado, `schedule` con PARTIAL/CLOSED; datos restaurados |
| Semana | Cerrar domingo + abrir miércoles → `/book` ofrece mar/mié/sáb; restaurado igual |
| Validaciones yup | 6 días, día abierto sin horas, `8:00`, horas repetidas → 400 con mensaje |
| Auth | `GET /api/admin/availability/week` sin sesión → 401 |
| Admin | `eslint` y `vite build` sin errores |

**Sin verificar:** la UI en el navegador (Business hours, calendario de Bookings y New booking), en
tablet y teléfono, y con los dos skins de Sections.

## Pendiente / ideas

- Cerrar un **rango** de días de una vez (vacaciones) — hoy es día por día.
- Abrir un día suelto que no es laborable (un miércoles extra).
- Las 12 horas del seed siguen siendo provisionales: Areli las ajusta ya desde esta página.
