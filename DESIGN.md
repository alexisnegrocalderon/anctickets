---
name: TIDO Tickets
description: Entradas con QR y pago directo para productoras. Grafito, piedra y un verde, con el relieve de la caja de TIDO.
colors:
  graphite: "#1e1f1d"
  relief: "#2f312d"
  stone: "#e5e6e2"
  bone: "#f2f3ef"
  green: "#8edb3c"
  sage: "#95bd88"
  sage-day: "#516749"
typography:
  body: { fontFamily: "Hanken Grotesk" }
  event-title: { fontFamily: "Montserrat", fontWeight: 800, fontStyle: "italic" }
rounded:
  control: "18px"
  card: "22px a 28px"
---

# Diseño de TIDO Tickets

El mismo material de la caja (`anc-smart-app-point`): una sola superficie con luz arriba a la izquierda y sombra abajo a la derecha.

## Dónde está cada cosa
| Archivo | Qué tiene |
|---|---|
| `src/app/brand.css` | Fichas de color y relieve (`:root`), portada, celular y máquina de ejemplo, cartelera, Tido |
| `src/app/panel-theme.css` | Claro y oscuro (`.anc-panel`), panel en salvia (`.tido-work`), relieve (`.anc-liquid`) y el fondo con las dos barras |
| `src/app/neon.css` | El botón principal. Conserva el nombre de clase antiguo |
| `src/app/public-liquid.css` | Páginas públicas y cartelera |
| `src/lib/tido.ts` | Trazos del isotipo, del logo y expresiones de Tido. `node scripts/tido-assets.mjs` rehace los íconos y los PNG de correos |

## Reglas
- `--anc-accent` es relleno; `--anc-on-accent` es el texto encima; `--anc-at` es el mismo acento cuando es texto o ícono. No mezclarlos:
  el verde vivo como texto sobre piedra no se lee.
- Un solo acento por pantalla, para lo que se toca o está activo.
- La itálica del logo es solo para el nombre del evento. Todo lo demás va en Hanken.
- Los eventos llevan el color que elige la productora. El verde es el color con que nacen.
- Tido aparece cuando acompaña (saluda, celebra, avisa, no hay nada que mostrar). No va en formularios ni en el pago.
- Movimiento corto y solo como respuesta. Todo se apaga con "reducir movimiento".
