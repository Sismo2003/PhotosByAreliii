---
fecha: 2026-11-19
tema: landing
tipo: implementacion
---

# Política de uso de fotos (photo release) + casilla en `/book`

Parte de [[landing]]. Pedido de Alexis: convertir "solo publicamos tus fotos si diste permiso al reservar" en
una política con respaldo legal, y que al reservar sea una casilla con enlace a la política.

## Qué se hizo

| Pieza | Dónde |
|---|---|
| Página `/photo-release/` y `/es/photo-release/` (10 secciones: opcional, qué autoriza, qué nunca se hace, menores, terceros, retiro en `{removalDays}` días, redes sociales, copyright, duración/cambios, ley de Arizona) | `views/LegalView.astro` (`doc="release"`), `pages/photo-release.astro`, `pages/es/photo-release.astro`, i18n `release.*`, `meta.release*`, enlace en el footer |
| Versión y días para retirar fotos | `shared/services.js` → `PHOTO_RELEASE { version, removalDays }`; backend `PHOTO_RELEASE_VERSIONS` en `Backend/validators/public-booking.schemas.js` (se cambian juntos) |
| `/book` paso 4: el select Sí/Parcial/No pasa a ser una casilla **opcional, sin marcar**, con enlace a la política (nueva pestaña); al marcarla aparece "¿Algo que no quieras que se publique?"; el paso 5 muestra "Tus fotos: privadas / se pueden compartir" | `views/BookView.astro`, `views/book/book.ts` |
| Evidencia de la firma: `bookings.photoReleaseAt` + `photoReleaseVersion`; el servidor deriva `sharePermission` (YES/PARTIAL/NO) y descarta el que mande el cliente | migración `20261119120000_add_booking_photo_release`, `Backend/models/public-booking.model.js`, `docs/api-public-booking.md` |
| Admin: fila "Photo release · Signed <fecha> · policy of <versión>" en el detalle de la reserva | `admin/src/app/pages/bookings/detail/NotesList.jsx` |
| Privacidad: la línea de fotos ahora apunta a la política y al derecho a retirar el permiso | i18n `privacy.sections` |

## Decisiones y dudas abiertas

- **Opt-in opcional**: aceptar no condiciona la reserva (consentimiento libre). Sin marcar = `NO`.
- 7 días para quitar fotos tras el retiro: valor propuesto, a confirmar con Areli.
- **El texto no lo revisó un abogado.** Recomendado: revisión por un abogado de Arizona antes de publicarlo como definitivo.
- La migración se escribió a mano (MySQL local apagado) con el formato de Prisma; `prisma validate` ok.
