---
fecha: 2026-11-19
tema: landing
tipo: implementacion
---

# Inicio en mobile: primera pantalla limpia, carrusel con swipe y barra para reservar

Parte de [[landing]]. Pedido de Alexis: en mobile la foto del hero ocupaba casi toda la primera pantalla.
Quería una portada limpia y fácil para reservar, con el mismo contenido de desktop pero reordenado, imágenes
más chicas y un carrusel que se pueda deslizar con los marcos cerrados más delgados. **Desktop no cambia.**

## Qué se hizo (solo < 1024px)

| Pieza | Dónde |
|---|---|
| Hero sin foto a pantalla completa (`100svh − header`): eyebrow arriba, texto grande al centro, botón "Book a session" (52px) + "See services" y la línea "desde $145 · depósito del 50%" (`home.heroNote`) abajo. Las fotos del hero van `display:none` + `loading="lazy"`, así el teléfono no las descarga | `components/home/Hero.astro`, prop `loading` nuevo en `components/site/Photo.astro` |
| Moments: 360px de alto (480 en tablet); marcos cerrados de 14px y el abierto ocupa el resto (la foto mide exactamente ese ancho: `100vw − 132px` / `− 164px` en md); swipe con pointer events + `touch-pan-y` (el scroll vertical sigue siendo del navegador); flechas ←/→ del teclado; el avance con el scroll queda solo en desktop. El marco abierto se marca con `aria-pressed` y lo pinta el CSS (funciona sin JS) | `components/home/Moments.astro`, `home.momentsLeadTouch` |
| Orden: Hero → Moments → Servicios (con precio) → Portafolio. Cada sección va en su propio wrapper (un flex item con `margin-inline:auto` se encoge) | `views/HomeView.astro` |
| Portafolio: 8 fotos por filtro (`MOBILE_CAP`, atributo `data-more`), más bajas; el botón lleva al resto | `components/home/Portfolio.astro` |
| Barra fija abajo "desde $145 · Book a session": aparece cuando el botón del hero sale de pantalla, se esconde 120px antes del footer; `inert` mientras está oculta; sin JS no aparece | `components/home/BookBar.astro` |

## Verificado

- `astro build` sin errores (EN y ES); CSS y atributos revisados en el HTML generado; scripts externos (CSP `script-src 'self'`).
- **Sin revisar en un teléfono/navegador real todavía.**
