# Travel fee — propuesta de precio

Cuánto cobrar por traslado según la distancia a la sesión. Calculado con gasolina en Arizona a
**~$4.50/galón** y un Camry 2021 SE (gasolina) de **32 MPG combinado**.

## Costo real por milla

Se cobra por **milla de ida** (la que el cliente ve en Google Maps), pero se maneja ida y vuelta:
cada milla de ida = 2 millas manejadas.

| Concepto | Por milla manejada | Por milla de ida (×2) |
|---|---|---|
| Gasolina ($4.50 ÷ 32 MPG) | $0.14 | **$0.28** |
| Desgaste (llantas, aceite, frenos, depreciación) | ~$0.25 | **$0.50** |
| **Solo el carro** | ~$0.39 | **~$0.78** |
| Tiempo (~3 min ida y vuelta por milla, a ~$25/h) | — | **~$1.25** |
| **Costo real con tiempo** | — | **~$2.00** |

Referencia: la tarifa del IRS para negocios ronda $0.70 por milla manejada, pero incluye costos fijos
como el seguro.

## Recomendación

**$1.25 por milla de ida a partir de la milla 11.**

- Cubre completo el carro (~$0.78) y paga parte del tiempo.
- No asusta al cliente: lo común en fotógrafos es $0.50–$1.50 por milla, y muchos dan de 15 a 30
  millas gratis.
- Las 10 millas gratis cuestan unos $8 de carro y ~30 min; eso ya debe ir incluido en el precio de
  la sesión.

| Distancia (ida) | Millas cobradas | Travel fee |
|---|---|---|
| 8 mi | 0 | $0 |
| 15 mi | 5 | $6.25 |
| 25 mi | 15 | $18.75 |
| 40 mi | 30 | $37.50 |
| 60 mi | 50 | $62.50 |

Fórmula: `fee = max(0, millasIda − 10) × 1.25`

## Alternativa: por zonas

Precios redondos, más fáciles de explicar:

| Zona (ida) | Travel fee |
|---|---|
| 0–10 mi | Gratis |
| 11–20 mi | $15 |
| 21–30 mi | $30 |
| 31–45 mi | $50 |
| Más de 45 mi | Se cotiza aparte |

## Reglas

1. Distancia **en carro según Google Maps** desde el estudio (o el punto de salida), no en línea recta.
2. Redondear hacia arriba a la milla completa.
3. Si van Areli y Alexis, el tiempo cuenta doble: subir a **~$1.50 por milla**.
4. Revisar si la gasolina pasa de $5/galón. Cada $0.50 más en el galón suma ~$0.03 por milla de ida.

## Pendiente

- Integrarlo al sistema para que el travel fee se calcule solo en la reserva.
