# Reglas de ECC adaptadas a Stiimpys

Las carpetas `common/` y `web/` son copia de las reglas de ECC
(https://github.com/affaan-m/ECC, licencia MIT en `LICENSE-ECC`, commit 4adeee6).
Este archivo dice cómo aplican en este proyecto. **Si algo choca, manda este archivo.**

## El proyecto
- Tienda en HTML, CSS y JavaScript sin frameworks (nada de React, TypeScript ni
  Tailwind), desplegada en Vercel con 12 funciones en `api/` (límite del plan gratis:
  no agregar funciones nuevas, usar `api/_lib/`).
- Todo en español: textos, comentarios, nombres de archivos y mensajes de commit.
- Se editan los originales (`css/comun`, `css/tienda`, `css/panel`, `js/comun`,
  `js/tienda`, `js/panel`), **nunca** `css/dist` ni `js/dist`. Después:
  `npm run construir`. Archivos nuevos se agregan en `herramientas/paquetes.json`.
- Si se edita `404.html`, el mismo cambio va en `middleware.js` (`PAGINA_404`).

## Lo que no aplica de ECC (y qué se hace en su lugar)
- **Agentes de ECC** (`ecc:planner`, `ecc:code-reviewer`, `ecc:tdd-guide`…): no están
  instalados en las sesiones de este repositorio. No llamarlos; hacer la revisión
  uno mismo.
- **Hooks**: no hay. No agregar hooks que corran `npx`/`pnpm` remotos.
- **TDD y 80 % de cobertura**: no hay medición de cobertura. Lo obligatorio aquí:
  pruebas en `pruebas/` para cada cambio (`vNN-*.mjs` para el servidor,
  `vNN-navegador.py` para el navegador) y que pasen
  `npm i --no-save mingo@6 && npm run pruebas` y las de navegador con
  `node pruebas/correr.mjs --servidor`.
- **Buscar en GitHub/Exa, PRD y documentos de planeación**: opcional. Lo que sí: notas
  de la versión en `LEEME.txt` (la anterior pasa a `docs/HISTORIAL-VERSIONES.txt`) y
  resultados en `pruebas/RESULTADOS-vNN.md`.
- **Commits "feat:/fix:"**: no es necesario; seguir el estilo del repositorio
  (`vNN · qué cambia`, en español).
- **Archivos de menos de 800 líneas / funciones de menos de 50**: meta para código
  nuevo; no reescribir archivos grandes existentes solo por eso.
- **Inmutabilidad estricta**: preferirla en código nuevo; el código actual muta
  objetos de la base en memoria a propósito (`getDB()`), no cambiarlo sin motivo.

## Lo que sí aplica, con lo propio de Stiimpys
- **Seguridad** (`common/security.md`, `web/security.md`): todo lo de la base se escapa
  antes de pintarse; precios, descuentos y envío los calcula el servidor; claves solo en
  variables de Vercel. La CSP de `vercel.json` solo permite scripts, estilos y letras
  del propio sitio: **no usar CDNs** (librerías en `js/vendor/`, letras en
  `css/fuentes/`). No quitar `'unsafe-inline'` sin revisar los `<script>` en línea.
- **Diseño** (`web/design-quality.md`): toda la tienda pública usa el tema tinta
  (`html.tinta`): `css/tienda/tinta.css` (a mano) y `css/tienda/tinta-auto.css` (generada con
  `python3 herramientas/generar-tinta.py`; volver a correrla si cambian las hojas de la
  tienda). El inicio añade `css/tienda/inmersivo.css`. Azul de marca `#2d6be4`. Letras:
  Anton en mayúsculas para títulos (v66; la segunda parte en `em` va con contorno, en
  celular azul claro), Geist para el texto y Geist Mono para etiquetas. Contraste
  mínimo 4:1 en texto (lo revisa `pruebas/v66-contraste.py`).
  El panel no usa este tema.
- **Movimiento y rendimiento** (`web/performance.md`): animar solo `transform`,
  `opacity`, `clip-path`; respetar `prefers-reduced-motion`; nada escondido sin una
  salida de respaldo (ver la regla de oro en `js/tienda/inmersivo.js`).
- **Pruebas en navegador** (`web/testing.md`): revisar 320/390, 768, 1024, 1440, sin
  scroll de lado, con y sin "reducir movimiento".
