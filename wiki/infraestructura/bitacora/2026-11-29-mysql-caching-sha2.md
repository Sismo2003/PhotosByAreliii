---
tema: infraestructura
fecha: 2026-11-29
---

# La API perdía la conexión a MySQL tras un reinicio

## Qué pasaba

En producción `/api/public/catalog` respondía 500 desde el 2026-11-28, después de un reinicio de MySQL.
El log solo decía `pool failed to retrieve a connection from pool (active=0 idle=0)`. Conectando con el
driver `mariadb` sin pool salía la causa: `ER_CANNOT_RETRIEVE_RSA_KEY`.

MySQL 8.4 usa `caching_sha2_password`. Sin TLS, la primera autenticación tras un arranque necesita la llave
pública RSA del servidor y el driver no la pide si no se le permite. Una vez que alguien se autentica, MySQL
la recuerda en memoria. La explicación de que funcionara tras cada despliegue es que
`prisma migrate deploy` (`deploy/rollout.sh`) llena esa caché; es una inferencia, no se probó por separado.

## Qué se hizo

`Backend/config/db.js` agrega `allowPublicKeyRetrieval=true` a la URL de conexión.

## Decisiones

| Decisión | Por quién | Por qué |
|---|---|---|
| Arreglo permanente, sin push a `main` | usuario | Lo prueba primero en su Mac, desde una rama |
| Opción en el código y no en `deploy/docker-compose.yml` | agente | Viaja dentro de la imagen; no depende de la copia del repo en el servidor |
| No usar TLS ni fijar la llave pública | agente | La API llega a MySQL por una red Docker interna; revisarlo si la base cambia de host |

## Verificado vs. no verificado

| Pieza | Prueba |
|---|---|
| Fallo reproducido | MySQL 8.4 desechable recién arrancado y reiniciado: el `db.js` anterior falla |
| Arreglo | Mismo MySQL, con la imagen de la API en producción y el `db.js` nuevo: `SELECT 1` responde, también tras reiniciar |

**Lo que NO está verificado:** el despliegue en producción, la prueba en la Mac del usuario y el sitio
completo con el cambio.

## Trampas descubiertas

- `/api/health` no consulta la base (`Backend/app.js`), así que el contenedor sigue `healthy` con la base caída.
- `database/seeds/seed.js` y `database/seeds/dev-seed.js` crean su propio adaptador sin esta opción: recién
  reiniciado MySQL, pueden fallar si ningún otro cliente se ha autenticado antes.

## Siguiente paso

Probar la rama `fix/mysql-public-key-retrieval`, llevarla a `main` (eso despliega) y valorar un chequeo que
consulte la base.

---
Relacionado: [[infraestructura]]
