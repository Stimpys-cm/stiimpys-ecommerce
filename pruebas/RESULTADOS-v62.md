# Resultados v62 · Modo Diseño, Fase A (23 nov 2026)

Creative Studio → Diseño: editor por capas, kit de marca, datos ligados al inventario, 8 plantillas de venta en 4:5, 9:16, 1:1 y medida libre, PNG/JPG/ZIP y publicar en Instagram. Sin librerías nuevas.

| Prueba | Resultado |
|---|---|
| `node pruebas/correr.mjs` (servidor completo + paquetes, incluye `v62-diseno.mjs`) | 1262 de 1262 (28 paquetes al día) |
| `pruebas/v62-diseno.mjs` | 110 de 110 (kit: paleta, letras, escala fija, sellos de estado, acento de la prenda con saturación ≤ 45 %, contraste, @ y web limpios, links con origen qr; urgencia verdadera: apartada, vendida, rebaja solo con precio anterior más alto, drop con fecha, últimas piezas, sin "solo por hoy"; modelo: limpieza de datos de afuera (URLs que no son de Cloudinary, javascript:, colores, ids repetidos, topes), campos ligados y desligar, alinear, repartir, ordenar, bloquear, duplicar; plantillas: 8 × 3 estilos × 4 formatos = 96 lienzos con todo dentro y lo importante fuera de las zonas de Stories, cuándo no se pueden usar y por qué, reacomodar conservando textos; motor: CRC32 y ZIP que abre Python; servidor: tipo diseno separado, por bazar, 60 capas completas, límite de 150 KB, borrar; paquete aparte, sin servicios de IA ni externos) |
| `pruebas/v62-diseno-navegador.py` | 50 de 50 (no se descarga al entrar al panel ni al editor de video; flujo Nuevo → plantilla → prenda → Crear en 1.9 s; mover con imán, deshacer, manijas, girar, flechas; texto cambiado en los 3 formatos, desligar, campos; QR, sellos, etiquetas, logo, formas; medida libre 1200 × 628; guardar; ZIP válido con 4 medidas exactas; JPG 2× de 2160 × 3840; el color de la prenda sale igual al archivo; publicar post (tal cual, sin portada extra) e historia; biblioteca con aviso de prenda vendida; ida y vuelta Video ↔ Diseño; 8 plantillas × 3 estilos × 3 formatos exportadas; foto que no carga = no se exporta nada; celular sin desbordes, botones de 44 px) |
| `pruebas/v61-fase2-navegador.py` / `v61-navegador.py` | 48/48 · 71/71 |
| `pruebas/v60-navegador.py` / `v59` / `v58` / `v57` / `v53` | 43/43 · 47/47 · 24/24 · 83/83 · 30/30 |

Errores encontrados y corregidos durante las pruebas:
- Publicar mandaba un nombre de plantilla y el servidor le ponía su propia portada encima del diseño: ahora se publica tal cual.
- En medidas anchas (1200 × 628) los textos salían enormes: la escala ahora sale del lado más corto.
- Las muestras de color elegidas se veían azules (estilo genérico de botón activo).
- Capas inválidas contaban para el tope de 60 aunque se descartaran.
- La prueba de la v61 que contaba "dos botones" en el Modo rápido se ajustó: ahora hay un tercero, "Diseñar post".

---

# Resultados v61 · Fase 2 (23 nov 2026)

Keyframes y curvas, editor de curvas, slip y slide, zoom y antes/después del monitor, y lectura de video importado cuadro por cuadro con WebCodecs (mp4box.js 2.4.1, BSD-3-Clause).

| Prueba | Resultado |
|---|---|
| `node pruebas/correr.mjs` (servidor completo + paquetes, incluye `v61-fase2.mjs` y `v61-estudio.mjs`) | 1152 de 1152 (1081 de la Fase 1 + 70 de la Fase 2 + revisión de paquetes; 27 paquetes al día) |
| `pruebas/v61-fase2.mjs` | 70 de 70 (curvas lineal, suaves, rebote con sobrepaso, mantener y Bézier con topes; poner, cambiar, quitar sin saltos, mover y tope de 120 claves; pista bloqueada; dividir y recortar con la animación pegada al contenido; proyecto importado con keyframes basura se limpia; deshacer/rehacer; motor: posición, rotación y opacidad animadas, video girado; slip y slide con topes de archivo, vecinos y duración mínima; mp4box.js: índice de un MP4 con B-frames con tiempos exactos, video girado, archivos que no son MP4 y WebM al respaldo; mp4box solo en los paquetes del editor, con licencia) |
| `pruebas/v61-fase2-navegador.py` | 48 de 48 (video con B-frames exportado en el worker, en la página y entre marcas: cada cuadro del MP4 es el cuadro exacto del archivo; video girado de celular sale derecho; WebM con el método de la Fase 1 sin errores; ◇/◆ del inspector, valor en el cabezal, curvas, editor Bézier arrastrando, rombos en la línea (ir, arrastrar, deshacer), Alt+←/→, K, mover en el monitor con posición animada, quitar animación; opacidad animada medida en el MP4 (0, 64, 128, 191, 255) y volumen animado medido (−16.6/−7.3/−2.9 dB contra −16.9/−7.4/−2.9 esperados); slip con Y y slide con U arrastrando, un paso de deshacer; zoom 200 % a resolución completa con desplazamiento, Ctrl+rueda, Ajustar; antes/después contra lo guardado con línea que se arrastra; celular: rombos de 44 px, sin desbordes) |
| Códecs dentro de MP4 (prueba aparte) | H.264 con B-frames, VP9 y AV1: cuadro exacto. H.265: el Chromium de pruebas no lo abre, así que la importación lo rechaza como en la Fase 1 |
| Velocidad (60 s de video propio 1080p → MP4 720p, mismo equipo, sin tarjeta de video) | 25 s con WebCodecs contra 172 s con el método de la Fase 1 |
| `pruebas/v61-navegador.py` (Fase 1) | 71 de 71 |
| `pruebas/v60-navegador.py` / `v59` / `v58` / `v57` / `v53` | 43/43 · 47/47 · 24/24 · 83/83 · 30/30 (Modo rápido y versiones anteriores sin cambios) |

