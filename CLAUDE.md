# photosByArelli — reglas del proyecto

Reglas para cualquier agente que trabaje en este repo (`Frontend/`, `admin/`, `Backend/`, `database/`).
Empieza por `handoff.md`.

## Fechas: siempre Luxon

- Todo cálculo, parseo y formato de fechas usa **`luxon`**. Nada de `dayjs`, `moment`, `date-fns`,
  aritmética con `Date` (`setDate`, `getTime() + …`) ni `Intl.DateTimeFormat`/`toLocale*String` a mano.
- La base guarda **UTC**; el estudio está en **`America/Phoenix`** (sin horario de verano). Se convierte en
  los bordes: entra ISO/UTC → `DateTime` en `America/Phoenix` para mostrar y calcular ("48 h antes",
  "sesiones de esta semana"); sale `toISO()`/`toJSDate()` en UTC a Prisma o a la API.
- Solo se crea un `Date` nativo cuando una librería lo exige (Prisma, flatpickr): `dt.toJSDate()`.
- Admin: `admin/src/utils/date.js` (`STUDIO_ZONE`, `toStudio`, `formatDate`, `fromNow`, `todayLabel`).
  Backend y Frontend: el mismo patrón en su propio `utils/date.js`.

## Teléfonos: siempre libphonenumber-js

- Parsear, validar, normalizar y formatear teléfonos con **`libphonenumber-js`**. Nada de regex ni de
  cortar strings.
- País por defecto **US**. Se guarda `Client.phone` tal como se escribió y `Client.phoneE164`
  normalizado (`+14805550100`), que es el segundo identificador del cliente
  (`database/handoff.md` §4.4, "Cliente que vuelve").
- Mostrar: `formatNational()` si es de US, `formatInternational()` si no. Enlaces: `tel:` + E.164.
- Validar en yup con `isValid()` (formularios) y volver a validar en el backend.
- Admin: `admin/src/utils/phone.js` (`parsePhone`, `toE164`, `formatPhone`, `isValidPhone`, `telHref`).

## Tablas del admin: siempre la misma estructura

- Toda tabla/lista en `admin/` sigue la skill **`admin-tables`** (`.claude/skills/admin-tables/SKILL.md`):
  TanStack + shell de `bookings/BookingsTable.jsx`, barra de filtros, alto limitado con scroll,
  tarjetas en móvil e **isla flotante de paginación** (`components/shared/table/PaginationIsland.jsx`).
  Nada de listas con grids a mano ni paginadores estáticos.
- Todo componente que espere datos muestra **`Skeleton`** (`components/ui`, el de REACT-COMPONETS) con la
  forma del contenido; nunca texto "Loading…" ni huecos en blanco. Spinners solo en botones/acciones.

## Carga: que se sienta instantáneo

- Skill **`fast-loading`** (`.claude/skills/fast-loading/SKILL.md`): lo fijo (títulos, etiquetas, barras)
  se pinta desde el primer frame y nunca aparece de golpe; cuando llegan los datos solo cambia el valor.
  Se pinta primero el último valor guardado y se corrige en silencio. Medidores: `Meter.jsx` con barra
  que se llena y "Calculating…".

## Despliegue: solo por CI/CD, siempre por Tailscale

- Producción corre en el servidor `grid` y se despliega **únicamente** con push a `main` → GitHub Actions →
  ghcr.io → rollout (skill **`deploy`**, `docs/deploy.md`). Las imágenes se construyen en CI, **nunca en el servidor**.
  La conexión al servidor es siempre por Tailscale.
- No tocar `deploy/.env` ni `Backend/.env` del servidor desde el repo; el dominio y el servidor son variables
  (`APP_DOMAIN`, `SSH_HOST`), no valores en el código.
- Un `git push` (y por tanto un deploy) lo decide el dueño: skill **`git-workflow`**.
- `shared/site.js` (datos reales) está ignorado por git; la plantilla pública es `shared/site.example.js`.
