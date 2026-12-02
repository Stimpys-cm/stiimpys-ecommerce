# STMPYS Creative Studio — Manual (v62: Video, Fases 1 y 2 · Diseño, Fase A)

Editor de video multipista dentro del panel de STIIMPYS. Sirve para armar Reels, videos de Feed, cuadrados u horizontales con fotos del inventario, tus propios videos y fotos, textos y música, y exportarlos como MP4.

Todo se hace en tu navegador: el servidor solo guarda la edición (qué clip va dónde y con qué ajustes), nunca el video.

---

## 1. Abrir el editor

Panel → **Instagram → Reels**. Arriba del Modo rápido hay dos botones:

| Botón | Qué hace |
|---|---|
| **Abrir Creative Studio** | Abre el editor con el último proyecto, o uno nuevo. |
| **Llevar este Reel al editor** | Convierte el Reel que tienes en el Modo rápido (7 pasos) en clips editables: intro, cierre, cada foto de cada prenda, sus textos con los datos reales y la música. El Modo rápido no cambia. |

**✕** (arriba a la derecha) vuelve al panel. Lo que no guardaste queda en la copia de recuperación.

## 2. Pantalla

```
┌──────────────── barra: nombre · deshacer · guardar · proyectos · exportar ────────────────┐
│ Medios          │                 Monitor                       │ Inspector              │
│ (inventario,    │   (vista previa, zonas seguras, tercios)       │ (ajustes del clip      │
│  archivos,      │   ⏮ ◀| ▶ |▶ ⏭  00:00:00 / 00:20:00            │  elegido o del         │
│  música, texto) │                                                │  proyecto)             │
├─────────────────┴────────────────────────────────────────────────┴────────────────────────┤
│ herramientas: ➤ ✂ · Dividir Duplicar Eliminar · Imán [ ] · zoom · + Video + Audio         │
│ regla de tiempo                                                                            │
│ Texto    ◉ 🔈 🔓 ↑ ↓ ✕ │ [NUEVOS INGRESOS]                                                │
│ Video 1  ◉ 🔈 🔓 ↑ ↓ ✕ │ [foto][foto][foto][video]                                         │
│ Audio 1    🔈 🔓 ↑ ↓ ✕ │ [música────────────────]                                          │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Los bordes entre paneles se arrastran para cambiar su tamaño (se recuerda en ese equipo).
- ◧ y ◨ esconden o muestran los paneles de medios e inspector.
- Las pistas de arriba se ven encima de las de abajo (capas).

## 3. Medios

**Inventario** — prendas disponibles con foto. Busca por nombre, marca o talla.
- Toca una foto para ponerla en el cabezal, o arrástrala a una pista.
- **+ Fotos**: todas las fotos de la prenda, una tras otra (2 s cada una).
- **+ Datos**: un texto con nombre, marca, talla, estado y precio reales.

**Archivos** — tus fotos, videos y audio.
- **Importar**: fotos (JPG, PNG, WebP, GIF, hasta 30 MB), videos (MP4, MOV, WebM, hasta 600 MB) y audio (MP3, M4A, WAV, OGG, FLAC, hasta 80 MB). Se revisa que el archivo sea de verdad de ese tipo y que el navegador lo pueda abrir; si no, se rechaza y te dice por qué.
- Se guardan **solo en este equipo** (no se suben a ningún lado).
- **☁ Subir a la nube** (opcional, manual): antes de subir te muestra el tamaño y que usa espacio de tu plan de Cloudinary (máximo 100 MB por archivo). Sirve para abrir el proyecto en otro equipo.
- **⇄ Reemplazar**: cambia el archivo sin perder la edición (los clips que lo usan siguen igual).
- **✕** lo quita del proyecto (solo si ya no hay clips que lo usen).

**Música** — pistas libres de derechos de la carpeta `audio/`. ▶ para escuchar antes, **+** para agregarla a una pista de audio (se ajusta a lo que dura el video).

**Texto** — estilos listos (Título, Subtítulo, Editorial, Etiqueta, Subtítulo de video) y **Fondo de color**.

Si el cabezal cae sobre algo que ya ocupa la pista, lo nuevo se pone en otra pista libre o en una pista nueva encima (como capa).

## 4. Línea de tiempo

| Acción | Cómo |
|---|---|
| Mover un clip | Arrastrarlo (también a otra pista del mismo tipo). |
| Recortar | Arrastrar su borde izquierdo o derecho. En videos y audio, recortar el inicio adelanta el punto del archivo. |
| Dividir en el cabezal | **S** o **Ctrl+K** (los clips elegidos, o todo lo que cruza el cabezal). |
| Herramienta de corte | **C**, y toca el clip donde lo quieras partir. **V** vuelve a selección. |
| Slip | **Y** (⇆), y arrastra un video o audio: cambia qué parte del archivo se ve, sin mover el clip ni cambiar su duración. |
| Slide | **U** (⇔), y arrastra un clip que está pegado a otros: se mueve entre ellos y el de antes y el de después se alargan o acortan. |
| Duplicar | **Ctrl+D** |
| Eliminar | **Supr**. Con **Shift+Supr** se cierra el hueco (lo que sigue en esa pista se recorre). |
| Elegir varios | **Shift** o **Ctrl** + clic. |
| Menú del clip | Clic derecho. |
| Imán | **N**. Los clips se pegan a bordes de otros clips, al cabezal y a las marcas. |
| Marcas | **I** entrada, **O** salida (para exportar solo ese tramo). |
| Zoom | **+ / −**, la barra de zoom, **Ctrl + rueda**, o **Todo** para ver el proyecto completo. |
| Mover el cabezal | Clic o arrastrar en la regla o en una pista vacía. |

Cabeza de cada pista: nombre (se puede cambiar), **◉** ocultar, **🔈** silenciar, **🔓** bloquear (no se puede mover, recortar ni borrar nada de esa pista), **↑ ↓** orden, **✕** quitar (pide confirmación si tiene clips; se puede deshacer).

Los clips nunca se enciman en una pista: si sueltas uno encima de otro, se acomoda en el hueco más cercano.

## 5. Monitor

- **Espacio** reproduce o pausa (con sonido). **← →** un cuadro; con **Shift**, un segundo. **Inicio / Fin**.
- **Zonas**: oscurece lo que tapa la interfaz de Instagram (no sale en el video). **Tercios**: guías de composición.
- **⛶** pantalla completa.
- Con un clip elegido, arrástralo en la imagen para moverlo; la esquina azul cambia su tamaño. Con el imán prendido se pega al centro. Si la posición o la escala están animadas, se guarda como keyframe en el cabezal.
- **Zoom** (Ajustar, 25, 50, 100, 200, 400 %, o **Ctrl + rueda** sobre la imagen): con zoom se dibuja a la resolución completa del proyecto para revisar detalles; arrastra fuera del clip para recorrer la imagen.
- **Antes/después**: a la izquierda de la línea blanca se ve el proyecto como lo guardaste por última vez (o como lo abriste) y a la derecha como está ahora. Arrastra la línea para comparar.

## 6. Inspector

Sin clip elegido: formato (Reels 9:16, Feed 4:5, Cuadrado, Horizontal), cuadros por segundo, color de fondo, volumen final, atajos.

Con un clip:
- **Tiempo**: inicio, duración y (video/audio) desde qué segundo del archivo empieza.
- **Texto**: contenido, letra (DM Sans, Playfair Display, Bebas Neue, Poppins), tamaño, grosor, color, alineación, ancho, interlineado, fondo, sombra.
- **Transformar**: posición, escala, rotación, opacidad; ajuste de la foto: **Completa (sin recortar)** — la prenda se ve entera —, **Llenar pantalla** o **Tamaño original**; aparecer y desaparecer (fundidos).
- **Audio**: volumen, fade de entrada y salida, silenciar.

Los colores, logos y estampados de las prendas no se tocan: el editor solo cambia posición, tamaño, rotación y opacidad de la foto.

## 6 bis. Keyframes (animación)

Sirven para que un clip se mueva, crezca, gire, aparezca o suba de volumen con el tiempo.

1. Elige el clip y pon el cabezal donde empieza el movimiento.
2. En el inspector, toca **◇** junto a la propiedad (posición X o Y, escala, rotación, opacidad o volumen). Queda **◆** amarillo: es la primera clave.
3. Mueve el cabezal a otro momento y cambia el valor (en el inspector o arrastrando en el monitor). Se crea otra clave sola.

| Acción | Cómo |
|---|---|
| Agregar / quitar la clave del cabezal | **◇ / ◆** junto a la propiedad. **K** pone clave en todo lo animado (o en posición, escala, rotación y opacidad si nada lo está). |
| Ir a la clave anterior / siguiente | **◀ Anterior / Siguiente ▶** en el inspector, o **Alt+← / Alt+→** |
| Ver las claves en la línea | Rombos amarillos sobre el clip. Tócalos para ir; arrástralos para cambiarlos de momento. |
| Curva | Con el cabezal sobre una clave: **Lineal**, **Suave** (entra y sale despacio), **Arranque suave**, **Frenado suave**, **Con rebote**, **Mantener** (salta de golpe) o **Bézier personalizada**. |
| Editor de curvas | Arrastra los dos puntos azules: la curva queda como Bézier personalizada. |
| Quitar todo | **Quitar toda la animación del clip** (se puede deshacer). |

La curva de una clave es la del tramo que va de ella a la siguiente, y aplica a todas las propiedades que tengan clave en ese momento. Al dividir o recortar un clip animado, la animación queda pegada a lo que se ve. **Centrar y tamaño original** quita la animación de posición, escala y rotación.

## 7. Guardar y proyectos

- **Guardar** (Ctrl+S): en el servidor (por bazar) y en el equipo, y deja una versión. Sin conexión queda en el equipo.
- Mientras editas se guarda solo: copia de recuperación en el equipo casi al instante y en el servidor cada pocos segundos (si el proyecto ya tiene nombre).
- **Proyectos**: nuevo, abrir, duplicar, borrar, **Abrir el Reel del Modo rápido**, versiones (las últimas 20; "Volver a esta" se puede deshacer), **Exportar este proyecto (.json)** e **Importar .json**.
- **Recuperación**: si cierras la página sin guardar o una exportación falla o se cancela, al volver a abrir el editor aparece "Hay un proyecto sin guardar… Recuperar".
- **Deshacer / rehacer**: Ctrl+Z / Ctrl+Shift+Z (o Ctrl+Y), 200 pasos. Arrastrar un deslizador cuenta como un solo paso.

## 8. Exportar

**Exportar** (o la pestaña Exportar en el celular):

| Opción | Valores |
|---|---|
| Resolución | 1080p (1080×1920 en Reels) o 720p |
| Cuadros por segundo | 24, 25, 30, 50, 60 — los que este navegador no puede codificar salen desactivados |
| Calidad | Estándar, Alta, Máxima, o bitrate propio en Mbps |
| Rango | Todo el video o entre las marcas [ ] |
| Audio | Sí / no |

Antes de exportar ves formato, duración, bitrate y el tamaño aproximado. Durante: avance, fase y segundos que lleva; **Cancelar** detiene todo y tu proyecto queda igual. Al final: el video para verlo, **Descargar MP4** y, si el navegador no pudo meter el audio, **Audio aparte (WAV)**.

El archivo se revisa antes de decir "Video listo": que no esté vacío, que tenga todos los cuadros y que traiga el audio. Si algo falla, lo dice y no entrega un video incompleto.

Se crea en segundo plano (puedes seguir usando la página; no cierres la pestaña). Si el navegador no lo permite, se crea en la página y te avisa.

Tus videos MP4 o MOV se leen **cuadro por cuadro con WebCodecs** (con mp4box.js): cada cuadro del video final es el cuadro exacto de tu archivo, los videos verticales de celular salen derechos y un video largo se exporta mucho más rápido (en las pruebas, 60 s de video 1080p a 720p: 25 s en vez de 172 s). Al terminar, el aviso dice si se usó. Los WebM, o un códec que tu navegador no decodifique, se leen como antes (con el reproductor).

Para publicar: descarga el MP4 y súbelo desde el Modo rápido o desde la app de Instagram.

## 9. En el celular

En pantallas de hasta 760 px el editor cambia a la versión táctil: monitor arriba y abajo las pestañas **Línea**, **Medios**, **Editar** (el inspector del clip que tocaste) y **Exportar**. Los botones y los bordes de los clips son más grandes para el dedo, y respeta la muesca y la barra del iPhone.

## 10. Lo que todavía no hace (fases siguientes)

| Fase | Qué llega |
|---|---|
| 2 | ✓ Hecha: keyframes y curvas, slip y slide, zoom y antes/después del monitor, lectura de video con WebCodecs |
| 3 | Estudio de audio: forma de onda, ecualizador, ducking, efectos |
| 4 | Color (corrección por foto que se puede apagar, LUTs, presets), efectos y transiciones |
| 5 | Animaciones de texto, máscaras y modos de fusión |
| 6 | Velocidad (cámara lenta y rápida), Auto Director del editor, biblioteca de medios ampliada |
| 7 | Exportación profesional: 1440p y 4K, H.265 y WebM solo donde el navegador los pueda generar |

Nada de esto aparece como botón en el editor hasta que esté hecho y probado. El Auto Director del Modo rápido usa reglas programadas (no es inteligencia artificial).

## 11. Para quien mantiene el código

- Código: `js/estudio/` (modelo → motor → medios → audio → proyectos → exportar → interfaz) y `css/estudio/estudio.css`. El panel solo lleva `js/panel/estudiolanzador.js`.
- Paquetes (herramientas/paquetes.json): `js/dist/creativo.js`, `js/dist/creativoworker.js` (modelo + motor + `js/panel/ig-mp4.js` + `js/vendor/mp4box.js` + `estudiovideo` + worker) y `css/dist/creativo.css`.
- Fase 2: `js/estudio/estudiovideo.js` (`CsVideo.analizar(blob)` lee el índice del MP4 por pedazos sin cargarlo entero; `new CsVideo.Lector(blob, info)` da el `VideoFrame` exacto de un tiempo). Keyframes por clip en `c.kf = { prop: [{ t, v, curva, b? }] }`, `t` relativo al inicio del clip; `CsModelo.valorEn / transformEn` los evalúan y el motor y el audio los usan. mp4box.js 2.4.1 (BSD-3-Clause) va en `js/vendor/` con su licencia en `docs/licencias/`. `admin.html` los nombra en `<script type="application/json" id="csPaquetes">`; `npm run construir` les pone la versión.
- Proyecto (v2): `{ v: 2, tipo: 'estudio', id, nombre, formato, w, h, fps, fondo, maestro, pistas[], clips[], medios[], marcas }`. Todo lo que llega de afuera pasa por `CsModelo.normalizar` (solo direcciones de Cloudinary o `/audio/`, topes de tamaño y de cantidad).
- Archivos locales: IndexedDB `stmp-estudio` (proyectos, archivos, recuperación, versiones).
- Servidor: ops `ig-reel-proyecto(s)` / `ig-reel-proyecto-borrar` con `tipo: 'estudio'`.
- Pruebas: `node pruebas/correr.mjs` (incluye `v61-estudio.mjs` y `v61-fase2.mjs`), y `python3 pruebas/v61-navegador.py` y `python3 pruebas/v61-fase2-navegador.py` con el servidor de pruebas.

## 12. Modo Diseño (v62, Fase A): posts y stories por capas

### Abrir
- Menú del panel → **Diseño de posts**, o en el Creative Studio el botón **Diseño** (arriba a la izquierda, junto a **Video**), o Instagram → Reels → **Diseñar post**.
- Se descarga la primera vez que lo abres (≈ 33 KB comprimido). **Video** regresa al editor de video.

### Crear un post en un minuto
1. **Nuevo** → elige el objetivo (plantilla). Las que no se pueden usar dicen por qué (por ejemplo, "Precio especial" pide una prenda con precio anterior guardado).
2. Elige la prenda (o de 2 a 6 en las rejillas, en el orden en que quieres que salgan). Solo salen las que cumplen la plantilla: disponibles y con foto, apartadas para "Apartada", del drop para "Drop".
3. Marca los formatos (4:5, 9:16, 1:1) y el estilo (Oscura, Crema o Color de la prenda) → **Crear diseño**.
4. Toca cualquier texto o foto para cambiarlo → **Exportar** → descarga o publica.

### Plantillas
| Plantilla | Para qué | Llamado a la acción |
| --- | --- | --- |
| Nuevo ingreso | Avisar que llegó algo | Apártala por DM |
| Nuevos ingresos | Lote de la semana (2 a 6 fotos, rango de precios) | Todo en stiimpys.store |
| Pieza única 1 de 1 | Exclusividad (sello "1 de 1") | Apártala antes que alguien más |
| Detalle de la pieza | Confianza: 2 fotos, sello de estado, medidas | Pregunta por DM |
| Drop: fecha y hora | Juntar gente (usa el próximo drop con fecha) | Activa el recordatorio |
| Drop: ya está en línea | Mover el tráfico al abrir | Link en bio |
| Apartada | Prueba social (sello "Apartada") | Mira lo que sigue disponible |
| Precio especial | Precio antes (tachado) y ahora, "Te ahorras" | Apártala por DM |

En 9:16 lo importante queda fuera de las zonas que tapa Instagram (marcadas en azul en la mesa).

### Datos ligados
Los textos pueden llevar campos entre llaves: `{nombre} {marca} {talla} {estado} {sello} {precio} {antes} {ahorro} {medidas} {rango} {cuantas} {drop} {dropNombre} {ig} {web} {contacto}`. Se leen del inventario al dibujar. Si un campo está vacío, su trozo (separado por " · ") desaparece. **Desligar** escribe el valor actual y deja el texto fijo. Con "Cambiar también en los otros formatos" (encendido), un texto cambia en 4:5, 9:16 y 1:1 a la vez.

### Mesa de trabajo
- Arrastrar mueve (con imán a bordes, centros y otras capas; **Alt** lo apaga). Manijas: tamaño; la de arriba gira (**Shift** de 15 en 15°).
- Flechas: 1 px (Shift: 10). **Supr** borra, **Ctrl+D** duplica, **Ctrl+Z / Ctrl+Shift+Z** deshace y rehace, **Ctrl+S** guarda, **Esc** quita la selección.
- Shift + clic suma capas a la selección → alinear y repartir.
- Lista de capas: ocultar (●/◌) y bloquear (🔓/🔒).
- Formatos: pestañas arriba, **+ Formato** (incluye medida libre, por ejemplo 1200x628) y **Restablecer acomodo** (vuelve a la plantilla y conserva tus textos).

### Elementos
Sellos de estado (circular tipo tinta o etiqueta recta, ligados al estado: 10/10 y 9/10 = Excelente, 8/10 = Muy bueno, 7/10 = Bueno, 6/10 o menos = Vintage con detalle, Nueva con etiqueta = Nuevo con etiqueta), "1 de 1", "Apartada", etiquetas de precio y precio antes, talla, "Nuevo ingreso", "Drop", QR (a la tienda o a la prenda, con `utm_source=qr`), logo blanco o negro (no se deforma), formas (rectángulo, círculo, línea, marco) y textos con los 7 estilos de la marca. **Frases verdaderas**: solo aparecen las que son ciertas para la prenda.

### Exportar y publicar
- PNG o JPG, tamaño normal o doble (2×); un formato o **ZIP** con todos. El aviso dice las medidas reales y el peso.
- Si una foto no carga o una capa de foto está vacía, no se exporta nada y se dice por qué.
- **Publicar**: 4:5 y 1:1 como post (texto sugerido con los datos reales, editable); 9:16 como historia. La imagen se sube a Cloudinary solo en ese momento y se publica tal cual (sin portada extra).

### Guardar
- Se guarda solo en este equipo mientras trabajas; **Guardar** lo manda al servidor (después se autoguarda cada 5 s de pausa).
- **Diseños**: abrir, duplicar y borrar. Avisa si una prenda ya se vendió o está apartada.

### Para quien mantiene el código
- `js/estudio/marca.js` (CsMarca: kit, sellos, frases verdaderas, color de la prenda por reglas), `disenomodelo.js` (CsDiseno: documento, capas, campos, limpieza), `disenomotor.js` (CsDisenoMotor: dibujo, exportar, ZIP con CRC32), `disenoplantillas.js` (CsPlantillas: 8 plantillas y acomodo por proporción), `disenoui.js` (CsDisenoUI), `css/estudio/diseno.css`.
- Paquete propio: `js/dist/creativodiseno.js` (en `csPaquetes` de admin.html como `diseno`); lo carga `csCargarDiseno()` de `js/panel/estudiolanzador.js`.
- Servidor: `api/_lib/instagramPanel.js` acepta `tipo: 'diseno'` (listas de hasta 120) y lo devuelve en `diseno` de `ig-reel-proyectos`.
- Pruebas: `pruebas/v62-diseno.mjs` y `pruebas/v62-diseno-navegador.py`.
