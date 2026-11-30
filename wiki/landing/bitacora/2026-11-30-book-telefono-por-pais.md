---
fecha: 2026-11-30
tema: landing
---

# /book: teléfono con selector de país

Pedido de Alexis: formatear el teléfono según la región, con EE. UU. por defecto y sin romperse en mobile.
Parte de [[landing]]; el formulario viene de [[2026-11-10-book-flujo-real]].

## Decisiones

- Selector: se ve solo bandera + prefijo; encima hay un `<select>` nativo transparente (picker del teléfono,
  sin librerías ni cambios en la CSP). EE. UU., México y Canadá primero (`Frontend/src/utils/phone.ts`).
- El campo guarda el número nacional y el borrador suma `phoneCountry`. A la API se envía como se escribió si
  el prefijo es +1; con otro prefijo, en formato internacional, porque la API lee sin prefijo como US.
  Por eso **no cambió el backend**.
- Mientras se borra o se edita a media cifra no se reformatea (evita que el cursor salte).
- Un número autocompletado con `+` cambia el selector y deja la forma nacional.

## Verificado

- `npm run build` en `Frontend/`; el selector sale en `/book` y `/es/book`.
- Script de Node sobre los helpers: formato US y MX, y que `parsePhone` del backend acepta US, MX, CA y GB.

## Sin verificar

- Nada visto en el navegador (ni mobile ni desktop). Sin desplegar.
