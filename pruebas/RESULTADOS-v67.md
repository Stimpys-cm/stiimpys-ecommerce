# Resultados v67 (2 dic 2026)

Catálogo: título en Anton sin apretar, tarjeta nueva, tallas sin repetir, filtros con scroll propio, menú y encabezado renovados, estrella de la cortina girando en 3D con "pop" y chispas, respuesta al tocar (js/comun/toque.js).

| Prueba | Resultado |
|---|---|
| `pruebas/v67-navegador.py` (tallas, filtros, título, tarjeta, carrito, toque, menú, encabezado, celular, 320–1440, cortina, reducir movimiento) | 35 de 35 |
| v65 · v63 · v60 · v57 · v33 · v66-contraste | 40 · 19 · 43 · 83 · 54 · 14 (todas; v57, v60 y v33 con el servidor recién iniciado) |
| v34 · v35 · v36 · v37 · v38 · v39 · v41 | 38 · 48 · 22 · 42 · 93 · 78 · 21 (todas; v37 ajustada: el título del carrito vacío va en mayúsculas desde la v66) |
| v44 · v45 · v46 · v48 · v49 · v50 · v51 · v52 · v53 · v54 · v55 · v56 · v58 · v59 | todas sin fallas |
| `node pruebas/correr.mjs` (servidor) | sin fallas, salvo la revisión de paquetes por los archivos de Reels/Estudio de main (ya fallaba antes) |

**Pruebas viejas ajustadas** (desde la v66 los títulos se pintan en mayúsculas con Anton, y `inner_text` devuelve "TALLA M", "NIKE"…): v37 (carrito vacío), v42 (/marca/nike) y v43 (/talla/m y /drop). Fallaban igual con el código de la v66; ya no.

**Con fallas que no son de esta versión:**
- v42 "Transferencia SPEI" en el pago y v43 "Completa el outfit": fallan igual con el código de la v66 (se comprobó corriéndolas sobre la v66).
- v61 y v62-diseño (panel, Creative Studio): `csAbrir` y "Abrir Creative Studio" ahora solo están en `js/panel/estudiolanzador.js` y `js/panel/reelseditor.js`, los archivos de Reels/Estudio que llegaron con la actualización del 02/12 a main y que ninguna página carga (la misma causa que la revisión de paquetes).

Nota: para que cada prueba arranque con datos limpios hay que detener también `pruebas/servidor.mjs` (no solo `correr.mjs --servidor`); si no, el servidor viejo sigue vivo con prendas que dejaron otras pruebas (fotos que dan 404).

Revisado también con el inventario real de stiimpys.store (solo lectura): catálogo en compu y celular con "mi talla", inicio, ficha y la cortina.
