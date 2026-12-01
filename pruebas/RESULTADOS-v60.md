# Resultados v60 (1 dic 2026)

Inicio inmersivo: tema oscuro editorial, cortina de entrada, títulos que suben por palabras, collage de prendas con paralaje, manifiesto que se enciende, cinta gigante ligada al scroll, "Recién llegadas" fija y de lado en compu, scroll suave (Lenis) y botón flotante. Solo cambia la portada.

| Prueba | Resultado |
|---|---|
| `node pruebas/correr.mjs` (servidor + paquetes al día) | 953 de 953 |
| `pruebas/v60-navegador.py` (compu 1440, 1024, 768, celular 390 y 360, reducir movimiento, sin el código del inicio) | 43 de 43 |
| v38 (acomodo; ahora con el lienzo de 1320 px del inicio y los bloques de líneas finas) | 93 de 93 |
| v39 (estética; el catálogo es la referencia del encabezado claro, el inicio se revisa aparte) | 78 de 78 |
| v33, v35, v40-xss, v41, v42, v43, v48, v49, v55, v57 | sin fallas |

Notas:
- Igual que en la v59: v33 y v43 dependen de los datos del servidor de pruebas. Corridas después de otras pruebas (con prendas inventadas o pedidos viejos) fallan por los datos, no por el código; con el servidor recién iniciado pasan todas (también fallan igual con el código de la v59).
- v38 ya aceptaba "flex-start"; el Chrome de este entorno (158) escribe ese valor como "flow-start", así que ahora acepta los dos.
- Revisado también con el inventario real de stiimpys.store (solo lectura): collage, tarjetas, categorías y marcas con fotos de verdad, en compu y en celular.
