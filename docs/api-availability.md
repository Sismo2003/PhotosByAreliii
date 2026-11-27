# API · Availability (admin) — pantalla Settings → Business hours

Cuándo se puede reservar. Montado en `/api/admin/availability` con `requireAdmin`
(`Backend/routes/availability.routes.js`). Horas `"HH:mm"` y días `"YYYY-MM-DD"`, siempre en
hora del estudio (`America/Phoenix`).

| Tabla | Qué guarda |
|---|---|
| `AvailabilitySlot` | Horas semanales: `weekday` (0 = domingo) + `startTime`. `active: false` = el día está cerrado pero se guardan sus horas para cuando se vuelva a abrir. |
| `BlockedDate` | Un día completo cerrado (`reason` opcional, solo lo ve Areli). |
| `BlockedTime` | **Nueva (migración `20261124120000_add_blocked_times`).** Una hora semanal cerrada en un solo día. |

## Endpoints

- `GET /week` → `[{ weekday, open, times: [{ startTime, label }] }]`, los 7 días.
- `PUT /week` `{ days: [7 × { weekday, open, times }] }` → reemplaza la semana. Las horas que ya no
  vienen se borran. Un día abierto necesita al menos una hora. Devuelve lo mismo que `GET /week`.
- `PUT /days/:date` `{ closed: true, reason? }` cierra el día (y borra sus `BlockedTime`);
  `{ closed: false, closedTimes: ["08:00"] }` lo abre con esas horas cerradas (`[]` = todo abierto).
  Devuelve el estado del día (ver abajo).

## Estado de cada día

`GET /api/admin/bookings/calendar?month=` ahora trae también `schedule`:
`[{ date, weekday, times, closedTimes, state, dayOff, reason }]`, donde `state` es
`OPEN` · `PARTIAL` (algunas horas cerradas) · `CLOSED` (BlockedDate o todas las horas cerradas) ·
`OFF` (ese día de la semana no tiene horas). Lo calcula `monthSchedule` en
`Backend/services/availability.js`.

## Quién lo lee

- `/book` (landing): `GET /api/public/availability` y `POST /api/public/bookings` ya saltan
  `BlockedTime` además de `BlockedDate` (`closuresBetween` en `models/availability.model.js`).
- Admin · Bookings: el calendario apaga y tacha los días `OFF`/`CLOSED`; New booking muestra las
  horas abiertas del día elegido (solo como ayuda, no bloquea).
