# 2026-11-30 · Login con usuario, correo o teléfono

Pedido: cambiar el correo del admin inicial (de desarrollo) a `alexis@nimbuscloud.mx` sin tocar la
contraseña, agregar un campo de usuario único y que `/login` detecte si lo escrito es usuario,
correo o teléfono.

## Decisiones

- **`User.username`** (`String? @unique`, VARCHAR(30)), migración `20261130120000_add_user_username`.
  Reglas en `Backend/utils/username.js`: minúsculas, 3–30 de `a-z 0-9 . _ -`, empieza con letra.
  Así un usuario nunca parece teléfono (empieza con letra) ni correo (sin `@`).
- **Detección** (backend `parseIdentifier` y `client/src/utils/identifier.js`): con `@` → correo;
  solo dígitos y signos de teléfono → teléfono (libphonenumber-js); lo demás → usuario.
- **El usuario no se anuncia** (Alexis, 2026-11-30: "quien sabe que existe es por algo"). La página
  sigue diciendo "Email or phone": etiqueta, placeholder y errores no lo mencionan, no hay ícono
  para él, un usuario mal escrito recibe el mensaje de correo inválido y la API no lo devuelve.
- **"Olvidé mi contraseña"** también acepta usuario (el enlace va al correo de la cuenta).
- **Seed**: `SEED_ADMIN_USERNAME` (por defecto `alexis`) y correo por defecto `alexis@nimbuscloud.mx`.
  Un admin existente con el mismo correo, usuario **o teléfono** se actualiza en su lugar, así el
  cambio de correo mueve la misma cuenta. Sin `SEED_ADMIN_PASSWORD` la contraseña no cambia.
- Todavía no hay pantalla para editar el usuario; solo lo pone el seed.

## Verificación

- Base local: el admin 1 pasó de `test@test.com` a `alexis@nimbuscloud.mx` / `alexis`, misma contraseña.
- `alexis`, `Alexis`, el correo en mayúsculas y el teléfono con o sin formato encuentran la misma cuenta;
  `POST /api/auth/login` responde 401 normal con contraseña incorrecta en los tres casos.
- Sin ver en el navegador.
