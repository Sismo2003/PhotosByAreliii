---
tema: infraestructura
fecha: 2026-11-05
---

# Dominio photosbyareliii.com y disco de fotos de 35 GB

## Qué se hizo

- `deploy/setup-storage.sh` (nuevo): discos ext4 de tamaño fijo por loop, llamado desde `deploy/server-setup.sh`.
- `deploy/.env.template` (nuevo, faltaba: el `.gitignore` lo excluía y `server-setup.sh` fallaba sin él).
- `deploy/rollout.sh` exige los discos montados. Vhost con `www → apex`. CI exige `APP_DOMAIN`.
- En `grid`: `deploy/.env`, `Backend/.env`, discos en `/mnt/main/pba` y entradas en `/etc/fstab`.

## Decisiones

| Decisión | Por quién | Por qué |
|---|---|---|
| Fotos con tope de 35 GB | usuario | límite pedido |
| Dominio `photosbyareliii.com` en Cloudflare, certificado de origen | usuario | dominio ya comprado |
| `DATA_DIR=/mnt/main/pba` | agente | el raíz de `grid` es solo para el sistema |
| Certificado en `/etc/letsencrypt/cloudflare-origin/…` | agente | misma ruta en host y en `nginx-proxy` |
| CNAME a `grid.nimbuscloud.mx` | agente | la IP del servidor es dinámica (DDNS) |
| Admin con correo `soporte@nimbuscloud.mx` | agente | `User.email` es obligatorio; se entra con teléfono |

## Verificado vs. no verificado

| Pieza | Prueba |
|---|---|
| 4 imágenes, migraciones, healthchecks | stack desechable con imágenes locales |
| Seed y login por teléfono, `/api/admin/storage` | stack desechable, disco de 1 GB |
| Vhost | `nginx -t` con certificado autofirmado |

**Lo que NO está verificado:** el pipeline completo (faltan secrets), el certificado real y el primer rollout.

## Trampas descubiertas

- El fallo de CI del 2026-10-24 ("Invalid URL" de Astro) era `APP_DOMAIN` sin definir; las otras imágenes solo se cancelaron.
- `mysqld` no inicializa si existe `lost+found`: `setup-storage.sh` lo borra.
- `TLS_CERT_DIR` debe existir igual en host y contenedor: `/root/nginx/certs` se ve como `/etc/nginx/certs`.

## Siguiente paso

Bot de CI, secrets de GitHub, certificado y DNS, push a `main` y crear el admin. Ver `docs/deploy.md` §4.

---
Relacionado: [[infraestructura]]