Errores encontrados y corregidos durante las pruebas de la Fase 2:
- El worker atendía los cuadros al mismo tiempo; con la lectura de video (asíncrona) se cruzaban y la exportación se quedaba colgada. Ahora atiende los mensajes de a uno, en orden.
- mp4box.js escribía un error en la consola al revisar un WebM: ahora solo se le pasan archivos que empiezan como MP4/MOV.
- Al soltar un deslizador del inspector no se repintaba la línea de tiempo (no aparecía el rombo nuevo).
- El editor de curvas perdía la posición del puntero al redibujarse mientras se arrastraba.
- Con zoom en el monitor la imagen no se podía recorrer a lo ancho (el panel la recortaba).

---

# Resultados v61 (23 nov 2026)

STMPYS Creative Studio, Fase 1: arquitectura modular, línea de tiempo multipista, editor básico, exportación MP4 en segundo plano, versión táctil y conversión desde el Modo rápido.

| Prueba | Resultado |
|---|---|
| `node pruebas/correr.mjs` (servidor completo + revisión de paquetes, incluye `v61-estudio.mjs`) | 1081 de 1081 (991 de la v60 + 90 nuevas; 27 paquetes al día) |
| `pruebas/v61-estudio.mjs` | 90 de 90 (proyecto nuevo y formatos; medios: solo Cloudinary, `/audio/`, archivos del equipo o biblioteca, sin repetidos; clips sin encimarse, video con su largo real, audio solo en pistas de audio; mover, recortar por los dos lados respetando vecinos y largo del archivo, duración mínima, dividir (con punto correcto del archivo), dividir con el cabezal, duplicar, borrar y cerrar hueco; pistas bloqueadas/ocultas, quitar, orden, tope de 16; imán, marcas, rango, formato, código de tiempo; deshacer/rehacer con tope y sin duplicados; proyecto dañado o malicioso se limpia; motor: fundidos, ajuste "completa" y "llenar", foto debajo del texto; servidor: tipo `estudio` aparte del Modo rápido, 150 clips sin recortar (el Modo rápido sigue con tope 60), otro bazar no ve ni pisa, 413, llaves `$`/`.` fuera, borrar, sin videos en la base; paquetes: el editor no va en el paquete del panel, worker sin `document`/`window`, sin servicios externos ni IA, nombres sin guiones, subida a Cloudinary solo manual, topes de importación) |
| `pruebas/v61-navegador.py` | 71 de 71 (carga diferida; agregar fotos del inventario, texto y música; S divide, Ctrl+Z/Ctrl+Shift+Z; arrastrar, imán, recortar borde, herramienta de corte, pista bloqueada, menú contextual, inspector con deshacer por ajuste, mover el texto en el monitor, I/O, zoom, reproducir; archivo falso rechazado, video real importado y guardado solo en el equipo, capa en pista nueva; exportar en worker 720×1280 30 fps H.264 + audio, ffprobe y ffmpeg sin errores, se ve el verde del video a 0.5 s y la foto a 3 s; 60 fps entre marcas; sin worker en la página a 24 fps sin audio; cancelar con copia de recuperación; no ofrece H.265/WebM/4K; subida manual con aviso de tamaño y consumo; Ctrl+S como `estudio`, abrir, versiones, .json ida y vuelta; cerrar vuelve al Modo rápido intacto; conversión del Modo rápido con datos reales y la misma duración; recuperar tras recargar; celular: versión táctil sin desbordes, pestañas de 44 px+, botones de 38 px+, monitor arriba, editar y exportar) |
| Exportación con la política de seguridad (CSP) de `vercel.json` aplicada | worker, MP4 con audio, sin violaciones |
| `pruebas/v60-navegador.py` / `v59` / `v58` / `v57` / `v53` | 43/43 · 47/47 · 24/24 · 83/83 · 30/30 (el Modo rápido y lo anterior sin cambios) |

Errores encontrados y corregidos durante las pruebas:
- Los textos nuevos caían en la pista de fotos cuando había una foto elegida: ahora van a la pista de textos.
- Un video agregado con la pista ocupada se iba al final del proyecto: ahora va como capa en una pista libre o nueva, en el cabezal.
- Si el worker no se podía cargar, la exportación fallaba en vez de seguir en la página.
- Reproducir tardaba en arrancar la primera vez (la mezcla se hacía al pulsar): ahora se prepara mientras el editor está quieto.
- Al salir de un campo del inspector el navegador repetía el cambio y metía un paso vacío en el historial (Ctrl+Z parecía no hacer nada).
- Un archivo sin ninguna dirección válida se aceptaba en el proyecto: ahora se descarta.
- Celular: el panel de medios quedaba encima del monitor y los nombres de pista se cortaban.

Notas: el navegador de pruebas (Chromium en Linux) no tiene AAC, por eso el audio salió en Opus (en Chrome de Windows/Mac y Safari sale AAC). La versión táctil se probó con emulación de iPhone, no en un iPhone real.
