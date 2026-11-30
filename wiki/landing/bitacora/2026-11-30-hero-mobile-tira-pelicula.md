---
fecha: 2026-11-30
tema: landing
tipo: implementacion
---

# Hero mobile: "Remember exactly how it felt" + tira de película

Parte de [[landing]]. Reemplaza la primera pantalla sin fotos de [[2026-11-19-inicio-mobile]]. Alexis sentía
que el texto ("Graduations, birthdays, maternity…") era una lista plana y que la portada no transmitía
emoción. Se diseñaron 3 direcciones en un canvas (artifact "Landing hero mobile",
https://claude.ai/artifact/Y2CArpHNSkBnVGY8wx4N3Q) y eligió la **B · Tira de película**. **Desktop no cambia.**

## Qué se hizo (solo < 1024px)

| Pieza | Dónde |
|---|---|
| Título `home.heroTitle` ("Remember exactly how it *felt*." / "Recuerda exactamente cómo se *sintió*.") como `h1` del móvil | `components/home/Hero.astro`, `i18n/en.json`, `i18n/es.json` |
| Tira de película: 6 fotos ×2, el track se desliza −50% en 48 s (loop sin corte), perforaciones con `::before/::after`, nunca se detiene (ni con hover ni al tocar, pedido de Alexis); con *reduced motion* queda quieta y se puede deslizar | `Hero.astro`; fotos en `HERO_REEL` de `data/photos.ts` |
| Frase de hitos `home.heroReel` y línea `home.heroMeta` (región + "desde $145") | i18n |
| Botón "Book a session" (con `data-hero-cta`, que sigue usando `BookBar`) + enlace "Services" | `Hero.astro` |
| Se quitó `home.heroNote` (la línea del depósito del 50%); el depósito se explica en servicios, políticas y /book | i18n |

## Decisiones

- Móvil y desktop son ahora dos `<section>` separadas (`lg:hidden` / `hidden lg:grid`), cada una con su `h1`;
  la oculta es `display:none`, así que lectores de pantalla y Google ven una sola.
- Todas las fotos del hero son `loading="lazy"`: el lado oculto no descarga nada. El primer cuadro de la tira
  lleva `priority` (fetchpriority high) porque es el LCP en el teléfono.
- La copia de la tira es decorativa: `aria-hidden` y `alt=""`.
- Costo: antes el hero móvil no bajaba fotos; ahora baja las 6 de la tira (~240px de ancho, webp).
