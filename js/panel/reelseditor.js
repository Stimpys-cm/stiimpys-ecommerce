// ─────────────────────────────────────────────────────────────
//  js/panel/reelseditor.js — v60: pantalla del Estudio de Reels (7 pasos)
//   1 Contenido y destino · 2 Estilo visual · 3 Prendas · 4 Escenas ·
//   5 Música y animación · 6 Vista previa · 7 Exportar
//   Dentro de Instagram → Reels, sin cambiar la navegación del panel.
//   Arriba: proyecto (nombre, guardar borrador, abrir), Auto Director y
//   el aviso para recuperar un proyecto si un render falló o se cerró.
// ─────────────────────────────────────────────────────────────
const RLE = { bib: null, lista: null, recup: null, revisado: false, arrastre: null, notas: [] };
const RLE_PASOS = ['Contenido', 'Estilo', 'Prendas', 'Escenas', 'Música y animación', 'Vista previa', 'Exportar'];
const rleE = s => igEsc(String(s ?? ''));
const rleOpc = (obj, v, conAuto = true, autoTxt = 'Automático') => (conAuto ? `<option value="auto" ${v === 'auto' ? 'selected' : ''}>${autoTxt}</option>` : '') + Object.entries(obj).map(([k, n]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${rleE(typeof n === 'string' ? n : n.nombre)}</option>`).join('');
const rleDis = () => rlOcupado() ? 'disabled' : '';

function rleVista() {
  const R = IG.reel, ocupado = rlOcupado();
  rlEscenas();
  const nom = R.proyectoNombre || '';
  return `
    ${igCabecera('Estudio de Reels', 'Videos publicitarios para Reels, Stories y TikTok con tus prendas reales. El texto se acomoda solo dentro de la zona que Instagram no tapa.',
      `<button class="igx-btn grad mini" onclick="rleDirector()" ${rleDis()} title="Arma una propuesta completa que puedes editar">✦ Auto Director</button>`)}
    <div class="rle-cs">
      <span><b>Modo rápido</b> · 7 pasos guiados. Para editar cuadro por cuadro con varias pistas, usa el editor.</span>
      <button class="igx-btn ghost mini" onclick="csAbrir()" title="Editor multipista: línea de tiempo, pistas de video, texto y audio">Abrir Creative Studio</button>
      <button class="igx-btn grad mini" onclick="csAbrir({ desdeModoRapido: true })" ${rleDis()} title="Pasa este Reel a la línea de tiempo del editor (el Modo rápido no cambia)">Llevar este Reel al editor</button>
      <button class="igx-btn ghost mini" onclick="csAbrir({ modo: 'diseno' })" title="Posts y stories por capas con tus prendas: plantillas de venta, PNG/JPG y publicar">Diseñar post</button>
    </div>
    <div class="rle-proy">
      <input class="igx-input rle-proy-nom" id="rleNombre" value="${rleE(nom)}" placeholder="Nombre del proyecto" maxlength="80" onchange="IG.reel.proyectoNombre=this.value" aria-label="Nombre del proyecto">
      <button class="igx-btn ghost mini" onclick="rleGuardar()" ${rleDis()}>Guardar borrador</button>
      <button class="igx-btn ghost mini" onclick="rleProyectos()">Mis proyectos</button>
      <button class="igx-btn ghost mini" onclick="rleNuevo()" ${rleDis()}>Nuevo</button>
      <span class="rle-proy-est" id="rleEstado">${R.proyectoId ? 'Borrador guardado' : 'Sin guardar (hay copia de recuperación en este dispositivo)'}</span>
    </div>
    <div id="rleRecup">${rleAvisoRecuperacion()}</div>
    ${R.panelProyectos ? rlePanelProyectos() : ''}
    ${RLE.notas.length ? `<div class="rle-notas"><b>Auto Director</b><ul>${RLE.notas.map(n => `<li>${rleE(n)}</li>`).join('')}</ul><button class="igx-btn ghost mini" onclick="rleDirector(true)" ${rleDis()}>Otra propuesta</button><button class="igx-btn ghost mini" onclick="RLE.notas=[];igRefrescar()">Cerrar</button></div>` : ''}
    <nav class="rle-pasos" aria-label="Pasos">${RLE_PASOS.map((p, i) => `<button onclick="rleIrPaso(${i + 1})"><b>${i + 1}</b><span>${p}</span></button>`).join('')}</nav>
    <div class="igx-col2 arriba rl-col rle-col">
      <div class="rle-izq">
        ${rlePaso1()}${rlePaso2()}${rlePaso3()}${rlePaso4()}${rlePaso5()}
      </div>
      <div class="rle-der">
        ${rlePaso6()}${rlePaso7()}
      </div>
    </div>`;
}
function rleIrPaso(n) { document.getElementById('rlePaso' + n)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

// ── 1 · Contenido y destino ─────────────────────────────────
function rlePaso1() {
  const R = IG.reel;
  return `<section class="igx-card rle-paso" id="rlePaso1">
    <div class="igx-card-tit">1 · Qué tipo de contenido</div>
    <div class="igx-tonos">${Object.entries(RL_ESTILOS).map(([k, v]) => `<button class="igx-tono ${R.estilo === k ? 'on' : ''}" onclick="rlCambiar('estilo','${k}')" ${rleDis()}>${v.titulo}</button>`).join('')}</div>
    <div class="igx-card-tit rl-sep">Dónde se publica</div>
    <div class="rle-formatos">${Object.entries(RL_FORMATOS).map(([k, f]) => `<button class="rle-fmt ${R.formato === k ? 'on' : ''}" onclick="rlCambiar('formato','${k}')" ${rleDis()}>
      <i style="aspect-ratio:${f.w}/${f.h}"></i><span><b>${f.corto}</b><small>${f.w} × ${f.h}</small></span></button>`).join('')}</div>
  </section>`;
}

// ── 2 · Estilo visual ───────────────────────────────────────
function rlePaso2() {
  const R = IG.reel, S = RL_PRODUCCION[R.produccion] || RL_PRODUCCION.clasico;
  const mini = k => { const s = RL_PRODUCCION[k], P = RL_PALETAS[s.paleta] || { fondo: '#0d0d0e', tinta: '#fff', acento: '#f6c86b' }; return `<i class="rle-prod-mini ${k}" style="--f:${P.fondo};--t:${P.tinta};--a:${P.acento}" aria-hidden="true"><b></b><u></u><s></s></i>`; };
  const plantillas = RLE.lista?.plantillas || [];
  return `<section class="igx-card rle-paso" id="rlePaso2">
    <div class="igx-card-tit">2 · Estilo visual</div>
    <div class="rle-prods">${Object.entries(RL_PRODUCCION).map(([k, s]) => `<button class="rle-prod ${R.produccion === k ? 'on' : ''}" data-produccion="${k}" onclick="rlCambiar('produccion','${k}')" ${rleDis()}>${mini(k)}<span><b>${s.nombre}</b><small>${s.desc}</small></span></button>`).join('')}</div>
    <div class="igx-card-tit rl-sep">Diseño clásico <small class="rl-orden">${R.produccion === 'clasico' ? 'el acomodo de la v59' : 'elegir uno cambia al estilo Clásico'}</small></div>
    <div class="rl-plantillas">${Object.entries(RL_PLANTILLAS).map(([k, v]) => `<button class="rl-pl ${R.produccion === 'clasico' && R.plantilla === k ? 'on' : ''}" data-plantilla="${k}" onclick="rleAcomodo('${k}')" ${rleDis()}>
        <i class="rl-pl-mini ${k}" aria-hidden="true"><b></b><u></u><s></s></i><span><b>${v.nombre}</b><small>${v.desc}</small></span></button>`).join('')}</div>
    <div class="rle-ajustes">
      <label>Tipografía<select class="igx-input" onchange="rlCambiar('tipografia',this.value)" ${rleDis()}>${rleOpc(RL_TIPOS, R.tipografia, true, 'La del estilo')}</select></label>
      <label>Color de fondo<select class="igx-input" onchange="rlCambiar('paleta',this.value)" ${rleDis()}>${rleOpc(RL_PALETAS, R.paleta, true, 'El del estilo')}</select></label>
      <label>Fondo<select class="igx-input" onchange="rlCambiar('fondo',this.value)" ${rleDis()}>${rleOpc(RL_FONDOS, R.fondo, true, 'El del estilo')}</select></label>
      <label>Posición de textos<select class="igx-input" onchange="rlCambiar('posTexto',this.value)" ${rleDis()}>${rleOpc({ abajo: 'Abajo', arriba: 'Arriba' }, R.posTexto, true, 'Automática')}</select></label>
      <label>Efectos de película<select class="igx-input" onchange="rlCambiar('efectos',this.value)" ${rleDis()}>${rleOpc({ si: 'Sí', no: 'No' }, R.efectos, true, S.efectos && Object.values(S.efectos).some(Boolean) ? 'Los del estilo' : 'Sin efectos')}</select></label>
    </div>
    <p class="igx-nota mini">Grano, viñeta y luces nunca tocan la foto de la prenda: sus colores, logotipos y estampados quedan como en la foto original.</p>
    <div class="igx-card-tit rl-sep">Mis plantillas</div>
    <div class="rle-plantillas">
      ${plantillas.map(t => `<span class="rle-chip"><button onclick="rleAplicarPlantilla('${rleE(t.id)}')" ${rleDis()}>${rleE(t.nombre)}</button><button class="x" onclick="rleBorrarPlantilla('${rleE(t.id)}')" aria-label="Borrar plantilla">×</button></span>`).join('') || '<span class="igx-nota mini">Todavía no guardas plantillas.</span>'}
      <button class="igx-btn ghost mini" onclick="rleGuardarPlantilla()" ${rleDis()}>Guardar estilo como plantilla</button>
    </div>
  </section>`;
}
function rleAcomodo(k) {
  const R = IG.reel; if (rlOcupado()) return;
  if (R.produccion !== 'clasico') { R.produccion = 'clasico'; R.seg = RL_PRODUCCION.clasico.seg; R.velocidad = 1; }
  if (R.plantilla === k) { rlDescartarVideo(); rlCambio(); return igRefrescar(); }
  rlCambiar('plantilla', k);
}

// ── 3 · Prendas ─────────────────────────────────────────────
function rlePaso3() {
  const R = IG.reel, sel = rlSeleccion(), lista = rlCatalogo().slice(0, 80), orden = [...sel];
  return `<section class="igx-card rle-paso" id="rlePaso3">
    <div class="igx-card-tit">3 · Prendas (${sel.size}/10) <small class="rl-orden">salen en el orden en que las eliges</small></div>
    <div class="rl-grid">${lista.map(p => { const foto = p.imagenes?.[0]; return `<button class="rl-p ${sel.has(p.id) ? 'on' : ''}" onclick="rlAlternar(${p.id})" ${rleDis()}>
        ${foto ? `<img src="${igEsc(igMini(foto, 200))}" alt="" loading="lazy">` : '<i class="rle-sinfoto">Sin foto</i>'}<span>${igEsc(p.nombre)}</span><b>$${igNum(p.precio_venta)}</b>
        ${sel.has(p.id) ? `<em>${orden.indexOf(p.id) + 1}</em>` : ''}${(p.imagenes || []).length > 1 ? `<small class="rl-nfotos">${p.imagenes.length} fotos</small>` : ''}</button>`; }).join('')}</div>
    <div class="rl-ajustes">
      <div class="igx-fila izq"><span class="igx-nota mini">Segundos por prenda</span>
        ${[2, 2.6, 3.5].map(x => `<button class="igx-chip-btn ${R.seg === x ? 'on' : ''}" onclick="rlCambiar('seg',${x})" ${rleDis()}>${x}s</button>`).join('')}</div>
      <div class="igx-fila izq"><span class="igx-nota mini">Fotos por prenda</span>
        ${[1, 2, 3].map(x => `<button class="igx-chip-btn ${R.fotos === x ? 'on' : ''}" onclick="rlCambiar('fotos',${x})" ${rleDis()}>${x}</button>`).join('')}</div>
      <p class="igx-nota mini">Los datos salen del inventario: nombre, marca, talla, estado, precio y precio anterior. Si una prenda no tiene foto, su escena va solo con texto (no se inventan imágenes).</p>
    </div>
  </section>`;
}

// ── 4 · Escenas ─────────────────────────────────────────────
function rlePaso4() {
  const R = IG.reel, esc = R.escenas;
  return `<section class="igx-card rle-paso" id="rlePaso4">
    <div class="igx-card-tit">4 · Escenas <small class="rl-orden">arrastra para cambiar el orden</small></div>
    <div id="rleLinea">${rleLinea()}</div>
    <div class="rle-esc-lista" id="rleEscenas">
      ${rleFilaFija('intro')}
      ${esc.map((e, i) => rleFila(e, i)).join('')}
      ${rleFilaFija('cierre')}
    </div>
  </section>`;
}
// Línea de tiempo visual: cada escena con su ancho, transiciones, golpes de la música y cabezal
function rleLinea() {
  const R = IG.reel;
  if (!RL.prep || RL.prep.clave !== rlClave()) return '<div class="rle-linea vacia">La línea de tiempo aparece cuando cargan las fotos…</div>';
  const A = rlArmado(RL.prep), L = A.linea, T = L.total || 1;
  const segs = L.segs.map((s, k) => {
    const it = s.tipo === 'prenda' ? A.items[s.i] : null, foto = it?.orig?.imagenes?.[it.esc.fotos?.[0] ?? 0];
    const nom = s.tipo === 'intro' ? 'Inicio' : s.tipo === 'cierre' ? 'Cierre' : (it.p.nombre || it.orig.nombre);
    return `<button class="rle-seg ${s.tipo}" style="width:${(s.dur / T * 100).toFixed(3)}%" onclick="rlIr(${(s.t0 + .05).toFixed(2)});rleAbrir('${s.tipo === 'prenda' ? it.esc.id : s.tipo}')" title="${rleE(nom)} · ${s.dur.toFixed(1)} s">
      ${foto ? `<img src="${igEsc(igMini(foto, 120))}" alt="" loading="lazy">` : ''}<span>${rleE(nom)}</span><small>${s.dur.toFixed(1)}s</small>
      ${s.tr ? `<i class="rle-tr" title="${rleE(RL_TRANSICIONES[s.tr.tipo]?.nombre || '')}">${{ suave: '◐', corte: '✂', desenfoque: '◌', flash: '✦', pelicula: '▤', barrido: '»' }[s.tr.tipo] || '·'}</i>` : ''}</button>`;
  }).join('');
  const beats = (L.beats || []).filter(b => b < T).map(b => `<i style="left:${(b / T * 100).toFixed(3)}%"></i>`).join('');
  const marcas = Array.from({ length: Math.floor(T / 5) + 1 }, (_, i) => `<span style="left:${(i * 5 / T * 100).toFixed(3)}%">${rlReloj(i * 5)}</span>`).join('');
  return `<div class="rle-linea" id="rleLineaBox">
      <div class="rle-segs">${segs}</div>
      <div class="rle-beats" aria-hidden="true">${beats}</div>
      <div class="rle-regla" aria-hidden="true">${marcas}</div>
      <div class="rle-cabezal" id="rleCabezal" style="left:${(Math.min(R.t, T) / T * 100).toFixed(3)}%"></div>
    </div>
    <p class="igx-nota mini">Total ${T.toFixed(1)} s · ${L.segs.length} escenas${L.beats?.length ? ` · ${RL.beats?.bpm || ''} BPM, cortes al ritmo` : ''}</p>`;
}
function rleLineaUI() { const el = document.getElementById('rleLinea'); if (el) el.innerHTML = rleLinea(); }
function rleCabezal() {
  const c = document.getElementById('rleCabezal'); if (!c || !RL.prep) return;
  const T = rlDuracionActual() || 1; c.style.left = (Math.min(IG.reel.t, T) / T * 100).toFixed(3) + '%';
}
function rleFilaFija(tipo) {
  const R = IG.reel, d = tipo === 'intro' ? R.intro : R.cierre, abierta = R.escenaAbierta === tipo, e0 = RL_ESTILOS[R.estilo] || RL_ESTILOS.nuevos;
  return `<div class="rle-fila fija ${abierta ? 'abierta' : ''} ${d.activa === false ? 'apagada' : ''}">
    <div class="rle-fila-cab">
      <span class="rle-asa fija" aria-hidden="true">${tipo === 'intro' ? '▶' : '■'}</span>
      <button class="rle-fila-nom" onclick="rleAbrir('${tipo}')"><b>${tipo === 'intro' ? 'Introducción' : 'Cierre'}</b><small>${d.activa === false ? 'Apagada' : (d.dur || (tipo === 'intro' ? RL.INTRO : RL.OUTRO)) + ' s'}</small></button>
      <label class="igx-switch"><input type="checkbox" ${d.activa !== false ? 'checked' : ''} onchange="rleFija('${tipo}','activa',this.checked)" ${rleDis()}><span class="igx-switch-ui"></span></label>
    </div>
    ${abierta ? `<div class="rle-fila-cuerpo">
      <label>Duración (s)<input type="number" class="igx-input" min="1" max="8" step=".1" value="${d.dur || (tipo === 'intro' ? RL.INTRO : RL.OUTRO)}" onchange="rleFija('${tipo}','dur',Number(this.value))" ${rleDis()}></label>
      <label>Título<input class="igx-input" maxlength="60" value="${rleE(d.titulo || '')}" placeholder="${rleE(tipo === 'intro' ? e0.titulo : e0.cierre)}" onchange="rleFija('${tipo}','titulo',this.value||null)" ${rleDis()}></label>
      ${tipo === 'intro'
        ? `<label>Subtítulo<input class="igx-input" maxlength="90" value="${rleE(d.sub ?? '')}" placeholder="${rleE(e0.sub)}" onchange="rleFija('intro','sub',this.value)" ${rleDis()}></label>`
        : `<label>Botón<input class="igx-input" maxlength="60" value="${rleE(d.cta || '')}" placeholder="${RL.SITIO}" onchange="rleFija('cierre','cta',this.value||null)" ${rleDis()}></label>`}
    </div>` : ''}
  </div>`;
}
function rleFija(tipo, k, v) {
  const R = IG.reel; if (rlOcupado()) return;
  R[tipo] = { ...R[tipo], [k]: k === 'dur' ? Math.max(1, Math.min(8, Number(v) || (tipo === 'intro' ? RL.INTRO : RL.OUTRO))) : v };
  rlDescartarVideo(); rlCambio(); igRefrescar();
}
function rleFila(e, i) {
  const R = IG.reel, p = getDB().find(x => x.id === e.prendaId), abierta = R.escenaAbierta === e.id;
  if (!p) return '';
  const foto = p.imagenes?.[e.fotos?.[0] ?? 0] || p.imagenes?.[0];
  return `<div class="rle-fila ${abierta ? 'abierta' : ''}" data-escena="${rleE(e.id)}">
    <div class="rle-fila-cab">
      <span class="rle-asa" title="Arrastrar" aria-label="Arrastrar para ordenar" role="button" tabindex="0">⋮⋮</span>
      ${foto ? `<img src="${igEsc(igMini(foto, 96))}" alt="" loading="lazy">` : '<i class="rle-sinfoto chica">Sin foto</i>'}
      <button class="rle-fila-nom" onclick="rleAbrir('${rleE(e.id)}')"><b>${i + 1}. ${rleE(e.textos?.nombre || p.nombre)}</b><small>${(e.dur || R.seg)} s · ${rleE(RL_TRANSICIONES[e.transicion]?.nombre || 'transición del estilo')}</small></button>
      <span class="rle-acc">
        <button onclick="rleMover('${rleE(e.id)}',-1)" ${rleDis()} aria-label="Subir">↑</button>
        <button onclick="rleMover('${rleE(e.id)}',1)" ${rleDis()} aria-label="Bajar">↓</button>
        <button onclick="rleDuplicar('${rleE(e.id)}')" ${rleDis()} aria-label="Duplicar" title="Duplicar">⧉</button>
        <button onclick="rleBorrar('${rleE(e.id)}')" ${rleDis()} aria-label="Eliminar" title="Eliminar">✕</button>
      </span>
    </div>
    ${abierta ? rleEditor(e, p) : ''}
  </div>`;
}
function rleEditor(e, p) {
  const R = IG.reel, c = { ...RL_CAMPOS_BASE, disponibilidad: !!RL_PRODUCCION[R.produccion]?.contador, ...(e.campos || {}) };
  const fotos = (p.imagenes || []).map((u, i) => [u, i]).filter(([u]) => u).slice(0, 8);
  const usadas = rlFotosDe(e, p), fa = Math.min(R.fotoAjuste || 0, Math.max(0, usadas.length - 1)), ij = usadas[fa], aj = e.ajustes?.[ij] || { escala: 1, x: 0, y: 0 };
  const id = rleE(e.id), D = rleDis();
  const nombresCampo = { nombre: 'Nombre', marca: 'Marca', talla: 'Talla', estado: 'Estado', precio: 'Precio', anterior: 'Precio anterior', disponibilidad: 'Disponibilidad' };
  return `<div class="rle-fila-cuerpo">
    <div class="rle-rejilla">
      <label>Duración (s)<input type="number" class="igx-input" min=".8" max="15" step=".1" value="${e.dur || R.seg}" onchange="rleEscena('${id}','dur',Number(this.value))" ${D}></label>
      <label>Entrada<select class="igx-input" onchange="rleEscena('${id}','entrada',this.value)" ${D}>${rleOpc(RL_ENTRADAS, e.entrada, true, 'La del estilo')}</select></label>
      <label>Salida<select class="igx-input" onchange="rleEscena('${id}','salida',this.value)" ${D}>${rleOpc(RL_SALIDAS, e.salida, true, 'La del estilo')}</select></label>
      <label>Transición al entrar<select class="igx-input" onchange="rleEscena('${id}','transicion',this.value)" ${D}>${rleOpc(RL_TRANSICIONES, e.transicion, true, 'La del estilo')}</select></label>
      <label>Movimiento de cámara<select class="igx-input" onchange="rleEscena('${id}','movimiento',this.value)" ${D}>${rleOpc(RL_MOVIMIENTOS, e.movimiento, true, 'El del estilo')}</select></label>
      <label>Texto<select class="igx-input" onchange="rleEscena('${id}','posTexto',this.value)" ${D}>${rleOpc({ abajo: 'Abajo', arriba: 'Arriba' }, e.posTexto, true, 'Automático')}</select></label>
    </div>
    <div class="rle-sub">Fotos <select class="igx-input mini" onchange="rleEscena('${id}','modoFotos',this.value)" ${D}>${rleOpc({ secuencia: 'Una tras otra', collage: 'Aparecen juntas', una: 'Solo la primera' }, e.modoFotos, true, 'Como el estilo')}</select></div>
    <div class="rle-fotos">${fotos.length ? fotos.map(([u, i]) => `<button class="${usadas.includes(i) ? 'on' : ''}" onclick="rleFoto('${id}',${i})" ${D}><img src="${igEsc(igMini(u, 120))}" alt="Foto ${i + 1}" loading="lazy">${usadas.includes(i) ? `<em>${usadas.indexOf(i) + 1}</em>` : ''}</button>`).join('') : '<span class="igx-nota mini">Esta prenda no tiene fotos: la escena va solo con texto.</span>'}</div>
    ${usadas.length ? `<div class="rle-sub">Encuadre de la foto ${usadas.length > 1 ? usadas.map((_, k) => `<button class="igx-chip-btn ${k === fa ? 'on' : ''}" onclick="IG.reel.fotoAjuste=${k};igRefrescar()">${k + 1}</button>`).join('') : ''}</div>
    <div class="rle-rejilla">
      <label>Escala <output>${aj.escala.toFixed(2)}</output><input type="range" min=".5" max="2" step=".01" value="${aj.escala}" oninput="rleAjuste('${id}',${ij},'escala',this.value,false)" onchange="rleAjuste('${id}',${ij},'escala',this.value,true)" ${D}></label>
      <label>Horizontal <output>${aj.x.toFixed(2)}</output><input type="range" min="-1" max="1" step=".01" value="${aj.x}" oninput="rleAjuste('${id}',${ij},'x',this.value,false)" onchange="rleAjuste('${id}',${ij},'x',this.value,true)" ${D}></label>
      <label>Vertical <output>${aj.y.toFixed(2)}</output><input type="range" min="-1" max="1" step=".01" value="${aj.y}" oninput="rleAjuste('${id}',${ij},'y',this.value,false)" onchange="rleAjuste('${id}',${ij},'y',this.value,true)" ${D}></label>
      <button class="igx-btn ghost mini" onclick="rleAjusteReset('${id}',${ij})" ${D}>Encuadre automático</button>
    </div>` : ''}
    <div class="rle-sub">Qué información aparece</div>
    <div class="rle-campos">${Object.entries(nombresCampo).map(([k, n]) => `<label class="rle-check"><input type="checkbox" ${c[k] ? 'checked' : ''} onchange="rleCampo('${id}','${k}',this.checked)" ${D}> ${n}</label>`).join('')}</div>
    <div class="rle-rejilla">
      <label>Nombre<input class="igx-input" maxlength="140" value="${rleE(e.textos?.nombre || '')}" placeholder="${rleE(p.nombre)}" onchange="rleTexto('${id}','nombre',this.value)" ${D}></label>
      <label>Marca<input class="igx-input" maxlength="60" value="${rleE(e.textos?.marca || '')}" placeholder="${rleE(p.marca || 'Sin marca en el inventario')}" onchange="rleTexto('${id}','marca',this.value)" ${D}></label>
      <label>Línea extra<input class="igx-input" maxlength="80" value="${rleE(e.textos?.extra || '')}" placeholder="Ej. Pieza única · 1 de 1" onchange="rleTexto('${id}','extra',this.value)" ${D}></label>
    </div>
    <p class="igx-nota mini">Talla: ${rleE(rlTalla(p) || '—')} · Estado: ${rleE(p.estado || '—')} · Precio: $${igNum(p.precio_venta)}${Number(p.precioAnterior) > Number(p.precio_venta) ? ` (antes $${igNum(p.precioAnterior)})` : ''} · ${p.apartada ? 'Apartada' : 'Disponible'}. Estos datos vienen del inventario y no se cambian aquí.</p>
  </div>`;
}
const rleBusca = id => IG.reel.escenas.find(e => e.id === id);
function rleAbrir(id) { const R = IG.reel; R.escenaAbierta = R.escenaAbierta === id ? null : id; R.fotoAjuste = 0; igRefrescar(); }
function rleTras() { rlDescartarVideo(); rlCambio(); igRefrescar(); }
function rleEscena(id, k, v) {
  const e = rleBusca(id); if (!e || rlOcupado()) return;
  e[k] = k === 'dur' ? Math.max(.8, Math.min(15, Number(v) || IG.reel.seg)) : v;
  rleTras();
}
function rleCampo(id, k, on) { const e = rleBusca(id); if (!e || rlOcupado()) return; e.campos = { ...RL_CAMPOS_BASE, disponibilidad: !!RL_PRODUCCION[IG.reel.produccion]?.contador, ...(e.campos || {}), [k]: !!on }; rleTras(); }
function rleTexto(id, k, v) { const e = rleBusca(id); if (!e || rlOcupado()) return; e.textos = { ...(e.textos || {}), [k]: String(v || '').trim() || null }; rleTras(); }
function rleFoto(id, i) {
  const e = rleBusca(id), p = e && getDB().find(x => x.id === e.prendaId); if (!e || !p || rlOcupado()) return;
  let lista = rlFotosDe(e, p);
  lista = lista.includes(i) ? lista.filter(x => x !== i) : [...lista, i].slice(0, 4);
  if (!lista.length) return toast('La escena necesita al menos una foto (o quita todas desde el inventario).');
  e.fotos = lista; RL.prep = null; rleTras();
}
function rleAjuste(id, i, k, v, fin) {
  const e = rleBusca(id); if (!e || rlOcupado()) return;
  e.ajustes = { ...(e.ajustes || {}), [i]: { escala: 1, x: 0, y: 0, ...(e.ajustes?.[i] || {}), [k]: Number(v) } };
  RL.comps?.clear?.();
  const out = document.activeElement?.closest?.('label')?.querySelector('output'); if (out) out.textContent = Number(v).toFixed(2);
  // Lleva la vista previa a esa escena para ver el cambio en vivo
  if (RL.prep?.clave === rlClave()) {
    const A = rlArmado(RL.prep), s = A.linea.segs.find(x => x.tipo === 'prenda' && A.items[x.i].esc.id === id);
    if (s && (IG.reel.t < s.t0 || IG.reel.t > s.t0 + s.dur)) IG.reel.t = s.t0 + s.dur * .6;
  }
  rlPintar(); rlControles();
  if (fin) { rlDescartarVideo(); rlCambio(); }
}
function rleAjusteReset(id, i) { const e = rleBusca(id); if (!e) return; const a = { ...(e.ajustes || {}) }; delete a[i]; e.ajustes = a; RL.comps?.clear?.(); rleTras(); }
function rleMover(id, d) {
  const R = IG.reel, i = R.escenas.findIndex(e => e.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= R.escenas.length || rlOcupado()) return;
  const [e] = R.escenas.splice(i, 1); R.escenas.splice(j, 0, e);
  rlSincronizarSel(); rleTras();
}
function rleDuplicar(id) {
  const R = IG.reel, i = R.escenas.findIndex(e => e.id === id);
  if (i < 0 || rlOcupado()) return;
  if (R.escenas.length >= 20) return toast('Máximo 20 escenas por video');
  const copia = { ...JSON.parse(JSON.stringify(R.escenas[i])), id: RlProyecto.uid('e') };
  R.escenas.splice(i + 1, 0, copia); R.escenaAbierta = copia.id;
  rlSincronizarSel(); rleTras();
}
function rleBorrar(id) {
  const R = IG.reel, i = R.escenas.findIndex(e => e.id === id);
  if (i < 0 || rlOcupado()) return;
  R.escenas.splice(i, 1);
  rlSincronizarSel(); rleTras();
}
// Arrastrar y soltar con el mouse o con el dedo (pointer events: funciona en iPhone)
function rleArrastre() {
  const lista = document.getElementById('rleEscenas'); if (!lista || lista.dataset.dd) return;
  lista.dataset.dd = '1';
  lista.addEventListener('pointerdown', ev => {
    const asa = ev.target.closest('.rle-asa:not(.fija)'); if (!asa || rlOcupado()) return;
    const fila = asa.closest('.rle-fila'); ev.preventDefault();
    fila.classList.add('arrastrando');
    RLE.arrastre = { fila, id: ev.pointerId };
    const mover = e2 => {
      const filas = [...lista.querySelectorAll('.rle-fila[data-escena]')].filter(f => f !== fila);
      const destino = filas.find(f => { const r = f.getBoundingClientRect(); return e2.clientY < r.top + r.height / 2; });
      if (destino) lista.insertBefore(fila, destino); else lista.insertBefore(fila, lista.querySelector('.rle-fila.fija:last-child'));
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
      fila.classList.remove('arrastrando'); RLE.arrastre = null;
      const orden = [...lista.querySelectorAll('.rle-fila[data-escena]')].map(f => f.dataset.escena);
      const R = IG.reel, antes = R.escenas.map(e => e.id).join();
      if (orden.join() !== antes) { R.escenas = orden.map(id => R.escenas.find(e => e.id === id)).filter(Boolean); rlSincronizarSel(); rleTras(); }
    };
    // En window (no en el asa): mover la fila en el DOM suelta la captura del puntero
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  });
  lista.addEventListener('keydown', ev => {
    const asa = ev.target.closest?.('.rle-asa:not(.fija)'); if (!asa || !['ArrowUp', 'ArrowDown'].includes(ev.key)) return;
    ev.preventDefault(); rleMover(asa.closest('.rle-fila').dataset.escena, ev.key === 'ArrowUp' ? -1 : 1);
  });
}

// ── 5 · Música y animación ──────────────────────────────────
function rlePaso5() {
  const R = IG.reel, a = R.audio, D = rleDis(), bib = RLE.bib || [], sonando = RlAudio.escuchando();
  const actual = a.fuente ? (a.fuente.tipo === 'propio' ? `Tu audio: ${a.nombre || 'propio'}` : (RlAudio.pista(a.fuente.id)?.titulo || a.nombre || a.fuente.id)) : 'Sin música';
  return `<section class="igx-card rle-paso" id="rlePaso5">
    <div class="igx-card-tit">5 · Música y animación</div>
    <div class="rle-sub">Pistas libres de derechos <small class="rl-orden">carpeta audio/ del sitio</small></div>
    <div class="rle-pistas">${bib.length ? bib.map(p => {
      const k = 'pista:' + p.id, on = a.fuente?.tipo === 'pista' && a.fuente.id === p.id;
      return `<div class="rle-pista ${on ? 'on' : ''}"><button class="rle-oir" onclick="rleEscuchar('pista','${rleE(p.id)}')" aria-label="${sonando === k ? 'Parar' : 'Escuchar'}">${sonando === k ? '■' : '▶'}</button>
        <span><b>${rleE(p.titulo)}</b><small>${rleE(p.autor || '')}${p.bpm ? ' · ' + p.bpm + ' BPM' : ''} · ${rleE(p.licencia || '')}</small></span>
        <button class="igx-btn ${on ? 'grad' : 'ghost'} mini" onclick="rleUsar('pista','${rleE(p.id)}')" ${D}>${on ? 'Elegida' : 'Usar'}</button></div>`; }).join('') : '<span class="igx-nota mini">Cargando la biblioteca…</span>'}</div>
    <div class="rle-fila-audio">
      <label class="igx-btn ghost mini rle-subir">Subir audio propio<input type="file" accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg" onchange="rleSubirAudio(this)" ${D} hidden></label>
      ${a.fuente?.tipo === 'propio' ? `<button class="rle-oir" onclick="rleEscuchar('propio','${rleE(a.fuente.id)}')">${sonando === 'propio:' + a.fuente.id ? '■' : '▶'}</button>` : ''}
      <span class="rle-actual"><b>${rleE(actual)}</b>${R.audioCarga ? ` · <i>${rleE(R.audioCarga)}</i>` : ''}</span>
      ${a.fuente ? `<button class="igx-btn ghost mini" onclick="rleUsar('',null)" ${D}>Quitar música</button>` : ''}
    </div>
    <p class="igx-nota mini">Usa solo música con permiso (tuya o con licencia libre). El audio propio se guarda en este dispositivo con el proyecto; no se sube a ningún lado.</p>
    <div class="rle-rejilla">
      <label>Volumen <output>${Math.round(a.volumen * 100)}%</output><input type="range" min="0" max="1.2" step=".01" value="${a.volumen}" oninput="rleAudioVal('volumen',this.value,false)" onchange="rleAudioVal('volumen',this.value,true)" ${D}></label>
      <label>Empieza en (s)<input type="number" class="igx-input" min="0" max="600" step=".1" value="${a.inicio}" onchange="rleAudioVal('inicio',this.value,true)" ${D}></label>
      <label>Duración del audio (s)<input type="number" class="igx-input" min="0" max="120" step=".5" value="${a.duracion || ''}" placeholder="Todo el video" onchange="rleAudioVal('duracion',this.value,true)" ${D}></label>
      <label>Fade de entrada (s)<input type="number" class="igx-input" min="0" max="8" step=".1" value="${a.fadeIn}" onchange="rleAudioVal('fadeIn',this.value,true)" ${D}></label>
      <label>Fade de salida (s)<input type="number" class="igx-input" min="0" max="8" step=".1" value="${a.fadeOut}" onchange="rleAudioVal('fadeOut',this.value,true)" ${D}></label>
      <label>Ambiente<select class="igx-input" onchange="rleAudioVal('ambiente',this.value,true)" ${D}>${rleOpc({ '': 'Ninguno', vinilo: 'Vinil (crujido suave)', cuarto: 'Cuarto (rumor bajo)' }, a.ambiente, false)}</select></label>
    </div>
    <div class="rle-switches">
      <label class="igx-switch"><input type="checkbox" ${a.ritmo ? 'checked' : ''} onchange="rleAudioVal('ritmo',this.checked,true)" ${D}><span class="igx-switch-ui"></span><span>Cortes al ritmo${RL.beats?.bpm ? ` (${RL.beats.bpm} BPM)` : ''}</span></label>
      <label class="igx-switch"><input type="checkbox" ${a.sfx ? 'checked' : ''} onchange="rleAudioVal('sfx',this.checked,true)" ${D}><span class="igx-switch-ui"></span><span>Efectos sutiles en las transiciones</span></label>
    </div>
    <div class="rle-sub">Animación</div>
    <div class="rle-rejilla">
      <label>Velocidad <output>${R.velocidad.toFixed(2)}×</output><input type="range" min=".5" max="2" step=".05" value="${R.velocidad}" oninput="rleVal('velocidad',this.value,false)" onchange="rleVal('velocidad',this.value,true)" ${D}></label>
      <label>Intensidad de efectos <output>${Math.round(R.intensidad * 100)}%</output><input type="range" min="0" max="1" step=".05" value="${R.intensidad}" oninput="rleVal('intensidad',this.value,false)" onchange="rleVal('intensidad',this.value,true)" ${D}></label>
      <label>Transiciones<select class="igx-input" onchange="rlCambiar('transicion',this.value)" ${D}>${rleOpc(RL_TRANSICIONES, R.transicion, true, 'Las del estilo')}</select></label>
      <label>Duración total (s)<input type="number" class="igx-input" min="5" max="90" step="1" value="${R.durTotal || ''}" placeholder="Automática" onchange="rleVal('durTotal',this.value,true)" ${D}></label>
    </div>
  </section>`;
}
function rleVal(k, v, fin) {
  const R = IG.reel; if (rlOcupado()) return;
  R[k] = k === 'durTotal' ? (Number(v) > 0 ? Math.max(5, Math.min(90, Number(v))) : 0) : Number(v);
  const out = document.activeElement?.closest?.('label')?.querySelector('output');
  if (out) out.textContent = k === 'velocidad' ? R[k].toFixed(2) + '×' : Math.round(R[k] * 100) + '%';
  rlPintar(); rlControles();
  if (fin) rleTras();
}
function rleAudioVal(k, v, fin) {
  const R = IG.reel; if (rlOcupado()) return;
  const a = { ...R.audio };
  if (k === 'ritmo' || k === 'sfx') a[k] = !!v;
  else if (k === 'ambiente') a[k] = v;
  else a[k] = Math.max(0, Number(v) || 0);
  R.audio = RlProyecto.normAudio(a);
  const out = document.activeElement?.closest?.('label')?.querySelector('output'); if (out && k === 'volumen') out.textContent = Math.round(R.audio.volumen * 100) + '%';
  if (fin) { if (k === 'inicio' || k === 'ritmo') rleCargarRitmo(); rleTras(); }
}
async function rleEscuchar(tipo, id) {
  const k = tipo + ':' + id;
  if (RlAudio.escuchando() === k) { RlAudio.parar(); return igRefrescar(); }
  try {
    IG.reel.audioCarga = 'Preparando…'; igRefrescar();
    const a = IG.reel.audio, mismo = a.fuente?.tipo === tipo && a.fuente.id === id;
    await RlAudio.escuchar({ tipo, id }, { inicio: mismo ? a.inicio : 0, volumen: mismo ? a.volumen : .8 });
  } catch (e) { toast(e.message); }
  IG.reel.audioCarga = ''; igRefrescar();
}
document.addEventListener('rl-audio-fin', () => { if (IG.vista === 'reels') igRefrescar(); });
function rleUsar(tipo, id) {
  const R = IG.reel; if (rlOcupado()) return;
  RlAudio.parar();
  if (!tipo) R.audio = { ...R.audio, fuente: null, nombre: '' };
  else { const p = tipo === 'pista' ? RlAudio.pista(id) : null; R.audio = { ...R.audio, fuente: { tipo, id }, nombre: p?.titulo || R.audio.nombre, inicio: 0 }; }
  RL.beats = null;
  rleCargarRitmo(); rleTras();
}
async function rleSubirAudio(input) {
  const f = input.files?.[0]; input.value = '';
  if (!f || rlOcupado()) return;
  const R = IG.reel;
  try {
    R.audioCarga = 'Leyendo el audio…'; igRefrescar();
    const g = await RlProyecto.guardarAudio(f);
    await RlAudio.buffer({ tipo: 'propio', id: g.id });   // comprueba que sí se puede leer
    R.audio = { ...R.audio, fuente: { tipo: 'propio', id: g.id }, nombre: g.nombre, inicio: 0 };
    RL.beats = null; rleCargarRitmo();
    toast('Audio listo');
  } catch (e) { toast(e.message || 'No se pudo leer el audio'); }
  R.audioCarga = ''; rleTras();
}
// Detecta los golpes de la música (una vez por pista e inicio) y vuelve a armar la línea de tiempo
function rleCargarRitmo() {
  const a = IG.reel.audio;
  if (!a?.fuente || !a.ritmo) return;
  const clave = a.fuente.tipo + ':' + a.fuente.id + '@' + (a.inicio || 0);
  if (RL.beats?.clave === clave) return;
  RlAudio.ritmo(a.fuente).then(r => {
    if (!r) return;
    RL.beats = { clave, lista: RlAudio.beatsEnVideo(r, a.inicio, 600), bpm: r.bpm };
    RL.revision = null;
    if (IG.vista === 'reels') { rlPintar(); rlControles(); rleLineaUI(); rlZonaUI(); }
  }).catch(e => { IG.reel.audioCarga = ''; toast(e.message); });
}

// ── 6 · Vista previa ────────────────────────────────────────
function rlePaso6() {
  const R = IG.reel, conVideo = !!R.video && R.verVideo, dur = rlDuracionActual(), F = RL_FORMATOS[R.formato] || RL_FORMATOS.reels;
  const red = F.red === 'tiktok' ? 'TikTok' : 'Instagram';
  return `<div class="igx-card rl-prev rle-paso" id="rlePaso6">
    <div class="igx-card-tit">6 · Vista previa${R.video ? `<span class="rl-pestanas"><button class="${!conVideo ? 'on' : ''}" onclick="IG.reel.verVideo=false;igRefrescar()">Diseño</button><button class="${conVideo ? 'on' : ''}" onclick="IG.reel.verVideo=true;IG.reel.reproduciendo=false;igRefrescar()">Video final</button></span>` : ''}</div>
    <div class="rl-lienzo ${R.zonas ? 'con-zonas' : ''} ${R.recorte ? 'con-recorte' : ''} fmt-${R.formato}" id="rlLienzo" style="aspect-ratio:${F.w}/${F.h}">
      ${conVideo ? `<video src="${R.video}" controls playsinline loop ${R.audioInfo ? '' : 'muted'} autoplay></video>` : `<canvas id="rlCanvas" width="${RL.PREVIEW}" height="${Math.round(RL.PREVIEW * F.h / F.w)}" onclick="rlReproducir()" aria-label="Vista previa del Reel"></canvas>`}
      ${rlCapas()}
      ${R.estado === 'armando' ? `<div class="rl-avance"><b id="rlAvanceTxt">${rleE(R.fase || 'Creando video…')} ${Math.round(R.progreso * 100)}%</b><span class="rl-barra"><i style="width:${Math.round(R.progreso * 100)}%"></i></span><button class="igx-btn ghost mini" onclick="rlCancelar()">Cancelar</button></div>` : ''}
    </div>
    ${conVideo ? '' : `<div class="rl-controles">
      <button class="rl-play" id="rlPlay" onclick="rlReproducir()" aria-label="Reproducir">${rlIcoPlay(R.reproduciendo)}</button>
      <input type="range" id="rlTiempo" min="0" max="${dur.toFixed(2)}" step="0.01" value="${Math.min(R.t, dur).toFixed(2)}" oninput="rlIr(this.value)" aria-label="Tiempo">
      <span class="rl-reloj" id="rlReloj">${rlReloj(R.t)} / ${rlReloj(dur)}</span>
    </div>`}
    <div class="rl-vistas">
      <label class="igx-switch"><input type="checkbox" ${R.zonas ? 'checked' : ''} onchange="rlVerCapa('zonas',this.checked)"><span class="igx-switch-ui"></span><span>Zonas de ${red}</span></label>
      ${F.perfil ? `<label class="igx-switch"><input type="checkbox" ${R.recorte ? 'checked' : ''} onchange="rlVerCapa('recorte',this.checked)"><span class="igx-switch-ui"></span><span>Recorte del perfil (3:4)</span></label>` : ''}
      ${R.audio?.fuente || R.audio?.ambiente ? `<label class="igx-switch"><input type="checkbox" ${R.escuchar ? 'checked' : ''} onchange="IG.reel.escuchar=this.checked;if(!this.checked)RlAudio.pararMezcla();else if(IG.reel.reproduciendo)rlSonarDesde(IG.reel.t)"><span class="igx-switch-ui"></span><span>Con sonido</span></label>` : ''}
    </div>
    <p class="rl-zona-ok" id="rlZonaOk">${rlZonaTexto()}</p>
    ${rleAvisos()}
  </div>`;
}
function rleAvisos() {
  const R = IG.reel, out = [...(R.avisos || [])];
  if (RL.prep && RL.prep.clave === rlClave()) {
    if (RL.prep.faltan) out.push(`${RL.prep.faltan} foto(s) no cargaron: esas escenas siguen con las fotos que sí cargaron o solo con texto.`);
    if (RL.prep.sinFoto) out.push(`${RL.prep.sinFoto} prenda(s) sin foto: su escena va solo con texto.`);
  }
  if (R.audio?.fuente?.tipo === 'propio' && R.audioError) out.push(R.audioError);
  return out.length ? `<ul class="rle-avisos">${out.map(x => `<li>${rleE(x)}</li>`).join('')}</ul>` : '';
}

// ── 7 · Exportar ────────────────────────────────────────────
function rlePaso7() {
  const R = IG.reel, ocupado = rlOcupado(), sel = rlSeleccion(), F = RL_FORMATOS[R.formato] || RL_FORMATOS.reels;
  const dur = rlDuracionActual(), cal = RL_CALIDADES[R.calidad] || RL_CALIDADES.alta;
  const mb = (cal.mbps * Math.sqrt((R.fps || 30) / 30) * (F.w * F.h) / (1080 * 1920) * dur / 8 + (R.audio?.fuente ? dur * .024 : 0));
  const nombre = { reels: 'reel', stories: 'historia', tiktok: 'tiktok', feed: 'feed' }[R.formato] || 'reel';
  const u = R.ultimoRender;
  return `<div class="igx-card rle-paso rle-export" id="rlePaso7">
    <div class="igx-card-tit">7 · Exportar</div>
    <div class="igx-fila izq"><span class="igx-nota mini">Cuadros por segundo</span>
      ${[24, 30, 60].map(x => `<button class="igx-chip-btn ${Number(R.fps) === x ? 'on' : ''}" onclick="rlCambiar('fps',${x})" ${rleDis()}>${x}</button>`).join('')}</div>
    <div class="igx-fila izq"><span class="igx-nota mini">Calidad</span>
      ${Object.entries(RL_CALIDADES).map(([k, c]) => `<button class="igx-chip-btn ${R.calidad === k ? 'on' : ''}" onclick="rlCambiar('calidad','${k}')" title="${c.desc}" ${rleDis()}>${c.nombre}</button>`).join('')}</div>
    <p class="igx-nota mini">Dura ${rlReloj(Math.round(dur))} · ${F.w} × ${F.h} · ${R.fps || 30} cuadros por segundo · MP4 H.264${R.audio?.fuente || R.audio?.ambiente ? ' + audio' : ''} · unos ${Math.max(1, Math.round(mb))} MB</p>
    ${u && !u.ok && !R.video ? `<p class="rle-falla">El último intento no terminó (${rleE(u.error || 'error')}). Tu proyecto quedó igual: puedes volver a crearlo.</p>` : ''}
    <div class="igx-fila">
      <button class="igx-btn grad" onclick="rlCrear()" ${sel.size && !ocupado ? '' : 'disabled'}>${R.estado === 'armando' ? 'Creando video…' : R.video ? 'Volver a crear el video' : 'Crear video'}</button>
      ${R.video ? `<a class="igx-btn ghost" href="${R.video}" download="${nombre}-stiimpys.${R.ext || 'mp4'}">Descargar video</a>` : ''}
      ${R.portada ? `<a class="igx-btn ghost" href="${R.portada}" download="portada-${nombre === 'reel' ? 'reel-' : nombre + '-'}stiimpys.jpg">Descargar portada</a>` : ''}
      ${R.audioAparte ? `<a class="igx-btn ghost" href="${R.audioAparte}" download="audio-${nombre}-stiimpys.wav">Descargar audio (WAV)</a>` : ''}
    </div>
    ${R.video ? `
      <div class="rl-final">
        ${R.portada ? `<img class="rl-portada" src="${R.portada}" alt="Portada del Reel">` : ''}
        <div><b>Listo: ${R.ext === 'mp4' ? 'MP4' : 'WebM'} ${F.w} × ${F.h}${R.audioInfo === 'aac' ? ' con audio AAC' : R.audioInfo === 'opus' ? ' con audio Opus' : R.audioInfo ? ' con audio' : ', sin audio'}</b><span>${R.motor === 'webcodecs' ? 'Cuadro por cuadro, sin saltos.' : 'Grabado en tiempo real.'} ${Math.round(R.blob.size / 1024 / 102.4) / 10} MB. ${F.perfil ? 'La portada viene aparte, pensada para el recorte 3:4 de tu perfil.' : 'La portada viene aparte.'}</span></div>
      </div>
      ${F.publicar ? `<textarea id="rlCaption" class="igx-textarea" rows="4" maxlength="2200">${igEsc(R.caption || rlCaption())}</textarea>
      <button class="igx-btn grad grande" onclick="rlPublicar()" ${['subiendo', 'procesando', 'publicando'].includes(R.estado) ? 'disabled' : ''}>${{ subiendo: 'Subiendo video…', procesando: 'Instagram lo está procesando…', publicando: 'Publicando…' }[R.estado] || 'Publicar Reel en Instagram'}</button>
      <p class="igx-nota mini">${R.audioInfo ? 'Se publica con el audio del video.' : 'Sale sin sonido.'} Para usar música en tendencia, descárgalo y súbelo desde la app de Instagram eligiendo el audio ahí (la API no permite su biblioteca).</p>`
      : `<p class="igx-nota mini">Descárgalo y súbelo desde la app de ${F.red === 'tiktok' ? 'TikTok' : 'Instagram (Historias)'}.</p>`}` : ''}
  </div>`;
}

// ── Proyecto: guardar, abrir, plantillas, recuperación ──────
async function rleGuardar() {
  const R = IG.reel, nombre = document.getElementById('rleNombre')?.value;
  try {
    const { enNube } = await RlProyecto.guardar(R, { nombre });
    toast(enNube ? 'Borrador guardado' : 'Borrador guardado en este dispositivo (sin conexión con el servidor)');
    RLE.lista = null; rleCargarLista();
  } catch (e) { toast(e.message || 'No se pudo guardar'); }
  igRefrescar();
}
async function rleCargarLista() {
  if (RLE.cargando) return;
  RLE.cargando = true;
  try { RLE.lista = await RlProyecto.listar(); } catch { RLE.lista = { proyectos: [], plantillas: [] }; }
  RLE.cargando = false;
  if (IG.vista === 'reels') igRefrescar();
}
function rleProyectos() { const R = IG.reel; R.panelProyectos = !R.panelProyectos; if (R.panelProyectos) rleCargarLista(); igRefrescar(); }
function rlePanelProyectos() {
  const L = RLE.lista;
  if (!L) return '<div class="igx-card rle-panel">Cargando tus proyectos…</div>';
  return `<div class="igx-card rle-panel">
    <div class="igx-card-tit">Mis proyectos ${L.sinRed ? '<small class="rl-orden">sin conexión: solo los de este dispositivo</small>' : ''}</div>
    ${L.proyectos.length ? `<ul class="rle-lista">${L.proyectos.map(p => `<li><span><b>${rleE(p.nombre || 'Sin nombre')}</b><small>${(p.escenas || []).length} escenas · ${rleE(RL_PRODUCCION[p.ajustes?.produccion]?.nombre || 'Clásico')} · ${rleE(RL_FORMATOS[p.ajustes?.formato]?.corto || 'Reels')} · ${new Date(p.actualizado || Date.now()).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}${p.ultimoRender ? (p.ultimoRender.ok ? ' · video creado' : ' · el último render no terminó') : ''}</small></span>
      <span class="rle-acc"><button class="igx-btn ghost mini" onclick="rleAbrirProyecto('${rleE(p.id)}')" ${rleDis()}>Abrir</button><button class="igx-btn ghost mini" onclick="rleDuplicarProyecto('${rleE(p.id)}')">Duplicar</button><button class="igx-btn ghost mini" onclick="rleBorrarProyecto('${rleE(p.id)}')">Borrar</button></span></li>`).join('')}</ul>` : '<p class="igx-nota mini">Todavía no hay borradores. Ponle nombre arriba y toca "Guardar borrador".</p>'}
  </div>`;
}
async function rleAbrirProyecto(id) {
  const R = IG.reel; if (rlOcupado()) return;
  try {
    rlDescartarVideo();
    await RlProyecto.abrir(id, R);
    RL.prep = null; RL.beats = null; RL.revision = null; R.panelProyectos = false; R.t = 0;
    rleCargarRitmo();
    toast('Proyecto abierto');
  } catch (e) { toast(e.message); }
  igRefrescar();
}
async function rleDuplicarProyecto(id) { try { await RlProyecto.duplicar(id); toast('Proyecto duplicado'); rleCargarLista(); } catch (e) { toast(e.message); } }
async function rleBorrarProyecto(id) {
  if (!(await uiConfirm({ titulo: 'Borrar proyecto', mensaje: 'Se borra el borrador (no toca el inventario ni lo publicado). ¿Continuar?', ok: 'Borrar', peligro: true }))) return;
  await RlProyecto.borrar(id);
  if (IG.reel.proyectoId === id) { IG.reel.proyectoId = null; }
  toast('Proyecto borrado'); rleCargarLista();
}
async function rleNuevo() {
  const R = IG.reel; if (rlOcupado()) return;
  if (!(await uiConfirm({ titulo: 'Nuevo proyecto', mensaje: 'Empiezas de cero. Si no guardaste el actual, queda en la copia de recuperación de este dispositivo. ¿Continuar?', ok: 'Empezar' }))) return;
  await RlProyecto.recuperacion(R, 'nuevo-proyecto');
  rlDescartarVideo();
  RlProyecto.aEstudio({}, R);
  R.sel = null; R.escenas = []; RL.prep = null; RL.beats = null; RLE.notas = []; R.t = 0;
  igRefrescar();
}
async function rleGuardarPlantilla() {
  const nombre = await (typeof uiPrompt === 'function' ? uiPrompt({ titulo: 'Guardar plantilla', etiqueta: 'Nombre', valor: (RL_PRODUCCION[IG.reel.produccion]?.nombre || 'Mi estilo') + ' propio', ok: 'Guardar' }) : Promise.resolve(prompt('Nombre de la plantilla')));
  if (!nombre) return;
  try { const { enNube } = await RlProyecto.guardarPlantilla(IG.reel, nombre); toast(enNube ? 'Plantilla guardada' : 'Plantilla guardada en este dispositivo'); rleCargarLista(); }
  catch (e) { toast(e.message); }
}
function rleAplicarPlantilla(id) {
  const t = RLE.lista?.plantillas?.find(x => x.id === id); if (!t || rlOcupado()) return;
  RlProyecto.aplicarPlantilla(t, IG.reel); RL.comps?.clear?.(); RL.beats = null; rleCargarRitmo();
  toast(`Plantilla «${t.nombre}» aplicada`); rleTras();
}
async function rleBorrarPlantilla(id) { await RlProyecto.borrar(id, 'plantilla'); rleCargarLista(); }
function rleAvisoRecuperacion() {
  const r = RLE.recup; if (!r) return '';
  const motivo = { 'render-fallo': 'un video que no se terminó de crear', 'render-cancelado': 'un video que se canceló', 'antes-de-crear': 'un video que se estaba creando cuando se cerró la página' }[r.motivo] || 'cambios sin guardar';
  const cuando = new Date(r.cuando).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
  return `<div class="rle-recup"><span>Hay un proyecto de ${rleE(cuando)} con ${motivo} (${(r.doc?.escenas || []).length} escenas). ¿Lo recuperas con todos sus ajustes?</span>
    <button class="igx-btn grad mini" onclick="rleRecuperar()">Recuperar</button><button class="igx-btn ghost mini" onclick="rleDescartarRecup()">Descartar</button></div>`;
}
function rleRecuperar() {
  const r = RLE.recup; if (!r || rlOcupado()) return;
  rlDescartarVideo();
  RlProyecto.aEstudio(r.doc, IG.reel);
  RLE.recup = null; RL.prep = null; RL.beats = null; RL.revision = null; IG.reel.t = 0;
  rleCargarRitmo(); toast('Proyecto recuperado'); igRefrescar();
}
function rleDescartarRecup() { RLE.recup = null; igRefrescar(); }
async function rleRevisarRecuperacion() {
  if (RLE.revisado) return; RLE.revisado = true;
  let r = null;
  try { r = await RlProyecto.leerRecuperacion(); } finally { RlProyecto.recuperacionRevisada(); }
  if (!r?.doc?.escenas?.length) return;
  if (Date.now() - new Date(r.cuando).getTime() > 7 * 864e5) return;
  // Solo si es distinto de lo que ya está en pantalla
  const ahora = JSON.stringify(RlProyecto.deEstudio(IG.reel).escenas.map(e => e.prendaId)), antes = JSON.stringify(r.doc.escenas.map(e => e.prendaId));
  if (ahora === antes && r.motivo === 'cambios') return;
  RLE.recup = r;
  const el = document.getElementById('rleRecup'); if (el) el.innerHTML = rleAvisoRecuperacion();
}

// ── Auto Director ───────────────────────────────────────────
async function rleDirector(otra) {
  const R = IG.reel; if (rlOcupado()) return;
  try {
    rlDescartarVideo();
    RLE.notas = await RlDirector.proponer(R, { semilla: otra ? Math.floor(Math.random() * 1e6) : (R.director?.semilla ?? 1) + 1 });
    RL.prep = null; RL.beats = null; RL.revision = null; R.t = 0;
    rleCargarRitmo(); rlCambio();
  } catch (e) { toast(e.message); }
  igRefrescar();
}

// Al dibujar la pantalla: arrastre, biblioteca de audio, lista de proyectos y aviso de recuperación
function rleAlMontar() {
  rleArrastre();
  if (!RLE.bib) RlAudio.biblioteca().then(b => { RLE.bib = b; if (IG.vista === 'reels') igRefrescar(); }).catch(() => { RLE.bib = []; });
  if (!RLE.lista && !RLE.cargando) rleCargarLista();
  rleRevisarRecuperacion();
  rleCargarRitmo();
}
