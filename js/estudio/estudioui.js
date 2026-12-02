// ─────────────────────────────────────────────────────────────
//  js/estudio/estudioui.js — v61: Creative Studio · interfaz
//
//  Editor tipo escritorio (oscuro) que se abre encima del panel:
//    barra de proyecto · medios (izq.) · monitor (centro) · inspector (der.)
//    · línea de tiempo multipista (abajo) con su barra de herramientas.
//  En celular (≤ 760 px) cambia a una versión táctil: monitor arriba, línea
//  de tiempo con pistas más altas y pestañas abajo (Línea, Medios, Editar,
//  Exportar).
//
//  Todo cambio pasa por cambio(): guarda la foto para deshacer, aplica la
//  operación del modelo, vuelve a pintar y autoguarda.
// ─────────────────────────────────────────────────────────────
const CsUI = (() => {
  const M = CsModelo;
  const CS = {
    P: null, hist: new M.Historial(200), sel: [], t: 0, jugando: false, reloj: null, herramienta: 'seleccion', iman: true,
    zoom: 60, tabMedios: 'inventario', buscar: '', guias: { zonas: true, tercios: false }, movil: false, vistaMovil: 'linea',
    abierto: false, recup: null, exp: null, archivos: [], musica: null, minis: new Map(), editando: null, guardadoNube: false, sucio: false,
    zoomMon: 'ajustar', comparar: null, antes: null,
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = s => document.querySelector(s);
  const aviso = (m, tipo) => { if (typeof toast === 'function') toast(m, tipo); else console.log(m); };
  const CAB = () => CS.movil ? 104 : 168;   // ancho de la cabeza de cada pista
  const ALTO = k => CS.movil ? (k.tipo === 'audio' ? 68 : 76) : (k.tipo === 'audio' ? 46 : 58);
  const seleccionado = () => CS.sel.length === 1 ? M.clip(CS.P, CS.sel[0]) : null;
  const guardarPref = (k, v) => { try { localStorage.setItem('cs-' + k, JSON.stringify(v)); } catch {} };
  const leerPref = (k, d) => { try { const v = JSON.parse(localStorage.getItem('cs-' + k)); return v ?? d; } catch { return d; } };

  // ── Cambios con deshacer ──────────────────────────────────
  function cambio(etiqueta, fn, { pintar = 'todo' } = {}) {
    const antes = JSON.stringify(CS.P);
    CS.hist.guardar(CS.P, etiqueta);
    try { fn(CS.P); }
    catch (e) {
      CS.P = JSON.parse(antes); CS.hist.atras.pop();
      aviso(e.usuario ? e.message : 'No se pudo: ' + (e.message || e), 'error');
      pintarTodo(); return false;
    }
    if (JSON.stringify(CS.P) === antes) { CS.hist.atras.pop(); return false; }
    CS.sel = CS.sel.filter(id => M.clip(CS.P, id));
    CS.sucio = true;
    CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube });
    precalentar();
    if (pintar === 'todo') pintarTodo(); else if (pintar === 'linea') { pintarLinea(); pintarInspector(); dibujar(); }
    return true;
  }
  // La mezcla de audio se arma cuando el editor está quieto, así Reproducir no espera
  function precalentar() { clearTimeout(CS.tAudio); CS.tAudio = setTimeout(() => { if (CS.abierto && !CS.jugando && CS.P) CsAudio.preparar(CS.P); }, 700); }
  function deshacer() { const r = CS.hist.deshacer(CS.P); if (!r) return; CS.P = r.P; CS.sel = CS.sel.filter(id => M.clip(CS.P, id)); CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube }); pintarTodo(); precalentar(); aviso('Deshecho: ' + (r.etiqueta || 'cambio')); }
  function rehacer() { const r = CS.hist.rehacer(CS.P); if (!r) return; CS.P = r.P; CS.sel = CS.sel.filter(id => M.clip(CS.P, id)); CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube }); pintarTodo(); precalentar(); aviso('Rehecho: ' + (r.etiqueta || 'cambio')); }

  // ── Abrir y cerrar ────────────────────────────────────────
  async function abrir({ proyecto = null, desdeModoRapido = false } = {}) {
    if (!$('#csRaiz')) {
      const r = document.createElement('div'); r.id = 'csRaiz'; r.className = 'cs'; r.setAttribute('role', 'application'); r.setAttribute('aria-label', 'STMPYS Creative Studio');
      document.body.appendChild(r);
      conectarEventos(r);
    }
    $('#csRaiz').hidden = false; CS.abierto = true;
    document.documentElement.classList.add('cs-abierto');
    const mq = matchMedia('(max-width: 760px)');
    CS.movil = mq.matches;
    if (!CS.mq) { CS.mq = mq; mq.addEventListener?.('change', e => { CS.movil = e.matches; pintarEsqueleto(); }); }
    Object.assign(CS, { zoom: leerPref('zoom', 60), iman: leerPref('iman', true), guias: leerPref('guias', { zonas: true, tercios: false }) });
    if (proyecto) ponerProyecto(proyecto);
    else if (desdeModoRapido) {
      try { ponerProyecto(await CsProyectos.deModoRapido()); aviso('Tu Reel quedó en la línea de tiempo: cada foto y texto se puede editar.'); }
      catch (e) { aviso(e.message, 'error'); if (!CS.P) ponerProyecto(M.nuevoProyecto()); }
    } else if (!CS.P) ponerProyecto(M.nuevoProyecto());
    pintarEsqueleto();
    revisarRecuperacion();
    CsMedios.musica().then(l => { CS.musica = l; if (CS.tabMedios === 'musica') pintarMedios(); }).catch(() => { CS.musica = []; });
    refrescarArchivos();
  }
  function ponerProyecto(P) {
    CsAudio.parar(); parar();
    CS.P = M.normalizar(P); CS.hist.limpiar(); CS.sel = []; CS.t = 0; CS.sucio = false; CS.exp = null;
    CS.antes = JSON.parse(JSON.stringify(CS.P)); CS.comparar = null;
    CS.guardadoNube = !!P.nombre;
    CsMedios.liberar(CS.P);
    CS.abierto = true; precalentar();
  }
  function cerrar() {
    parar(); CsAudio.parar();
    if (CS.P?.clips.length) CsProyectos.recuperacion(CS.P, 'cambios');
    const r = $('#csRaiz'); if (r) r.hidden = true;
    CS.abierto = false; document.documentElement.classList.remove('cs-abierto');
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
  async function revisarRecuperacion() {
    let r = null;
    try { r = await CsProyectos.leerRecuperacion(); } finally { CsProyectos.recuperacionRevisada(); }
    if (!r?.doc?.clips?.length || Date.now() - new Date(r.cuando).getTime() > 14 * 864e5) return;
    if (r.doc.id === CS.P.id && JSON.stringify(r.doc.clips) === JSON.stringify(CS.P.clips)) return;
    CS.recup = r; pintarBarra();
  }
  async function refrescarArchivos() { CS.archivos = await CsMedios.archivos(); if (CS.tabMedios === 'archivos') pintarMedios(); }

  // ── Esqueleto ─────────────────────────────────────────────
  function pintarEsqueleto() {
    const r = $('#csRaiz'); if (!r) return;
    const L = leerPref('layout', { izq: 300, der: 320, abajo: 300, izqOculto: false, derOculto: false });
    CS.layout = L;
    r.dataset.movil = CS.movil ? '1' : '';
    r.dataset.vista = CS.vistaMovil;
    r.style.setProperty('--cs-izq', (L.izqOculto ? 0 : L.izq) + 'px');
    r.style.setProperty('--cs-der', (L.derOculto ? 0 : L.der) + 'px');
    r.style.setProperty('--cs-abajo', L.abajo + 'px');
    r.innerHTML = `
      <header class="cs-barra" id="csBarra"></header>
      <div class="cs-cuerpo">
        <aside class="cs-izq ${L.izqOculto ? 'oculto' : ''}" id="csMedios" aria-label="Medios"></aside>
        <div class="cs-sep" data-sep="izq" role="separator" aria-orientation="vertical" title="Arrastra para cambiar el ancho"></div>
        <main class="cs-centro" id="csCentro">
          <div class="cs-monitor" id="csMonitor"><canvas id="csLienzo" aria-label="Vista previa"></canvas></div>
          <div class="cs-transporte" id="csTransporte"></div>
        </main>
        <div class="cs-sep" data-sep="der" role="separator" aria-orientation="vertical" title="Arrastra para cambiar el ancho"></div>
        <aside class="cs-der ${L.derOculto ? 'oculto' : ''}" id="csInspector" aria-label="Inspector"></aside>
      </div>
      <div class="cs-sep-h" data-sep="abajo" role="separator" aria-orientation="horizontal" title="Arrastra para cambiar el alto"></div>
      <section class="cs-linea" id="csLinea" aria-label="Línea de tiempo">
        <div class="cs-herr" id="csHerr"></div>
        <div class="cs-scroll" id="csScroll"><div class="cs-contenido" id="csContenido"></div></div>
      </section>
      ${CS.movil ? `<nav class="cs-tabs" id="csTabs">${[['linea', 'Línea'], ['medios', 'Medios'], ['editar', 'Editar'], ['exportar', 'Exportar']].map(([k, n]) => `<button data-a="vistaMovil" data-v="${k}" class="${CS.vistaMovil === k ? 'on' : ''}">${n}</button>`).join('')}</nav>` : ''}
      <div class="cs-modal" id="csModal" hidden></div>
      <div class="cs-menu" id="csMenu" hidden role="menu"></div>`;
    if (!CS.ro) CS.ro = new ResizeObserver(() => { ajustarLienzo(); dibujar(); });
    CS.ro.disconnect(); CS.ro.observe($('#csMonitor'));
    pintarTodo();
  }
  function pintarTodo() { pintarBarra(); pintarMedios(); pintarInspector(); pintarHerr(); pintarLinea(); pintarTransporte(); ajustarLienzo(); dibujar(); if (CS.exp && !$('#csModal').hidden) pintarExportar(); }

  // ── Barra superior ────────────────────────────────────────
  function pintarBarra() {
    const b = $('#csBarra'); if (!b) return;
    const P = CS.P;
    b.innerHTML = `
      <div class="cs-marca"><b>STMPYS</b><span>Creative Studio</span></div>
      ${typeof csAbrir === 'function' ? '<div class="cd-modos" role="tablist" aria-label="Modo"><button role="tab" aria-selected="true" class="on">Video</button><button role="tab" aria-selected="false" data-a="aDiseno" title="Posts y stories por capas con tus prendas">Diseño</button></div>' : ''}
      <input class="cs-nombre" id="csNombre" value="${esc(P.nombre)}" placeholder="Nombre del proyecto" maxlength="80" aria-label="Nombre del proyecto">
      <div class="cs-barra-acc">
        <button data-a="deshacer" ${CS.hist.puedeDeshacer ? '' : 'disabled'} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">↶</button>
        <button data-a="rehacer" ${CS.hist.puedeRehacer ? '' : 'disabled'} title="Rehacer (Ctrl+Shift+Z)" aria-label="Rehacer">↷</button>
        <button data-a="guardar" title="Guardar (Ctrl+S)">Guardar</button>
        <button data-a="proyectos" title="Abrir, duplicar, versiones, importar">Proyectos</button>
        ${CS.movil ? '' : `<button data-a="panelIzq" title="Mostrar u ocultar medios" aria-label="Medios">◧</button><button data-a="panelDer" title="Mostrar u ocultar inspector" aria-label="Inspector">◨</button>`}
        ${CS.movil ? '' : `<button class="cs-pri" data-a="exportar" title="Exportar video">Exportar</button>`}
        <button data-a="cerrar" title="Volver al panel" aria-label="Cerrar">✕</button>
      </div>
      ${CS.recup ? `<div class="cs-recup">Hay un proyecto sin guardar de ${esc(new Date(CS.recup.cuando).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }))}${CS.recup.motivo === 'exportar-fallo' ? ' (la exportación no terminó)' : ''}. <button data-a="recuperar">Recuperar</button><button data-a="descartarRecup">Descartar</button></div>` : ''}`;
  }

  // ── Medios ────────────────────────────────────────────────
  function pintarMedios() {
    const el = $('#csMedios'); if (!el) return;
    const tabs = [['inventario', 'Inventario'], ['archivos', 'Archivos'], ['musica', 'Música'], ['texto', 'Texto']];
    el.innerHTML = `<div class="cs-tabs-sup" role="tablist">${tabs.map(([k, n]) => `<button role="tab" aria-selected="${CS.tabMedios === k}" data-a="tabMedios" data-v="${k}" class="${CS.tabMedios === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="cs-medios-cuerpo">${CS.tabMedios === 'inventario' ? mediosInventario() : CS.tabMedios === 'archivos' ? mediosArchivos() : CS.tabMedios === 'musica' ? mediosMusica() : mediosTexto()}</div>`;
    cargarMinis(el);
  }
  function mediosInventario() {
    const lista = CsMedios.prendas(CS.buscar);
    return `<input class="cs-in" id="csBuscar" type="search" placeholder="Buscar prenda, marca o talla" value="${esc(CS.buscar)}" aria-label="Buscar en el inventario">
      <p class="cs-nota">Toca una foto para agregarla en el cabezal, o arrástrala a una pista. Los datos (nombre, talla, precio) salen del inventario.</p>
      <div class="cs-prendas">${lista.map(p => `<div class="cs-prenda">
        <div class="cs-prenda-fotos">${(p.imagenes || []).slice(0, 6).map((u, i) => u ? `<button class="cs-mini" draggable="true" data-a="agregarFoto" data-p="${esc(p.id)}" data-i="${i}" title="Agregar foto ${i + 1}"><img loading="lazy" alt="" src="${esc(/^https:\/\/res\.cloudinary\.com\//.test(u) ? u.replace('/image/upload/', '/image/upload/c_fill,w_120,h_150,q_auto,f_jpg/') : '')}"></button>` : '').join('')}</div>
        <div class="cs-prenda-txt"><b>${esc(p.nombre)}</b><small>${esc([p.marca, p.talla ? 'Talla ' + p.talla : '', Number(p.precio_venta) > 0 ? '$' + Number(p.precio_venta).toLocaleString('es-MX') : ''].filter(Boolean).join(' · '))}</small></div>
        <div class="cs-prenda-acc"><button data-a="agregarPrenda" data-p="${esc(p.id)}" title="Todas sus fotos, una tras otra">+ Fotos</button><button data-a="agregarDatos" data-p="${esc(p.id)}" title="Texto con nombre, talla y precio">+ Datos</button></div>
      </div>`).join('') || '<p class="cs-nota">No hay prendas con foto que coincidan.</p>'}</div>`;
  }
  function mediosArchivos() {
    const P = CS.P, enProyecto = P.medios.filter(m => m.origen !== 'inventario' && m.origen !== 'biblioteca');
    const usados = new Set(enProyecto.map(m => m.localId).filter(Boolean));
    const otros = CS.archivos.filter(a => !usados.has(a.id));
    const fila = (m, enP) => `<div class="cs-arch" draggable="${enP}" data-medio="${enP ? esc(m.id) : ''}">
        <span class="cs-arch-mini" data-mini="${esc(enP ? m.id : '')}">${m.tipo === 'audio' ? '♪' : m.tipo === 'video' ? '▶' : ''}</span>
        <span class="cs-arch-txt"><b>${esc(m.nombre)}</b><small>${m.tipo === 'imagen' ? 'Foto' : m.tipo === 'video' ? 'Video' : 'Audio'}${m.dur ? ' · ' + M.reloj(m.dur).slice(0, 5) : ''}${m.bytes ? ' · ' + CsMedios.mb(m.bytes) : ''}${m.origen === 'nube' || m.subido ? ' · en la nube' : ' · en este equipo'}</small></span>
        <span class="cs-arch-acc">${enP ? `<button data-a="agregarMedio" data-m="${esc(m.id)}" title="Agregar en el cabezal">+</button>
          ${m.tipo === 'audio' ? `<button data-a="escuchar" data-m="${esc(m.id)}" title="Escuchar" aria-label="Escuchar">▶</button>` : ''}
          ${m.origen === 'local' ? `<button data-a="subirNube" data-m="${esc(m.id)}" title="Subir a Cloudinary (manual)">☁</button>` : ''}
          <button data-a="reemplazarMedio" data-m="${esc(m.id)}" title="Reemplazar el archivo sin perder la edición">⇄</button>
          <button data-a="quitarMedio" data-m="${esc(m.id)}" title="Quitar del proyecto" aria-label="Quitar">✕</button>`
          : `<button data-a="usarArchivo" data-l="${esc(m.id)}" title="Usar en este proyecto">Usar</button><button data-a="borrarArchivo" data-l="${esc(m.id)}" title="Borrar de este equipo" aria-label="Borrar">✕</button>`}</span>
      </div>`;
    return `<label class="cs-btn cs-importar">Importar fotos, videos o audio<input type="file" id="csImportar" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,audio/*,.mp3,.m4a,.wav,.ogg,.flac" hidden></label>
      <p class="cs-nota">Se guardan solo en este equipo (fotos hasta ${CsMedios.LIMITES.imagen} MB, videos hasta ${CsMedios.LIMITES.video} MB, audio hasta ${CsMedios.LIMITES.audio} MB). Subir a la nube es opcional (☁) y usa espacio de tu plan de Cloudinary.</p>
      <div class="cs-sub">En este proyecto</div>
      ${enProyecto.map(m => fila(m, true)).join('') || '<p class="cs-nota">Aún no hay archivos.</p>'}
      ${otros.length ? `<div class="cs-sub">Guardados en este equipo</div>${otros.map(a => fila(a, false)).join('')}` : ''}
      <input type="file" id="csReemplazar" hidden>`;
  }
  function mediosMusica() {
    if (!CS.musica) return '<p class="cs-nota">Cargando la biblioteca…</p>';
    return `<p class="cs-nota">Música libre de derechos de la carpeta audio/. Escúchala antes de usarla.</p>
      ${CS.musica.map((x, i) => `<div class="cs-arch" draggable="true" data-musica="${i}">
        <span class="cs-arch-mini">♪</span><span class="cs-arch-txt"><b>${esc(x.nombre)}</b><small>${esc([x.autor, x.bpm ? x.bpm + ' BPM' : '', x.licencia].filter(Boolean).join(' · '))}</small></span>
        <span class="cs-arch-acc"><button data-a="escucharMusica" data-i="${i}" aria-label="Escuchar" title="Escuchar">▶</button><button data-a="usarMusica" data-i="${i}" title="Agregar a una pista de audio">+</button></span></div>`).join('')}
      <button class="cs-btn" data-a="pararAudio">Parar</button>`;
  }
  const PLANTILLAS_TEXTO = {
    titulo: { nombre: 'Título', texto: { contenido: 'NUEVOS INGRESOS', fuente: 'Bebas Neue', tam: 170, peso: 400 } },
    subtitulo: { nombre: 'Subtítulo', texto: { contenido: 'Piezas únicas', fuente: 'DM Sans', tam: 64, peso: 500 } },
    elegante: { nombre: 'Editorial', texto: { contenido: 'Archivo de temporada', fuente: 'Playfair Display', tam: 110, peso: 600 } },
    etiqueta: { nombre: 'Etiqueta', texto: { contenido: 'DISPONIBLE', fuente: 'DM Sans', tam: 48, peso: 800, color: '#111111', fondo: '#ffffff', sombra: false } },
    pie: { nombre: 'Subtítulo de video', texto: { contenido: 'Escribe aquí lo que se dice', fuente: 'DM Sans', tam: 54, peso: 600, fondo: '#000000', sombra: false }, t: { y: 600 } },
  };
  function mediosTexto() {
    return `<p class="cs-nota">Agrega un texto en el cabezal; luego cámbialo en el inspector o arrástralo en el monitor.</p>
      <div class="cs-plantillas">${Object.entries(PLANTILLAS_TEXTO).map(([k, x]) => `<button class="cs-ptexto" data-a="agregarTexto" data-v="${k}" draggable="true" data-texto="${k}"><span style="font-family:'${esc(x.texto.fuente)}';font-weight:${x.texto.peso}">${esc(x.nombre)}</span></button>`).join('')}</div>
      <div class="cs-sub">Fondo de color</div>
      <button class="cs-btn" data-a="agregarColor">+ Fondo de color</button>`;
  }
  async function cargarMinis(el) {
    for (const s of el.querySelectorAll('[data-mini]')) {
      const id = s.dataset.mini; if (!id) continue;
      const m = M.medio(CS.P, id); if (!m || m.tipo === 'audio') continue;
      const u = await CsMedios.urlDe(m, { mini: true }).catch(() => null);
      if (u) s.style.backgroundImage = `url("${u}")`;
    }
  }

  // ── Agregar a la línea de tiempo ──────────────────────────
  // Pista visual de destino: la del clip elegido, o la primera visual sin candado
  function pistaDestino(tipo) {
    const c = seleccionado(), k = c && M.pista(CS.P, c.pista);
    const mismaClase = c && ((c.tipo === 'texto') === (tipo === 'texto'));
    if (k && mismaClase && M.compatible({ tipo }, k) && !k.bloqueada) return k.id;
    const visuales = CS.P.pistas.filter(x => M.compatible({ tipo }, x) && !x.bloqueada);
    // Textos van a la pista de más arriba; fotos y videos, a la primera que no sea de textos
    if (tipo === 'texto') return visuales[0]?.id;
    return (visuales.find(x => !/texto/i.test(x.nombre)) || visuales[0])?.id;
  }
  function agregar(datos, { pista, inicio } = {}) {
    let nuevo = null;
    const ok = cambio('Agregar clip', P => {
      if (datos.medio && !M.medio(P, datos.medio)) throw new Error('Falta el archivo.');
      let destino = pista;
      if (!destino) {
        // Sin pista elegida: si en el cabezal ya hay algo, va a otra pista libre o a una nueva encima (como capa)
        const t0 = inicio ?? CS.t, base = pistaDestino(datos.tipo), m = datos.medio && M.medio(P, datos.medio);
        const dur = datos.dur || m?.dur || 3;
        const libre = id => id && M.huecoMasCercano(P, id, t0, dur) === M.r3(Math.max(0, t0));
        if (libre(base)) destino = base;
        else {
          destino = P.pistas.find(k => k.id !== base && !k.bloqueada && M.compatible({ tipo: datos.tipo }, k) && (datos.tipo === 'texto') === /texto/i.test(k.nombre) && libre(k.id))?.id;
          if (!destino) {
            const i = Math.max(0, P.pistas.findIndex(k => k.id === base));
            destino = M.agregarPista(P, datos.tipo === 'audio' ? 'audio' : 'visual', { posicion: datos.tipo === 'audio' ? undefined : i, nombre: datos.tipo === 'texto' ? 'Textos ' + (P.pistas.length + 1) : undefined }).id;
          }
        }
      }
      nuevo = M.agregarClip(P, datos, { pista: destino, inicio: inicio ?? CS.t });
    });
    if (ok && nuevo) { CS.sel = [nuevo.id]; pintarLinea(); pintarInspector(); dibujar(); }
    return nuevo;
  }
  function agregarFoto(prendaId, i, donde) {
    const p = CsMedios.prendas().find(x => String(x.id) === String(prendaId)) || (typeof getDB === 'function' ? getDB().find(x => String(x.id) === String(prendaId)) : null);
    if (!p?.imagenes?.[i]) return;
    let id = null;
    cambio('Agregar foto', P => { id = M.agregarMedio(P, CsMedios.medioDePrenda(p, Number(i))).id; }, { pintar: 'nada' });
    return agregar({ tipo: 'imagen', medio: id, dur: 3, nombre: p.nombre, t: { ajuste: 'contener' } }, donde);
  }
  function agregarPrenda(prendaId) {
    const p = CsMedios.prendas().find(x => String(x.id) === String(prendaId)); if (!p) return;
    let ultimo = null;
    cambio('Agregar prenda', P => {
      const pid = pistaDestino('imagen'); let t = CS.t;
      p.imagenes.forEach((u, i) => {
        if (!u) return;
        const m = M.agregarMedio(P, CsMedios.medioDePrenda(p, i));
        ultimo = M.agregarClip(P, { tipo: 'imagen', medio: m.id, dur: 2, nombre: p.nombre, t: { ajuste: 'contener' } }, { pista: pid, inicio: t });
        t = M.fin(ultimo);
      });
    });
    if (ultimo) { CS.sel = [ultimo.id]; pintarTodo(); }
  }
  function datosDePrenda(p) {
    const dinero = n => '$' + Number(n).toLocaleString('es-MX', { maximumFractionDigits: 0 });
    const linea1 = [p.marca, p.talla ? 'Talla ' + p.talla : '', p.estado].filter(Boolean).join(' · ');
    const precio = Number(p.precio_venta) > 0 ? dinero(p.precio_venta) + (Number(p.precioAnterior) > Number(p.precio_venta) ? `  (antes ${dinero(p.precioAnterior)})` : '') : '';
    return [p.nombre, linea1, precio].filter(Boolean).join('\n');
  }
  function agregarDatos(prendaId) {
    const p = CsMedios.prendas().find(x => String(x.id) === String(prendaId)); if (!p) return;
    agregar({ tipo: 'texto', nombre: p.nombre, dur: 3, texto: { contenido: datosDePrenda(p), fuente: 'DM Sans', tam: 54, peso: 600, interlineado: 1.3 }, t: { y: Math.round(CS.P.h * 0.24) } });
  }
  async function agregarMusica(i, donde) {
    const x = CS.musica?.[i]; if (!x) return;
    let m = null;
    cambio('Agregar música', P => { m = M.agregarMedio(P, x); }, { pintar: 'nada' });
    if (m && m.dur == null) { const b = await CsAudio.bufferDe(m).catch(() => null); if (b) { m.dur = M.r3(b.duration); } }
    const total = M.duracion(CS.P);
    agregar({ tipo: 'audio', medio: m.id, nombre: m.nombre, dur: Math.min(m.dur || 30, total > 1 ? total : (m.dur || 30)), audio: { volumen: 0.8, fadeIn: 0.5, fadeOut: 1.5 } }, { inicio: donde?.inicio ?? 0, pista: donde?.pista });
  }
  function agregarMedioExistente(id, donde) {
    const m = M.medio(CS.P, id); if (!m) return;
    const tipo = m.tipo === 'imagen' ? 'imagen' : m.tipo === 'video' ? 'video' : 'audio';
    agregar({ tipo, medio: m.id, nombre: m.nombre, dur: tipo === 'imagen' ? 3 : m.dur || 5, t: { ajuste: tipo === 'video' ? 'cubrir' : 'contener' } }, donde);
  }
  async function importar(files) {
    const lista = [...files]; let n = 0, ultimo = null;
    for (const f of lista) {
      aviso(`Importando ${f.name}…`);
      try {
        const datos = await CsMedios.importar(f);
        cambio('Importar archivo', P => { ultimo = M.agregarMedio(P, datos); }, { pintar: 'nada' });
        n++;
      } catch (e) { aviso(e.message, 'error'); }
    }
    await refrescarArchivos();
    CS.tabMedios = 'archivos'; pintarMedios();
    if (n) aviso(n === 1 ? `Listo: "${ultimo.nombre}". Tócalo (+) para ponerlo en la línea de tiempo.` : `${n} archivos importados.`);
  }

  // ── Inspector ─────────────────────────────────────────────
  const fila = (etiqueta, control) => `<label class="cs-campo"><span>${etiqueta}</span>${control}</label>`;
  const numero = (k, v, { min, max, paso = 1, sufijo = '' } = {}) => `<span class="cs-num"><input type="number" data-c="${k}" value="${Math.round(v * 1000) / 1000}" ${min != null ? `min="${min}"` : ''} ${max != null ? `max="${max}"` : ''} step="${paso}">${sufijo ? `<i>${sufijo}</i>` : ''}</span>`;
  const rango = (k, v, min, max, paso, mostrar) => `<span class="cs-rango"><input type="range" data-c="${k}" min="${min}" max="${max}" step="${paso}" value="${v}"><output>${mostrar}</output></span>`;
  const opciones = (k, v, ops) => `<select data-c="${k}">${Object.entries(ops).map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  // ── Keyframes en el inspector (v61 · Fase 2) ──────────────
  const KF_CAMPO = { 't.x': 'x', 't.y': 'y', 't.escala': 'escala', 't.rot': 'rot', 't.opacidad': 'opacidad', 'audio.volumen': 'volumen' };
  const KF_NOMBRE = { x: 'posición X', y: 'posición Y', escala: 'escala', rot: 'rotación', opacidad: 'opacidad', volumen: 'volumen' };
  const tLocal = c => M.lim(CS.t - c.inicio, 0, c.dur);
  const kfAqui = (c, prop) => !!c.kf?.[prop]?.some(k => Math.abs(k.t - tLocal(c)) < 0.0005);
  function filaKf(etiqueta, control, c, prop) {
    const anim = M.animada(c, prop), aqui = anim && kfAqui(c, prop);
    const titulo = aqui ? `Quitar el keyframe de ${KF_NOMBRE[prop]} en el cabezal` : anim ? `Agregar keyframe de ${KF_NOMBRE[prop]} en el cabezal` : `Animar ${KF_NOMBRE[prop]}: pone el primer keyframe en el cabezal`;
    return `<div class="cs-campo cs-campo-kf"><span>${etiqueta}</span>${control}<button type="button" class="cs-kf-btn ${anim ? 'anim' : ''} ${aqui ? 'on' : ''}" data-a="kf" data-v="${prop}" title="${titulo}" aria-label="${titulo}" aria-pressed="${aqui}">${aqui ? '◆' : '◇'}</button></div>`;
  }
  // Curva (de la clave que está en el cabezal) dibujada en un cuadro: x = tiempo, y = avance
  const CURVA_Y = [-0.6, 1.6];
  function editorCurva(k) {
    const W = 200, H = 150, px = x => 10 + x * (W - 20), py = y => H - 10 - (y - CURVA_Y[0]) / (CURVA_Y[1] - CURVA_Y[0]) * (H - 20);
    const b = k.curva === 'bezier' ? k.b : M.CURVAS[k.curva]?.b;
    let linea;
    if (k.curva === 'mantener') linea = `M${px(0)},${py(0)} H${px(1)} V${py(1)}`;
    else if (!b) linea = `M${px(0)},${py(0)} L${px(1)},${py(1)}`;
    else linea = `M${px(0)},${py(0)} C${px(b[0])},${py(b[1])} ${px(b[2])},${py(b[3])} ${px(1)},${py(1)}`;
    const asas = b ? `<line x1="${px(0)}" y1="${py(0)}" x2="${px(b[0])}" y2="${py(b[1])}" class="asa-l"/><line x1="${px(1)}" y1="${py(1)}" x2="${px(b[2])}" y2="${py(b[3])}" class="asa-l"/>
      <circle cx="${px(b[0])}" cy="${py(b[1])}" r="7" class="asa" data-asa="1"><title>Arrastra para cambiar la curva</title></circle><circle cx="${px(b[2])}" cy="${py(b[3])}" r="7" class="asa" data-asa="2"><title>Arrastra para cambiar la curva</title></circle>` : '';
    return `<svg class="cs-curva" id="csCurva" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Curva del keyframe">
      <rect x="${px(0)}" y="${py(1)}" width="${px(1) - px(0)}" height="${py(0) - py(1)}" class="marco"/>
      <path d="${linea}" class="curva"/>${asas}</svg>`;
  }
  function grupoKf(c) {
    if (!c.kf) return `<div class="cs-grupo"><div class="cs-sub">Keyframes</div><p class="cs-nota">Toca ◇ junto a posición, escala, rotación, opacidad o volumen para animarlo: pone un keyframe en el cabezal. Mueve el cabezal y cambia el valor para agregar el siguiente.</p></div>`;
    const tl = tLocal(c), ts = M.kfTiempos(c);
    const k = Object.values(c.kf).map(l => l.find(x => Math.abs(x.t - tl) < 0.0005)).find(Boolean);
    const ultimo = k && ts.length && Math.abs(ts[ts.length - 1] - tl) < 0.0005;
    return `<div class="cs-grupo cs-kf-grupo"><div class="cs-sub">Keyframes · ${ts.length} ${ts.length === 1 ? 'momento' : 'momentos'}</div>
      <div class="cs-kf-nav"><button class="cs-btn" data-a="kfIr" data-v="-1" title="Keyframe anterior (Alt+←)">◀ Anterior</button><button class="cs-btn" data-a="kfIr" data-v="1" title="Keyframe siguiente (Alt+→)">Siguiente ▶</button></div>
      ${k ? `${fila('Curva hacia el siguiente', `<select data-kfcurva="1">${Object.entries(M.CURVAS).map(([id, x]) => `<option value="${id}" ${k.curva === id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>`)}
        ${ultimo ? '<p class="cs-nota">Es el último keyframe: su curva se usa si agregas otro después.</p>' : ''}
        ${editorCurva(k)}
        <p class="cs-nota">Arrastra los puntos para hacer tu propia curva (queda como Bézier personalizada). Aplica a todos los keyframes de este momento.</p>`
      : '<p class="cs-nota">Lleva el cabezal a un keyframe (◆ en el clip o ◀ ▶) para ver y cambiar su curva.</p>'}
      <button class="cs-btn" data-a="kfQuitarTodo">Quitar toda la animación del clip</button></div>`;
  }
  function pintarInspector() {
    const el = $('#csInspector'); if (!el) return;
    const P = CS.P, c = seleccionado();
    if (CS.sel.length > 1) { el.innerHTML = `<div class="cs-insp"><h3>${CS.sel.length} clips elegidos</h3><button class="cs-btn" data-a="duplicar">Duplicar</button><button class="cs-btn peligro" data-a="borrar">Eliminar</button></div>`; return; }
    if (!c) {
      el.innerHTML = `<div class="cs-insp"><h3>Proyecto</h3>
        ${fila('Formato', opciones('p.formato', P.formato, Object.fromEntries(Object.entries(M.FORMATOS).map(([k, f]) => [k, `${f.nombre} · ${f.w}×${f.h}`]))))}
        ${fila('Cuadros por segundo', opciones('p.fps', P.fps, Object.fromEntries(M.FPS.map(f => [f, f + ' fps']))))}
        ${fila('Color de fondo', `<input type="color" data-c="p.fondo" value="${P.fondo}">`)}
        ${fila('Volumen final', rango('p.maestro', P.maestro, 0, 2, 0.01, Math.round(P.maestro * 100) + '%'))}
        <p class="cs-nota">Dura ${M.reloj(M.duracion(P), P.fps)} · ${P.clips.length} clips · ${P.pistas.length} pistas · ${P.medios.length} archivos.</p>
        <details class="cs-atajos"><summary>Atajos de teclado</summary><ul>
          <li><kbd>Espacio</kbd> reproducir / pausa</li><li><kbd>←</kbd> <kbd>→</kbd> cuadro anterior / siguiente (con <kbd>Shift</kbd>: 1 s)</li>
          <li><kbd>V</kbd> selección · <kbd>C</kbd> corte (razor) · <kbd>Y</kbd> slip · <kbd>U</kbd> slide</li>
          <li><kbd>K</kbd> keyframe en el cabezal · <kbd>Alt+←</kbd> <kbd>Alt+→</kbd> keyframe anterior / siguiente</li><li><kbd>S</kbd> o <kbd>Ctrl+K</kbd> dividir en el cabezal</li>
          <li><kbd>Ctrl+D</kbd> duplicar · <kbd>Supr</kbd> eliminar (<kbd>Shift+Supr</kbd> y cerrar hueco)</li>
          <li><kbd>Ctrl+Z</kbd> deshacer · <kbd>Ctrl+Shift+Z</kbd> rehacer · <kbd>Ctrl+S</kbd> guardar</li>
          <li><kbd>I</kbd> / <kbd>O</kbd> marcar entrada / salida · <kbd>N</kbd> imán · <kbd>+</kbd> <kbd>−</kbd> zoom</li></ul></details></div>`;
      return;
    }
    const k = M.pista(P, c.pista), m = c.medio ? M.medio(P, c.medio) : null, visual = c.tipo !== 'audio';
    const sonoro = c.tipo === 'audio' || c.tipo === 'video';
    const tr = M.transformEn(c, CS.t), vol = M.valorEn(c, 'volumen', CS.t - c.inicio);
    el.innerHTML = `<div class="cs-insp">
      <h3>${esc({ imagen: 'Foto', video: 'Video', texto: 'Texto', color: 'Color', audio: 'Audio' }[c.tipo])}${k?.bloqueada ? ' · pista bloqueada' : ''}</h3>
      ${m ? `<p class="cs-nota">${esc(m.nombre)}${m.dur ? ' · ' + M.reloj(m.dur, P.fps) : ''}</p>` : ''}
      <div class="cs-grupo"><div class="cs-sub">Tiempo</div>
        ${fila('Inicio (s)', numero('inicio', c.inicio, { min: 0, paso: 0.1 }))}
        ${fila('Duración (s)', numero('dur', c.dur, { min: M.MIN_DUR, paso: 0.1 }))}
        ${c.tipo === 'video' || c.tipo === 'audio' ? fila('Empieza el archivo en (s)', numero('entrada', c.entrada, { min: 0, paso: 0.1 })) : ''}</div>
      ${c.tipo === 'texto' ? `<div class="cs-grupo"><div class="cs-sub">Texto</div>
        <textarea data-c="texto.contenido" rows="3" aria-label="Texto">${esc(c.texto.contenido)}</textarea>
        ${fila('Letra', opciones('texto.fuente', c.texto.fuente, Object.fromEntries(Object.keys(M.FUENTES).map(f => [f, f]))))}
        ${fila('Tamaño', numero('texto.tam', c.texto.tam, { min: 8, max: 600, paso: 2, sufijo: 'px' }))}
        ${fila('Grosor', opciones('texto.peso', c.texto.peso, { 300: 'Ligera', 400: 'Normal', 500: 'Media', 600: 'Seminegrita', 700: 'Negrita', 800: 'Extra' }))}
        ${fila('Color', `<input type="color" data-c="texto.color" value="${c.texto.color}">`)}
        ${fila('Alineación', opciones('texto.alinear', c.texto.alinear, { left: 'Izquierda', center: 'Centro', right: 'Derecha' }))}
        ${fila('Ancho máximo', rango('texto.ancho', c.texto.ancho, 0.1, 1, 0.01, Math.round(c.texto.ancho * 100) + '%'))}
        ${fila('Interlineado', rango('texto.interlineado', c.texto.interlineado, 0.7, 2.5, 0.05, c.texto.interlineado.toFixed(2)))}
        ${fila('Fondo', `<span class="cs-par"><input type="checkbox" data-c="texto.conFondo" ${c.texto.fondo ? 'checked' : ''}><input type="color" data-c="texto.fondo" value="${c.texto.fondo || '#000000'}" ${c.texto.fondo ? '' : 'disabled'}></span>`)}
        ${fila('Sombra', `<input type="checkbox" data-c="texto.sombra" ${c.texto.sombra ? 'checked' : ''}>`)}</div>` : ''}
      ${c.tipo === 'color' ? `<div class="cs-grupo">${fila('Color', `<input type="color" data-c="color" value="${c.color}">`)}</div>` : ''}
      ${visual ? `<div class="cs-grupo"><div class="cs-sub">Transformar${c.kf ? ' <small>(en el cabezal)</small>' : ''}</div>
        ${filaKf('Posición X', numero('t.x', Math.round(tr.x), { paso: 1, sufijo: 'px' }), c, 'x')}
        ${filaKf('Posición Y', numero('t.y', Math.round(tr.y), { paso: 1, sufijo: 'px' }), c, 'y')}
        ${filaKf('Escala', rango('t.escala', tr.escala, 0.1, 4, 0.01, Math.round(tr.escala * 100) + '%'), c, 'escala')}
        ${filaKf('Rotación', rango('t.rot', tr.rot, -180, 180, 1, Math.round(tr.rot) + '°'), c, 'rot')}
        ${filaKf('Opacidad', rango('t.opacidad', tr.opacidad, 0, 1, 0.01, Math.round(tr.opacidad * 100) + '%'), c, 'opacidad')}
        ${c.tipo === 'imagen' || c.tipo === 'video' ? fila('Ajuste', opciones('t.ajuste', c.t.ajuste, { contener: 'Completa (sin recortar)', cubrir: 'Llenar pantalla', original: 'Tamaño original' })) : ''}
        ${fila('Aparecer (s)', numero('fundido.entrada', c.fundido.entrada, { min: 0, max: 10, paso: 0.1 }))}
        ${fila('Desaparecer (s)', numero('fundido.salida', c.fundido.salida, { min: 0, max: 10, paso: 0.1 }))}
        <button class="cs-btn" data-a="centrar">Centrar y tamaño original</button></div>` : ''}
      ${sonoro ? `<div class="cs-grupo"><div class="cs-sub">Audio</div>
        ${filaKf('Volumen', rango('audio.volumen', vol, 0, 2, 0.01, Math.round(vol * 100) + '%'), c, 'volumen')}
        ${fila('Fade de entrada (s)', numero('audio.fadeIn', c.audio.fadeIn, { min: 0, max: 30, paso: 0.1 }))}
        ${fila('Fade de salida (s)', numero('audio.fadeOut', c.audio.fadeOut, { min: 0, max: 30, paso: 0.1 }))}
        ${fila('Silenciar este clip', `<input type="checkbox" data-c="audio.mudo" ${c.audio.mudo ? 'checked' : ''}>`)}</div>` : ''}
      ${grupoKf(c)}
      <div class="cs-grupo cs-acciones"><button class="cs-btn" data-a="dividir">Dividir en el cabezal</button><button class="cs-btn" data-a="duplicar">Duplicar</button><button class="cs-btn peligro" data-a="borrar">Eliminar</button></div>
    </div>`;
  }
  // Valor de un control del inspector → cambio en el clip (o en el proyecto)
  function aplicarCampo(el, final) {
    const k = el.dataset.c; if (!k) return;
    let v = el.type === 'checkbox' ? el.checked : el.type === 'number' || el.type === 'range' ? Number(el.value) : el.value;
    const out = el.parentElement?.querySelector('output');
    if (out && el.type === 'range') out.textContent = /escala|opacidad|volumen|ancho|maestro/.test(k) ? Math.round(v * 100) + '%' : /rot/.test(k) ? Math.round(v) + '°' : Number(v).toFixed(2);
    // Un solo paso de deshacer por gesto (arrastrar un deslizador no llena el historial)
    // (solo si de verdad cambió algo: al salir de un campo el navegador repite el "change")
    const gesto = (seleccionado()?.id || 'p') + ':' + k, antes = JSON.stringify(CS.P);
    try {
      if (k.startsWith('p.')) {
        const c = k.slice(2);
        if (c === 'formato') M.cambiarFormato(CS.P, v); else if (c === 'fps') CS.P.fps = Number(v); else if (c === 'fondo') CS.P.fondo = v; else if (c === 'maestro') CS.P.maestro = v;
        if (c === 'formato') { ajustarLienzo(); }
      } else {
        const c = seleccionado(); if (!c) return;
        const [a, b] = k.split('.');
        let cambios;
        if (k === 'texto.conFondo') cambios = { texto: { fondo: v ? (c.texto.fondo || '#000000') : '' } };
        else if (b) cambios = { [a]: { [b]: v } };
        else cambios = { [a]: v };
        if ((a === 'inicio' || a === 'dur') && !final) return;   // tiempos: al soltar
        if (a === 'entrada') { M.ajustarClip(CS.P, c.id, { entrada: v }); }
        else if (KF_CAMPO[k] && M.animada(c, KF_CAMPO[k])) M.ponerKf(CS.P, c.id, KF_CAMPO[k], tLocal(c), v);
        else M.ajustarClip(CS.P, c.id, cambios);
      }
    } catch (e) { aviso(e.message, 'error'); }
    // Al soltar (o salir del campo) se repinta lo que depende del valor, aunque el último "input" ya lo hubiera aplicado
    const terminar = () => { CS.editando = null; precalentar(); pintarLinea(); pintarBarra(); if (k === 'texto.conFondo' || k.startsWith('p.') || k === 'inicio' || k === 'dur' || k === 'entrada' || (KF_CAMPO[k] && seleccionado()?.kf)) pintarInspector(); };
    if (JSON.stringify(CS.P) === antes) { if (final && CS.editando === gesto) terminar(); else if (final) CS.editando = null; return; }
    if (CS.editando !== gesto) { CS.hist.guardar(JSON.parse(antes), 'Ajustar ' + k); CS.editando = gesto; }
    CS.sucio = true;
    CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube });
    dibujar();
    if (final) terminar();
  }

  // ── Barra de herramientas de la línea ─────────────────────
  function pintarHerr() {
    const el = $('#csHerr'); if (!el) return;
    const P = CS.P;
    el.innerHTML = `
      <div class="cs-grupo-h" role="toolbar" aria-label="Herramientas">
        <button data-a="herramienta" data-v="seleccion" class="${CS.herramienta === 'seleccion' ? 'on' : ''}" title="Selección (V)" aria-label="Selección">➤</button>
        <button data-a="herramienta" data-v="corte" class="${CS.herramienta === 'corte' ? 'on' : ''}" title="Corte / razor (C): toca un clip para cortarlo ahí" aria-label="Corte">✂</button>
        <button data-a="herramienta" data-v="slip" class="${CS.herramienta === 'slip' ? 'on' : ''}" title="Slip (Y): arrastra un video o audio para cambiar qué parte del archivo se ve, sin moverlo ni cambiar su duración" aria-label="Slip">⇆</button>
        <button data-a="herramienta" data-v="slide" class="${CS.herramienta === 'slide' ? 'on' : ''}" title="Slide (U): arrastra un clip entre sus vecinos pegados; el de antes y el de después se ajustan" aria-label="Slide">⇔</button>
      </div>
      <div class="cs-grupo-h">
        <button data-a="dividir" title="Dividir en el cabezal (S)">Dividir</button>
        <button data-a="duplicar" ${CS.sel.length ? '' : 'disabled'} title="Duplicar (Ctrl+D)">Duplicar</button>
        <button data-a="borrar" ${CS.sel.length ? '' : 'disabled'} title="Eliminar (Supr)">Eliminar</button>
        ${CS.movil ? `<button data-a="deshacer" ${CS.hist.puedeDeshacer ? '' : 'disabled'} aria-label="Deshacer">↶</button><button data-a="rehacer" ${CS.hist.puedeRehacer ? '' : 'disabled'} aria-label="Rehacer">↷</button>` : ''}
      </div>
      <div class="cs-grupo-h">
        <button data-a="iman" class="${CS.iman ? 'on' : ''}" title="Imán: los clips se pegan a bordes y al cabezal (N)" aria-pressed="${CS.iman}">Imán</button>
        ${CS.movil ? '' : `<button data-a="marca" data-v="entrada" title="Marcar entrada (I)">[ ${P.marcas.entrada != null ? M.reloj(P.marcas.entrada, P.fps).slice(0, 5) : ''}</button>
        <button data-a="marca" data-v="salida" title="Marcar salida (O)">${P.marcas.salida != null ? M.reloj(P.marcas.salida, P.fps).slice(0, 5) : ''} ]</button>`}
      </div>
      <div class="cs-grupo-h cs-zoom">
        <button data-a="zoom" data-v="-1" title="Alejar (−)" aria-label="Alejar">−</button>
        <input type="range" id="csZoom" min="8" max="400" step="1" value="${CS.zoom}" aria-label="Zoom de la línea de tiempo">
        <button data-a="zoom" data-v="1" title="Acercar (+)" aria-label="Acercar">+</button>
        <button data-a="zoomAjustar" title="Ver todo">Todo</button>
      </div>
      <div class="cs-grupo-h">
        <button data-a="pista" data-v="visual" title="Agregar pista de video">+ Video</button>
        <button data-a="pista" data-v="audio" title="Agregar pista de audio">+ Audio</button>
      </div>`;
  }

  // ── Línea de tiempo ───────────────────────────────────────
  function pasoRegla() { for (const s of [0.5, 1, 2, 5, 10, 15, 30, 60, 120]) if (s * CS.zoom >= 64) return s; return 300; }
  function pintarLinea() {
    const el = $('#csContenido'); if (!el) return;
    const P = CS.P, Z = CS.zoom, total = M.duracion(P), largo = Math.max(total + 20, 30), ancho = Math.ceil(largo * Z);
    const paso = pasoRegla();
    let regla = '';
    for (let s = 0; s <= largo; s += paso) regla += `<span class="cs-tick" style="left:${s * Z}px">${M.reloj(s, P.fps).slice(0, 5)}</span>`;
    const marcas = ['entrada', 'salida'].filter(k => P.marcas[k] != null).map(k => `<i class="cs-marca-t ${k}" style="left:${P.marcas[k] * Z}px"></i>`).join('');
    const rangoMarcas = P.marcas.entrada != null || P.marcas.salida != null ? `<i class="cs-rango-m" style="left:${(P.marcas.entrada ?? 0) * Z}px;width:${((P.marcas.salida ?? total) - (P.marcas.entrada ?? 0)) * Z}px"></i>` : '';
    const filas = P.pistas.map((k, i) => {
      const clips = M.clipsDe(P, k.id).map(c => {
        const m = c.medio ? M.medio(P, c.medio) : null;
        const on = CS.sel.includes(c.id);
        const etiqueta = c.tipo === 'texto' ? c.texto.contenido.split('\n')[0] : c.nombre || m?.nombre || c.tipo;
        const mini = CS.minis.get(c.medio);
        return `<div class="cs-clip t-${c.tipo} ${on ? 'on' : ''}" data-clip="${c.id}" style="left:${c.inicio * Z}px;width:${Math.max(4, c.dur * Z)}px${mini ? `;--mini:url('${mini}')` : ''}" title="${esc(etiqueta)} · ${c.dur.toFixed(2)} s" tabindex="0" role="button" aria-pressed="${on}">
          <i class="cs-borde ini" data-borde="ini" aria-hidden="true"></i><span class="cs-clip-txt">${esc(etiqueta)}</span>${M.kfTiempos(c).map(t => `<i class="cs-kf" data-kf="${t}" style="left:${t * Z}px" title="Keyframe · ${M.reloj(c.inicio + t, P.fps)} (toca para ir, arrastra para moverlo)"></i>`).join('')}${c.audio.mudo && (c.tipo === 'audio' || c.tipo === 'video') ? '<em>silencio</em>' : ''}<i class="cs-borde fin" data-borde="fin" aria-hidden="true"></i></div>`;
      }).join('');
      return `<div class="cs-fila ${k.tipo} ${k.oculta ? 'oculta' : ''} ${k.bloqueada ? 'bloqueada' : ''} ${k.muda ? 'muda' : ''}" data-pista="${k.id}" style="height:${ALTO(k)}px">
        <div class="cs-cabeza" style="width:${CAB()}px">
          <input class="cs-pista-nom" data-nom="${k.id}" value="${esc(k.nombre)}" aria-label="Nombre de la pista" maxlength="40">
          <span class="cs-pista-acc">
            ${k.tipo === 'visual' ? `<button data-a="pistaOculta" data-k="${k.id}" class="${k.oculta ? 'on' : ''}" title="${k.oculta ? 'Mostrar' : 'Ocultar'} pista" aria-label="Ocultar">${k.oculta ? '◌' : '◉'}</button>` : ''}
            <button data-a="pistaMuda" data-k="${k.id}" class="${k.muda ? 'on' : ''}" title="${k.muda ? 'Activar' : 'Silenciar'} audio" aria-label="Silenciar">${k.muda ? '🔇' : '🔈'}</button>
            <button data-a="pistaCandado" data-k="${k.id}" class="${k.bloqueada ? 'on' : ''}" title="${k.bloqueada ? 'Desbloquear' : 'Bloquear'} pista" aria-label="Bloquear">${k.bloqueada ? '🔒' : '🔓'}</button>
            ${CS.movil ? '' : `<button data-a="pistaMover" data-k="${k.id}" data-v="-1" ${i === 0 ? 'disabled' : ''} title="Subir pista" aria-label="Subir">↑</button><button data-a="pistaMover" data-k="${k.id}" data-v="1" ${i === P.pistas.length - 1 ? 'disabled' : ''} title="Bajar pista" aria-label="Bajar">↓</button>`}
            <button data-a="pistaQuitar" data-k="${k.id}" title="Quitar pista" aria-label="Quitar pista">✕</button>
          </span>
        </div>
        <div class="cs-carril" data-carril="${k.id}" style="width:${ancho}px">${clips}</div>
      </div>`;
    }).join('');
    el.style.setProperty('--cab', CAB() + 'px');
    el.innerHTML = `<div class="cs-fila cs-regla-fila"><div class="cs-cabeza cs-esquina" style="width:${CAB()}px">${M.reloj(CS.t, P.fps)}</div><div class="cs-regla" id="csRegla" style="width:${ancho}px">${regla}${rangoMarcas}${marcas}</div></div>
      ${filas}
      <div class="cs-cabezal" id="csCabezal" style="left:${CAB() + CS.t * Z}px"><i></i></div>
      <div class="cs-imanlinea" id="csImanLinea" hidden></div>`;
    pedirMinis();
  }
  async function pedirMinis() {
    let nuevos = false;
    for (const m of CS.P.medios) {
      if (m.tipo === 'audio' || CS.minis.has(m.id)) continue;
      CS.minis.set(m.id, '');
      const u = await CsMedios.urlDe(m, { mini: true }).catch(() => null);
      if (u) { CS.minis.set(m.id, u); nuevos = true; }
    }
    if (nuevos) for (const d of document.querySelectorAll('.cs-clip[data-clip]')) { const c = M.clip(CS.P, d.dataset.clip); const u = c && CS.minis.get(c.medio); if (u) d.style.setProperty('--mini', `url('${u}')`); }
  }
  function moverCabezal() {
    const c = $('#csCabezal'); if (c) c.style.left = (CAB() + CS.t * CS.zoom) + 'px';
    const e = document.querySelector('.cs-esquina'); if (e) e.textContent = M.reloj(CS.t, CS.P.fps);
    const tc = $('#csTiempo'); if (tc) tc.textContent = M.reloj(CS.t, CS.P.fps);
  }
  // Tiempo bajo el puntero (en la línea)
  function tiempoEn(clientX) {
    const r = $('#csRegla')?.getBoundingClientRect(); if (!r) return 0;
    return Math.max(0, (clientX - r.left) / CS.zoom);
  }
  function pistaEn(clientY) {
    for (const f of document.querySelectorAll('.cs-fila[data-pista]')) { const r = f.getBoundingClientRect(); if (clientY >= r.top && clientY < r.bottom) return f.dataset.pista; }
    return null;
  }
  function imanar(t, excluir, extremos = [0]) {
    if (!CS.iman) return { t, punto: null };
    const pts = M.puntosIman(CS.P, excluir, [CS.t]), umbral = 10 / CS.zoom;
    let mejor = null;
    for (const d of extremos) { const p = M.iman(t + d, pts, umbral); if (p != null && (mejor == null || Math.abs(p - (t + d)) < Math.abs(mejor.p - (t + d)))) mejor = { p, d }; }
    return mejor ? { t: mejor.p - mejor.d, punto: mejor.p } : { t, punto: null };
  }
  function lineaIman(p) {
    const l = $('#csImanLinea'); if (!l) return;
    if (p == null) { l.hidden = true; return; }
    l.hidden = false; l.style.left = (CAB() + p * CS.zoom) + 'px';
  }
  // Arrastres en la línea: mover clip, recortar extremos, mover el cabezal
  function alPresionarLinea(ev) {
    if (ev.button !== undefined && ev.button !== 0) return;
    const clipEl = ev.target.closest('.cs-clip'), borde = ev.target.closest('.cs-borde');
    const enRegla = ev.target.closest('.cs-regla'), enCarril = ev.target.closest('.cs-carril');
    if (ev.target.closest('.cs-cabeza')) return;
    if (clipEl) {
      const id = clipEl.dataset.clip, c = M.clip(CS.P, id); if (!c) return;
      ev.preventDefault();
      const rombo = ev.target.closest('.cs-kf');
      if (rombo) return arrastrarRombo(ev, c, rombo);
      if (CS.herramienta === 'slip' || CS.herramienta === 'slide') return deslizar(ev, c);
      if (CS.herramienta === 'corte') {
        const t = M.cuadro(imanar(tiempoEn(ev.clientX), [], [0]).t, CS.P.fps);
        cambio('Cortar', P => { if (!M.dividir(P, id, t)) throw Object.assign(new Error('Ahí no se puede cortar (muy cerca del borde).'), { usuario: true }); });
        return;
      }
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { CS.sel = CS.sel.includes(id) ? CS.sel.filter(x => x !== id) : [...CS.sel, id]; pintarLinea(); pintarInspector(); pintarHerr(); return; }
      if (!CS.sel.includes(id) || CS.sel.length > 1) { CS.sel = [id]; for (const d of document.querySelectorAll('.cs-clip.on')) d.classList.remove('on'); clipEl.classList.add('on'); pintarInspector(); pintarHerr(); dibujar(); }
      const k = M.pista(CS.P, c.pista);
      if (k?.bloqueada) return;
      const x0 = ev.clientX, y0 = ev.clientY, t0 = tiempoEn(ev.clientX), ini0 = c.inicio, fin0 = M.fin(c);
      let movido = false, destinoT = null, destinoPista = c.pista;
      const mover = e => {
        if (!movido && Math.abs(e.clientX - x0) < 4 && Math.abs(e.clientY - y0) < 4) return;
        movido = true;
        const dt = tiempoEn(e.clientX) - t0;
        if (borde) {
          const lado = borde.dataset.borde, base = lado === 'ini' ? ini0 : fin0;
          const r = imanar(base + dt, [id]);
          destinoT = Math.max(0, r.t); lineaIman(r.punto);
          const ini = lado === 'ini' ? Math.min(destinoT, fin0 - M.MIN_DUR) : ini0, fin = lado === 'fin' ? Math.max(destinoT, ini0 + M.MIN_DUR) : fin0;
          clipEl.style.left = ini * CS.zoom + 'px'; clipEl.style.width = (fin - ini) * CS.zoom + 'px';
        } else {
          const r = imanar(ini0 + dt, [id], [0, c.dur]);
          destinoT = Math.max(0, r.t); lineaIman(r.punto);
          const pk = pistaEn(e.clientY), kk = pk && M.pista(CS.P, pk);
          if (kk && M.compatible(c, kk) && !kk.bloqueada) destinoPista = pk;
          clipEl.style.left = destinoT * CS.zoom + 'px';
          const filaO = clipEl.closest('.cs-fila'), filaD = document.querySelector(`.cs-fila[data-pista="${destinoPista}"]`);
          clipEl.style.transform = filaD && filaO ? `translateY(${filaD.getBoundingClientRect().top - filaO.getBoundingClientRect().top}px)` : '';
          clipEl.classList.add('arrastrando');
        }
      };
      const soltar = () => {
        window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
        lineaIman(null);
        if (!movido || destinoT == null) { clipEl.style.transform = ''; return; }
        if (borde) cambio('Recortar clip', P => M.recortar(P, id, borde.dataset.borde, destinoT), { pintar: 'linea' });
        else cambio('Mover clip', P => M.moverClip(P, id, { pista: destinoPista, inicio: destinoT }), { pintar: 'linea' });
        pintarLinea();
      };
      window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
      return;
    }
    if (enRegla || enCarril) {
      ev.preventDefault();
      if (enCarril && CS.sel.length) { CS.sel = []; pintarLinea(); pintarInspector(); pintarHerr(); }
      const ir = e => { irA(M.cuadro(imanar(tiempoEn(e.clientX), [], [0]).t, CS.P.fps)); };
      ir(ev);
      const soltar = () => { window.removeEventListener('pointermove', ir); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar); };
      window.addEventListener('pointermove', ir); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
    }
  }

  // Arrastrar un rombo: tocarlo lleva el cabezal ahí; arrastrarlo mueve los keyframes de ese momento
  function arrastrarRombo(ev, c, rombo) {
    const id = c.id, t0 = Number(rombo.dataset.kf), x0 = ev.clientX, bloqueada = M.pista(CS.P, c.pista)?.bloqueada;
    if (!CS.sel.includes(id) || CS.sel.length > 1) { CS.sel = [id]; pintarHerr(); }
    let nuevo = t0, movido = false;
    const mover = e => {
      if (bloqueada || (!movido && Math.abs(e.clientX - x0) < 4)) return;
      movido = true;
      nuevo = M.lim(M.cuadro(c.inicio + t0 + (e.clientX - x0) / CS.zoom, CS.P.fps) - c.inicio, 0, c.dur);
      rombo.style.left = nuevo * CS.zoom + 'px';
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
      if (movido && Math.abs(nuevo - t0) > 0.0005) cambio('Mover keyframe', P => M.moverKfs(P, id, t0, nuevo), { pintar: 'linea' });
      irA(c.inicio + (movido ? nuevo : t0)); pintarLinea(); pintarInspector();
    };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  }
  // Slip (cambia la parte del archivo) y slide (mueve el clip entre sus vecinos): vista en vivo, un solo paso de deshacer
  function deslizar(ev, c) {
    const id = c.id, slip = CS.herramienta === 'slip';
    if (!CS.sel.includes(id) || CS.sel.length > 1) { CS.sel = [id]; pintarInspector(); pintarHerr(); }
    if (M.pista(CS.P, c.pista)?.bloqueada) return aviso('La pista está bloqueada.');
    if (slip && c.tipo !== 'video' && c.tipo !== 'audio') return aviso('Slip sirve para clips de video o audio: cambia qué parte del archivo se ve.');
    const antes = JSON.stringify(CS.P), t0 = tiempoEn(ev.clientX);
    const mover = e => {
      const d = M.cuadro(tiempoEn(e.clientX) - t0, CS.P.fps);
      CS.P = JSON.parse(antes);
      if (slip) M.deslizarContenido(CS.P, id, -d); else M.deslizarClip(CS.P, id, d);
      pintarLinea(); dibujar();
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
      if (JSON.stringify(CS.P) === antes) return;
      CS.hist.guardar(JSON.parse(antes), slip ? 'Slip' : 'Slide');
      CS.sucio = true; CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube }); precalentar();
      pintarLinea(); pintarInspector(); pintarBarra(); dibujar();
      const n = M.clip(CS.P, id);
      if (n) aviso(slip ? `El clip ahora muestra el archivo desde ${M.reloj(n.entrada, CS.P.fps)}.` : `El clip ahora empieza en ${M.reloj(n.inicio, CS.P.fps)}.`);
    };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  }

  // ── Monitor ───────────────────────────────────────────────
  const ZOOMS = ['ajustar', 0.25, 0.5, 1, 2, 4];
  function ajustarLienzo() {
    const mon = $('#csMonitor'), cv = $('#csLienzo'); if (!mon || !cv) return;
    const P = CS.P, r = mon.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const ajustar = CS.zoomMon === 'ajustar';
    const s = ajustar ? Math.min((r.width - 20) / P.w, (r.height - 20) / P.h) : Number(CS.zoomMon);
    const w = Math.max(1, Math.floor(P.w * s)), h = Math.max(1, Math.floor(P.h * s));
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    mon.dataset.zoom = ajustar ? '' : s >= 2 ? 'pix' : '1';
    // Resolución interna: la de la pantalla, sin pasar de la del proyecto (y con tope para que fluya).
    // Con zoom se dibuja a la resolución completa del proyecto, para revisar detalles de verdad.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = Math.min(1, (w * dpr) / P.w, ajustar ? Math.sqrt(1.4e6 / (P.w * P.h)) : 1);
    const W = Math.max(1, Math.round(P.w * k)), H = Math.max(1, Math.round(P.h * k));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    CS.escalaMonitor = k;
  }
  let pidiendo = false;
  function dibujar() {
    if (pidiendo) return; pidiendo = true;
    requestAnimationFrame(() => { pidiendo = false; dibujarYa(); });
  }
  function dibujarYa() {
    const cv = $('#csLienzo'); if (!cv || !CS.P) return;
    const ctx = cv.getContext('2d'), P = CS.P, k = CS.escalaMonitor || cv.width / P.w;
    CsMotor.dibujar(ctx, P, CS.t, CsMedios.proveedor(P), { escala: k });
    if (CS.comparar && CS.antes) compararAntes(ctx, cv, k);
    // Guías (no salen en el video)
    ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0);
    if (CS.guias.zonas) zonasSeguras(ctx, P);
    if (CS.guias.tercios) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2 / k; ctx.beginPath(); for (const f of [1 / 3, 2 / 3]) { ctx.moveTo(P.w * f, 0); ctx.lineTo(P.w * f, P.h); ctx.moveTo(0, P.h * f); ctx.lineTo(P.w, P.h * f); } ctx.stroke(); }
    const c = seleccionado();
    if (c && c.tipo !== 'audio' && c.tipo !== 'color' && c.inicio <= CS.t && CS.t < M.fin(c)) {
      const b = CsMotor.limites(ctx, P, c, CsMedios.proveedor(P), CS.t);
      ctx.translate(b.cx, b.cy); ctx.rotate(b.rot * Math.PI / 180);
      ctx.strokeStyle = '#4da3ff'; ctx.lineWidth = 3 / k; ctx.setLineDash([12 / k, 8 / k]);
      ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.setLineDash([]);
      ctx.fillStyle = '#4da3ff'; const h = 22 / k; ctx.fillRect(b.w / 2 - h / 2, b.h / 2 - h / 2, h, h);
      CS.cajaSel = b;
    } else CS.cajaSel = null;
    ctx.restore();
    // Videos: mientras está en pausa, se llevan al cuadro exacto y se vuelve a dibujar
    if (!CS.jugando) sincronizarVideos(false);
  }
  // Antes / después: a la izquierda de la línea, el proyecto como se abrió o se guardó por última vez
  function compararAntes(ctx, cv, k) {
    const A = CS.antes, W = cv.width, H = cv.height, x = Math.round(M.lim(CS.comparar.x, 0, 1) * W);
    if (A.w !== CS.P.w || A.h !== CS.P.h) { CS.comparar.distinto = true; return; }
    CS.comparar.distinto = false;
    const o = CS.lienzoAntes ||= document.createElement('canvas');
    if (o.width !== W || o.height !== H) { o.width = W; o.height = H; }
    CsMotor.dibujar(o.getContext('2d'), A, CS.t, CsMedios.proveedor(A), { escala: k });
    if (x > 0) ctx.drawImage(o, 0, 0, x, H, 0, 0, x, H);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, 0, 2, H);
    ctx.beginPath(); ctx.arc(x, H / 2, Math.max(9, W * 0.022), 0, Math.PI * 2); ctx.fill();
    const f = Math.max(11, Math.round(W * 0.028));
    ctx.font = `600 ${f}px system-ui, sans-serif`; ctx.textBaseline = 'top';
    const etiqueta = (t, xx, der) => { const m = ctx.measureText(t).width + f; const x0 = der ? xx - m - 8 : xx + 8; ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.fillRect(x0, 8, m, f * 1.7); ctx.fillStyle = '#fff'; ctx.fillText(t, x0 + f / 2, 8 + f * 0.35); };
    if (x > W * 0.12) etiqueta('Antes', x, true);
    if (x < W * 0.88) etiqueta('Ahora', x, false);
    ctx.restore();
  }
  function zonasSeguras(ctx, P) {
    const F = typeof RL_FORMATOS !== 'undefined' ? RL_FORMATOS[P.formato === 'feed' ? 'feed' : P.formato === 'reels' ? 'reels' : ''] : null;
    const Z = F && F.w === P.w && F.h === P.h ? F.zona : { arriba: P.h * 0.05, abajo: P.h * 0.95, izq: P.w * 0.05, der: P.w * 0.95 };
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    ctx.fillRect(0, 0, P.w, Z.arriba); ctx.fillRect(0, Z.abajo, P.w, P.h - Z.abajo);
    ctx.fillRect(0, Z.arriba, Z.izq, Z.abajo - Z.arriba); ctx.fillRect(Z.der, Z.arriba, P.w - Z.der, Z.abajo - Z.arriba);
    if (Z.derRiel) ctx.fillRect(Z.derRiel, Z.rielDesde, Z.der - Z.derRiel, Z.abajo - Z.rielDesde);
    ctx.strokeStyle = 'rgba(120,220,140,.8)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
    ctx.strokeRect(Z.izq, Z.arriba, Z.der - Z.izq, Z.abajo - Z.arriba); ctx.setLineDash([]);
  }
  let buscando = new Set();
  function sincronizarVideos(jugando) {
    const P = CS.P;
    const visibles = new Map(M.visiblesEn(P, CS.t).filter(c => c.tipo === 'video').map(c => [c.medio, c]));
    for (const m of P.medios) {
      if (m.tipo !== 'video') continue;
      const v = CsMedios.videoListo(m); if (!v) { if (visibles.has(m.id)) CsMedios.cargarVideo(m).then(() => dibujar()).catch(e => aviso(e.message, 'error')); continue; }
      const c = visibles.get(m.id);
      if (!c) { if (!v.paused) v.pause(); continue; }
      const tm = M.tiempoMedio(c, CS.t);
      if (jugando) {
        if (Math.abs(v.currentTime - tm) > 0.25) v.currentTime = tm;
        if (v.paused) v.play().catch(() => {});
      } else {
        if (!v.paused) v.pause();
        if (Math.abs(v.currentTime - tm) > 0.5 / P.fps && !buscando.has(m.id)) {
          buscando.add(m.id);
          CsMedios.irA(v, tm).then(() => { buscando.delete(m.id); if (!CS.jugando) { pidiendo = false; requestAnimationFrame(dibujarSinSync); } });
        }
      }
    }
  }
  function dibujarSinSync() {
    const cv = $('#csLienzo'); if (!cv) return;
    const j = CS.jugando; CS.jugando = true; dibujarYa(); CS.jugando = j;
  }
  // Mover el monitor: arrastrar mueve el clip elegido; la esquina azul cambia su tamaño
  // Cambia una propiedad: si está animada, pone/actualiza el keyframe del cabezal
  function ponerValor(c, prop, v) {
    if (M.animada(c, prop)) M.ponerKf(CS.P, c.id, prop, tLocal(c), v);
    else if (prop === 'volumen') c.audio.volumen = v; else c.t[prop] = v;
  }
  function alPresionarMonitor(ev) {
    const cv = $('#csLienzo'); if (!cv || ev.button > 0) return;
    const r = cv.getBoundingClientRect(), k = r.width / CS.P.w;
    const px = (ev.clientX - r.left) / k, py = (ev.clientY - r.top) / k;
    // Línea de antes / después
    if (CS.comparar && Math.abs(px - CS.comparar.x * CS.P.w) < 28 / k) {
      ev.preventDefault();
      const mover = e => { CS.comparar.x = M.lim((e.clientX - r.left) / r.width, 0, 1); dibujar(); };
      const soltar = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar); };
      window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
      return;
    }
    const c = seleccionado(), b = CS.cajaSel;
    let enClip = false, esquina = false, dx = 0, dy = 0;
    if (c && b && !M.pista(CS.P, c.pista)?.bloqueada) {
      const ang = -b.rot * Math.PI / 180; dx = px - b.cx; dy = py - b.cy;
      const lx = dx * Math.cos(ang) - dy * Math.sin(ang), ly = dx * Math.sin(ang) + dy * Math.cos(ang);
      esquina = Math.abs(lx - b.w / 2) < 30 / k && Math.abs(ly - b.h / 2) < 30 / k;
      enClip = esquina || (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2);
    }
    if (!enClip) {
      // Con zoom, arrastrar fuera del clip mueve la vista
      const mon = $('#csMonitor'); if (CS.zoomMon === 'ajustar' || !mon) return;
      ev.preventDefault();
      const x0 = ev.clientX, y0 = ev.clientY, sl = mon.scrollLeft, st = mon.scrollTop;
      const mover = e => { mon.scrollLeft = sl - (e.clientX - x0); mon.scrollTop = st - (e.clientY - y0); };
      const soltar = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar); };
      window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
      return;
    }
    ev.preventDefault();
    const antes = JSON.stringify(CS.P);
    const t0 = M.transformEn(c, CS.t), x0 = t0.x, y0 = t0.y, e0 = t0.escala, d0 = Math.hypot(dx, dy) || 1;
    const mover = e => {
      const qx = (e.clientX - r.left) / k, qy = (e.clientY - r.top) / k;
      if (esquina) ponerValor(c, 'escala', M.lim(e0 * Math.hypot(qx - b.cx, qy - b.cy) / d0, 0.05, 20));
      else {
        let nx = x0 + qx - px, ny = y0 + qy - py;
        if (CS.iman) { if (Math.abs(nx) < 12) nx = 0; if (Math.abs(ny) < 12) ny = 0; }   // se pega al centro
        ponerValor(c, 'x', Math.round(nx)); ponerValor(c, 'y', Math.round(ny));
      }
      dibujar();
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
      if (JSON.stringify(CS.P) === antes) return;
      CS.hist.guardar(JSON.parse(antes), esquina ? 'Escalar' : 'Mover en el monitor');
      CS.sucio = true; CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube }); pintarInspector(); pintarBarra(); if (c.kf) pintarLinea();
    };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  }
  function ponerZoomMonitor(z) {
    const mon = $('#csMonitor'); if (!mon) return;
    const cx = mon.scrollLeft + mon.clientWidth / 2, cy = mon.scrollTop + mon.clientHeight / 2, w0 = $('#csLienzo')?.clientWidth || 1;
    CS.zoomMon = ZOOMS.includes(z) ? z : 'ajustar';
    ajustarLienzo(); dibujar(); pintarTransporte();
    const f = ($('#csLienzo')?.clientWidth || 1) / w0;
    mon.scrollLeft = cx * f - mon.clientWidth / 2; mon.scrollTop = cy * f - mon.clientHeight / 2;
  }

  // ── Transporte ────────────────────────────────────────────
  function pintarTransporte() {
    const el = $('#csTransporte'); if (!el) return;
    const P = CS.P;
    el.innerHTML = `
      <div class="cs-grupo-h">
        <button data-a="ir" data-v="inicio" title="Al inicio (Inicio)" aria-label="Al inicio">⏮</button>
        <button data-a="cuadro" data-v="-1" title="Cuadro anterior (←)" aria-label="Cuadro anterior">◀︎|</button>
        <button data-a="play" class="cs-play" title="Reproducir / pausa (Espacio)" aria-label="${CS.jugando ? 'Pausa' : 'Reproducir'}">${CS.jugando ? '❚❚' : '▶'}</button>
        <button data-a="cuadro" data-v="1" title="Cuadro siguiente (→)" aria-label="Cuadro siguiente">|▶︎</button>
        <button data-a="ir" data-v="fin" title="Al final (Fin)" aria-label="Al final">⏭</button>
      </div>
      <span class="cs-tc"><b id="csTiempo">${M.reloj(CS.t, P.fps)}</b> / ${M.reloj(M.duracion(P), P.fps)}</span>
      <div class="cs-grupo-h">
        <button data-a="guia" data-v="zonas" class="${CS.guias.zonas ? 'on' : ''}" title="Zonas seguras de la app" aria-pressed="${CS.guias.zonas}">Zonas</button>
        <button data-a="guia" data-v="tercios" class="${CS.guias.tercios ? 'on' : ''}" title="Guías de tercios" aria-pressed="${CS.guias.tercios}">Tercios</button>
        <button data-a="comparar" class="${CS.comparar ? 'on' : ''}" title="Antes / después: compara con la última versión guardada (o como se abrió)" aria-pressed="${!!CS.comparar}">Antes/después</button>
        <select id="csZoomMon" title="Zoom del monitor (Ctrl + rueda sobre la imagen)" aria-label="Zoom del monitor">${ZOOMS.map(z => `<option value="${z}" ${CS.zoomMon === z ? 'selected' : ''}>${z === 'ajustar' ? 'Ajustar' : z * 100 + '%'}</option>`).join('')}</select>
        <button data-a="pantalla" title="Pantalla completa" aria-label="Pantalla completa">⛶</button>
      </div>`;
  }
  function irA(t) {
    CS.t = Math.max(0, Math.min(t, Math.max(M.duracion(CS.P), 0)));
    moverCabezal(); dibujar();
    if (seleccionado()?.kf) { cancelAnimationFrame(CS.rafInsp); CS.rafInsp = requestAnimationFrame(pintarInspector); }
    if (CS.jugando) { parar(); }
  }
  async function play() {
    if (CS.jugando) return parar();
    const P = CS.P, total = M.duracion(P);
    if (total <= 0) return aviso('Agrega clips a la línea de tiempo para reproducir.');
    if (CS.t >= total - 0.01) CS.t = 0;
    CS.jugando = true; pintarTransporte();
    const reloj = await CsAudio.reproducir(P, CS.t).catch(() => null);
    if (!CS.jugando) return CsAudio.parar();
    const base = performance.now(), t0 = CS.t;
    CS.reloj = reloj || { ahora: () => t0 + (performance.now() - base) / 1000 };
    const paso = () => {
      if (!CS.jugando) return;
      CS.t = CS.reloj.ahora();
      if (CS.t >= total) { CS.t = total; parar(); moverCabezal(); dibujar(); return; }
      sincronizarVideos(true);
      moverCabezal(); dibujarYa();
      seguirCabezal();
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  function parar() {
    if (!CS.jugando) return;
    CS.jugando = false; CsAudio.parar();
    for (const m of CS.P?.medios || []) { const v = m.tipo === 'video' && CsMedios.videoListo(m); if (v && !v.paused) v.pause(); }
    pintarTransporte(); dibujar();
    if (seleccionado()?.kf) pintarInspector();
  }
  function seguirCabezal() {
    const s = $('#csScroll'); if (!s) return;
    const x = CAB() + CS.t * CS.zoom;
    if (x > s.scrollLeft + s.clientWidth - 40) s.scrollLeft = x - CAB() - 40;
  }

  // ── Exportar ──────────────────────────────────────────────
  async function abrirExportar() {
    parar();
    CS.exp = CS.exp?.estado === 'creando' ? CS.exp : { estado: 'opciones', resolucion: leerPref('exp-res', '1080'), fps: CS.P.fps, calidad: leerPref('exp-cal', 'alta'), mbps: '', usarMarcas: false, audio: true, soporte: {} };
    $('#csModal').hidden = false;
    pintarExportar();
    // Qué combinaciones salen de verdad en este navegador
    const P = CS.P;
    for (const r of Object.keys(CsExportar.RESOLUCIONES)) for (const f of M.FPS) {
      const op = CsExportar.opciones(P, { resolucion: r, fps: f });
      CS.exp.soporte[r + '@' + f] = await CsExportar.soporta(op.w, op.h, f);
    }
    if (CS.exp.estado === 'opciones') pintarExportar();
  }
  function pintarExportar() {
    const el = $('#csModal'); if (!el || !CS.exp) return;
    const E = CS.exp, P = CS.P;
    if (E.estado === 'opciones') {
      const op = CsExportar.opciones(P, E), sop = E.soporte[E.resolucion + '@' + E.fps];
      const hayMarcas = P.marcas.entrada != null || P.marcas.salida != null;
      el.innerHTML = `<div class="cs-dialogo" role="dialog" aria-modal="true" aria-label="Exportar video"><h3>Exportar video</h3>
        ${fila('Resolución', `<select data-e="resolucion">${Object.entries(CsExportar.RESOLUCIONES).map(([k, r]) => { const o = CsExportar.opciones(P, { resolucion: k }); return `<option value="${k}" ${E.resolucion === k ? 'selected' : ''} ${E.soporte[k + '@' + E.fps] === false ? 'disabled' : ''}>${r.nombre} · ${o.w}×${o.h}</option>`; }).join('')}</select>`)}
        ${fila('Cuadros por segundo', `<select data-e="fps">${M.FPS.map(f => `<option value="${f}" ${Number(E.fps) === f ? 'selected' : ''} ${E.soporte[E.resolucion + '@' + f] === false ? 'disabled' : ''}>${f} fps${E.soporte[E.resolucion + '@' + f] === false ? ' (no disponible aquí)' : ''}</option>`).join('')}</select>`)}
        ${fila('Calidad', `<select data-e="calidad">${Object.entries(CsExportar.CALIDADES).map(([k, c]) => `<option value="${k}" ${E.calidad === k ? 'selected' : ''}>${c.nombre}</option>`).join('')}</select>`)}
        ${fila('Bitrate propio (Mbps, opcional)', `<input type="number" data-e="mbps" min="1" max="60" step="0.5" value="${esc(E.mbps)}" placeholder="${(op.bitrate / 1e6).toFixed(1)}">`)}
        ${fila('Rango', `<select data-e="usarMarcas"><option value="">Todo el video</option><option value="1" ${E.usarMarcas ? 'selected' : ''} ${hayMarcas ? '' : 'disabled'}>Entre las marcas [ ]</option></select>`)}
        ${fila('Audio', `<input type="checkbox" data-e="audio" ${E.audio ? 'checked' : ''}>`)}
        <p class="cs-nota">MP4 · H.264${E.audio ? ' + audio (AAC u Opus, según el navegador)' : ''} · ${op.w}×${op.h} · ${op.fps} fps · ${M.reloj(op.hasta - op.desde, op.fps)} · ${(op.bitrate / 1e6).toFixed(1)} Mbps · unos ${CsMedios.mb(CsExportar.estimar(op))}.</p>
        ${sop === false ? '<p class="cs-error">Este navegador no puede codificar esa combinación. Elige otra resolución o menos cuadros por segundo.</p>' : ''}
        ${sop === 'grabacion' ? '<p class="cs-error">Este navegador no tiene WebCodecs: usa Chrome, Edge o Safari actualizado para exportar MP4.</p>' : ''}
        <p class="cs-nota">H.265, WebM, 1440p y 4K llegan en la fase de exportación profesional, solo donde el navegador los pueda generar.</p>
        <div class="cs-dialogo-acc"><button class="cs-btn" data-a="cerrarModal">Cancelar</button><button class="cs-btn cs-pri" data-a="exportarYa" ${sop === false || sop === 'grabacion' || op.cuadros < 1 ? 'disabled' : ''}>Exportar</button></div></div>`;
      return;
    }
    if (E.estado === 'creando') {
      const seg = Math.round((Date.now() - E.inicio) / 1000);
      el.innerHTML = `<div class="cs-dialogo" role="dialog" aria-modal="true" aria-label="Exportando"><h3>Exportando…</h3>
        <div class="cs-avance"><i style="width:${Math.round(E.progreso * 100)}%"></i></div>
        <p class="cs-nota" id="csExpTxt">${esc(E.fase || '')} ${Math.round(E.progreso * 100)}% · ${seg} s</p>
        <p class="cs-nota">Puedes seguir viendo el panel; no cierres esta pestaña.</p>
        <div class="cs-dialogo-acc"><button class="cs-btn peligro" data-a="cancelarExp">Cancelar</button></div></div>`;
      return;
    }
    if (E.estado === 'listo') {
      el.innerHTML = `<div class="cs-dialogo" role="dialog" aria-modal="true" aria-label="Video listo"><h3>Video listo</h3>
        <video class="cs-final" src="${E.url}" controls playsinline></video>
        <p class="cs-nota">${E.res.op.w}×${E.res.op.h} · ${E.res.op.fps} fps · ${E.res.cuadros} cuadros · ${CsMedios.mb(E.res.blob.size)} · ${E.res.audio ? 'con audio (' + E.res.audio.toUpperCase() + ')' : 'sin audio'} · ${Math.round(E.res.segundos)} s</p>
        ${E.res.cuadroExacto ? `<p class="cs-nota">${E.res.cuadroExacto === 1 ? 'El video importado se leyó' : E.res.cuadroExacto + ' videos importados se leyeron'} cuadro por cuadro con WebCodecs (cuadro exacto).</p>` : ''}
        ${E.res.avisos.map(a => `<p class="cs-aviso">${esc(a)}</p>`).join('')}
        <div class="cs-dialogo-acc"><a class="cs-btn cs-pri" href="${E.url}" download="${esc(E.nombre)}">Descargar MP4</a>${E.wav ? `<a class="cs-btn" href="${E.wav}" download="${esc(E.nombre.replace(/\.mp4$/, '.wav'))}">Audio aparte (WAV)</a>` : ''}<button class="cs-btn" data-a="exportarOtra">Exportar con otras opciones</button><button class="cs-btn" data-a="cerrarModal">Cerrar</button></div></div>`;
      return;
    }
    if (E.estado === 'error') {
      el.innerHTML = `<div class="cs-dialogo" role="dialog" aria-modal="true" aria-label="No se pudo exportar"><h3>${E.cancelado ? 'Exportación cancelada' : 'No se pudo exportar'}</h3>
        ${E.cancelado ? '' : `<p class="cs-error">${esc(E.error)}</p>`}<p class="cs-nota">Tu proyecto y todos sus ajustes siguen aquí (también quedó una copia de recuperación en este equipo).</p>
        <div class="cs-dialogo-acc"><button class="cs-btn" data-a="exportarOtra">Volver a las opciones</button><button class="cs-btn" data-a="cerrarModal">Cerrar</button></div></div>`;
    }
  }
  async function exportarYa() {
    const E = CS.exp; if (!E || CsExportar.ocupado()) return;
    guardarPref('exp-res', E.resolucion); guardarPref('exp-cal', E.calidad);
    Object.assign(E, { estado: 'creando', progreso: 0, fase: 'Preparando…', inicio: Date.now(), cancelar: false });
    pintarExportar();
    const reloj = setInterval(() => { if (E.estado === 'creando') { const t = $('#csExpTxt'); if (t) t.textContent = `${E.fase || ''} ${Math.round(E.progreso * 100)}% · ${Math.round((Date.now() - E.inicio) / 1000)} s`; } }, 500);
    await CsProyectos.recuperacion(CS.P, 'antes-de-exportar');
    try {
      const res = await CsExportar.exportar(CS.P, { resolucion: E.resolucion, fps: E.fps, calidad: E.calidad, mbps: E.mbps, usarMarcas: E.usarMarcas, audio: E.audio }, {
        avance: (x, fase) => { E.progreso = x; if (fase) E.fase = fase; const b = document.querySelector('.cs-avance i'); if (b) b.style.width = Math.round(x * 100) + '%'; },
        cancelado: () => E.cancelar,
      });
      if (E.url) URL.revokeObjectURL(E.url); if (E.wav) URL.revokeObjectURL(E.wav);
      const slug = String(CS.P.nombre || 'video').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'video';
      Object.assign(E, { estado: 'listo', res, url: URL.createObjectURL(res.blob), wav: res.wav && typeof RlAudio !== 'undefined' ? URL.createObjectURL(RlAudio.wav(res.wav)) : '', nombre: `${slug}-${res.op.w}x${res.op.h}-${res.op.fps}fps.mp4` });
      CsProyectos.borrarRecuperacion();
    } catch (e) {
      const cancelado = e?.message === 'cancelado';
      Object.assign(E, { estado: 'error', cancelado, error: String(e?.message || e) });
      await CsProyectos.recuperacion(CS.P, cancelado ? 'exportar-cancelado' : 'exportar-fallo');
    } finally { clearInterval(reloj); }
    if (!$('#csModal').hidden) pintarExportar();
  }

  // ── Proyectos ─────────────────────────────────────────────
  async function abrirProyectos() {
    $('#csModal').hidden = false;
    $('#csModal').innerHTML = '<div class="cs-dialogo"><h3>Proyectos</h3><p class="cs-nota">Cargando…</p></div>';
    const { proyectos, sinRed } = await CsProyectos.listar();
    const vers = await CsProyectos.versiones(CS.P.id);
    $('#csModal').innerHTML = `<div class="cs-dialogo ancho" role="dialog" aria-modal="true" aria-label="Proyectos"><h3>Proyectos</h3>
      <div class="cs-dialogo-acc izq"><button class="cs-btn" data-a="nuevo">Nuevo proyecto</button><button class="cs-btn" data-a="desdeRapido">Abrir el Reel del Modo rápido</button>
        <label class="cs-btn">Importar .json<input type="file" id="csImportarProy" accept="application/json,.json" hidden></label><button class="cs-btn" data-a="exportarProy">Exportar este proyecto (.json)</button></div>
      ${sinRed ? '<p class="cs-aviso">Sin conexión con el servidor: se muestran los de este equipo.</p>' : ''}
      <ul class="cs-lista">${proyectos.map(p => `<li class="${p.id === CS.P.id ? 'actual' : ''}"><span><b>${esc(p.nombre || 'Sin nombre')}</b><small>${esc(M.FORMATOS[p.formato]?.nombre || '')} · ${(p.clips || []).length} clips · ${esc(new Date(p.actualizado || Date.now()).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }))}</small></span>
        <span class="cs-arch-acc"><button data-a="abrirProy" data-id="${esc(p.id)}">Abrir</button><button data-a="duplicarProy" data-id="${esc(p.id)}">Duplicar</button><button data-a="borrarProy" data-id="${esc(p.id)}" aria-label="Borrar">✕</button></span></li>`).join('') || '<li><span class="cs-nota">Todavía no hay proyectos guardados.</span></li>'}</ul>
      ${vers.length ? `<div class="cs-sub">Versiones de este proyecto</div><ul class="cs-lista">${vers.map(v => `<li><span>${esc(new Date(v.cuando).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'medium' }))} · ${v.clips} clips</span><span class="cs-arch-acc"><button data-a="abrirVersion" data-id="${esc(v.clave)}">Volver a esta</button></span></li>`).join('')}</ul>` : ''}
      <div class="cs-dialogo-acc"><button class="cs-btn" data-a="cerrarModal">Cerrar</button></div></div>`;
  }
  async function guardar() {
    const n = $('#csNombre')?.value?.trim(); if (n != null) CS.P.nombre = M.txt(n, 80);
    try {
      const { enNube } = await CsProyectos.guardar(CS.P, { version: true });
      CS.guardadoNube = true; CS.sucio = false; CS.antes = JSON.parse(JSON.stringify(CS.P));
      aviso(enNube ? 'Proyecto guardado' : 'Guardado en este equipo (sin conexión con el servidor)');
    } catch (e) { aviso(e.message, 'error'); }
    pintarBarra();
  }
  async function confirmar(titulo, mensaje, ok = 'Continuar') {
    if (typeof uiConfirm === 'function') return uiConfirm({ titulo, mensaje, ok });
    return window.confirm(mensaje);
  }

  // ── Menú contextual ───────────────────────────────────────
  function menu(ev, id) {
    ev.preventDefault();
    if (!CS.sel.includes(id)) { CS.sel = [id]; pintarLinea(); pintarInspector(); pintarHerr(); }
    const m = $('#csMenu');
    m.innerHTML = `<button data-a="dividir" role="menuitem">Dividir en el cabezal</button><button data-a="duplicar" role="menuitem">Duplicar</button><button data-a="silenciarClip" role="menuitem">Silenciar / activar audio</button><button data-a="borrar" role="menuitem">Eliminar</button><button data-a="borrarCerrar" role="menuitem">Eliminar y cerrar hueco</button>`;
    m.hidden = false;
    const r = $('#csRaiz').getBoundingClientRect();
    m.style.left = Math.min(ev.clientX - r.left, r.width - 220) + 'px'; m.style.top = Math.min(ev.clientY - r.top, r.height - 220) + 'px';
  }
  const cerrarMenu = () => { const m = $('#csMenu'); if (m) m.hidden = true; };

  // ── Acciones (botones con data-a) ─────────────────────────
  const ACC = {
    cerrar, guardar, proyectos: abrirProyectos, exportar: abrirExportar, deshacer, rehacer, play,
    aDiseno: () => { if (typeof csAbrir === 'function') csAbrir({ modo: 'diseno' }); },   // v62: Modo Diseño
    tabMedios: v => { CS.tabMedios = v; pintarMedios(); if (v === 'archivos') refrescarArchivos(); },
    vistaMovil: v => { CS.vistaMovil = v; $('#csRaiz').dataset.vista = v; for (const b of document.querySelectorAll('#csTabs button')) b.classList.toggle('on', b.dataset.v === v); if (v === 'exportar') abrirExportar(); else { ajustarLienzo(); dibujar(); } },
    panelIzq: () => { CS.layout.izqOculto = !CS.layout.izqOculto; guardarPref('layout', CS.layout); pintarEsqueleto(); },
    panelDer: () => { CS.layout.derOculto = !CS.layout.derOculto; guardarPref('layout', CS.layout); pintarEsqueleto(); },
    herramienta: v => { CS.herramienta = v; $('#csRaiz').dataset.herramienta = v; pintarHerr(); },
    iman: () => { CS.iman = !CS.iman; guardarPref('iman', CS.iman); pintarHerr(); },
    zoom: v => ponerZoom(CS.zoom * (Number(v) > 0 ? 1.4 : 1 / 1.4)),
    zoomAjustar: () => { const s = $('#csScroll'); const tot = Math.max(5, M.duracion(CS.P)); ponerZoom((s.clientWidth - CAB() - 30) / tot); },
    pista: v => cambio('Agregar pista', P => M.agregarPista(P, v)),
    pistaOculta: (_, b) => cambio('Ocultar pista', P => M.ajustarPista(P, b.dataset.k, { oculta: !M.pista(P, b.dataset.k).oculta })),
    pistaMuda: (_, b) => cambio('Silenciar pista', P => M.ajustarPista(P, b.dataset.k, { muda: !M.pista(P, b.dataset.k).muda })),
    pistaCandado: (_, b) => cambio('Bloquear pista', P => M.ajustarPista(P, b.dataset.k, { bloqueada: !M.pista(P, b.dataset.k).bloqueada })),
    pistaMover: (v, b) => cambio('Mover pista', P => M.moverPista(P, b.dataset.k, Number(v))),
    pistaQuitar: async (_, b) => {
      const k = M.pista(CS.P, b.dataset.k); if (!k) return;
      const n = CS.P.clips.filter(c => c.pista === k.id).length;
      if (n && !(await confirmar('Quitar pista', `La pista "${k.nombre}" tiene ${n} clip(s). Se quitan con ella (puedes deshacer).`, 'Quitar'))) return;
      cambio('Quitar pista', P => M.quitarPista(P, k.id));
    },
    dividir: () => {
      const n = CS.P.clips.length;
      cambio('Dividir', P => M.dividirEn(P, M.cuadro(CS.t, P.fps), CS.sel));
      if (CS.P.clips.length === n) aviso('El cabezal no está sobre un clip que se pueda dividir.');
    },
    duplicar: () => { if (!CS.sel.length) return; const nuevos = []; cambio('Duplicar', P => { for (const id of CS.sel) { const b = M.duplicar(P, id); if (b) nuevos.push(b.id); } }); if (nuevos.length) { CS.sel = nuevos; pintarTodo(); } },
    borrar: () => { if (CS.sel.length) cambio('Eliminar', P => M.borrar(P, CS.sel)); },
    borrarCerrar: () => { if (CS.sel.length) cambio('Eliminar y cerrar hueco', P => M.borrar(P, CS.sel, { cerrar: true })); },
    silenciarClip: () => cambio('Silenciar clip', P => { for (const id of CS.sel) { const c = M.clip(P, id); if (c) M.ajustarClip(P, id, { audio: { mudo: !c.audio.mudo } }); } }),
    marca: v => cambio('Marcar ' + v, P => M.marcar(P, v, P.marcas[v] != null && Math.abs(P.marcas[v] - CS.t) < 0.001 ? null : CS.t)),
    kf: v => {
      const c = seleccionado(); if (!c || !M.KF_PROPS[v]) return;
      const tl = tLocal(c);
      if (kfAqui(c, v)) cambio('Quitar keyframe', P => M.quitarKf(P, c.id, v, tl), { pintar: 'linea' });
      else cambio('Keyframe de ' + KF_NOMBRE[v], P => M.ponerKf(P, c.id, v, tl), { pintar: 'linea' });
      if (CS.t < c.inicio || CS.t > M.fin(c)) aviso('El cabezal está fuera del clip: el keyframe quedó en su borde.');
    },
    kfIr: v => {
      const c = seleccionado(); if (!c?.kf) return;
      const tl = CS.t - c.inicio, ts = M.kfTiempos(c);
      const t = Number(v) < 0 ? [...ts].reverse().find(x => x < tl - 0.0005) : ts.find(x => x > tl + 0.0005);
      if (t == null) return aviso(Number(v) < 0 ? 'No hay keyframes antes.' : 'No hay keyframes después.');
      irA(c.inicio + t); pintarInspector();
    },
    kfQuitarTodo: () => { const c = seleccionado(); if (!c?.kf) return; const tl = tLocal(c); cambio('Quitar animación', P => { for (const prop of Object.keys(c.kf)) M.quitarAnimacion(P, c.id, prop, tl); }, { pintar: 'linea' }); },
    kfTodos: () => {
      const c = seleccionado(); if (!c || c.tipo === 'audio') return;
      const props = c.kf ? Object.keys(c.kf) : ['x', 'y', 'escala', 'rot', 'opacidad'], tl = tLocal(c);
      cambio('Keyframe', P => { for (const p of props) M.ponerKf(P, c.id, p, tl); }, { pintar: 'linea' });
    },
    comparar: () => {
      CS.comparar = CS.comparar ? null : { x: 0.5 };
      pintarTransporte(); dibujar();
      if (!CS.comparar) return;
      if (JSON.stringify(CS.antes) === JSON.stringify(CS.P)) aviso('No hay cambios desde que se abrió o guardó: los dos lados se ven igual.');
      setTimeout(() => { if (CS.comparar?.distinto) aviso('La versión guardada tiene otro formato: no se puede comparar cuadro a cuadro.'); }, 150);
    },
    centrar: () => { const c = seleccionado(); if (c) cambio('Centrar', P => { for (const p of ['x', 'y', 'escala', 'rot']) M.quitarAnimacion(P, c.id, p); M.ajustarClip(P, c.id, { t: { x: 0, y: 0, escala: 1, rot: 0 } }); }); },
    ir: v => irA(v === 'fin' ? M.duracion(CS.P) : 0),
    cuadro: v => irA(M.cuadro(CS.t, CS.P.fps) + Number(v) / CS.P.fps),
    guia: v => { CS.guias[v] = !CS.guias[v]; guardarPref('guias', CS.guias); pintarTransporte(); dibujar(); },
    pantalla: () => { const m = $('#csCentro'); if (document.fullscreenElement) document.exitFullscreen?.(); else m.requestFullscreen?.().catch(() => aviso('Este navegador no deja usar pantalla completa aquí.')); },
    agregarFoto: (_, b) => agregarFoto(b.dataset.p, Number(b.dataset.i)),
    agregarPrenda: (_, b) => agregarPrenda(b.dataset.p),
    agregarDatos: (_, b) => agregarDatos(b.dataset.p),
    agregarTexto: v => { const x = PLANTILLAS_TEXTO[v]; if (x) agregar({ tipo: 'texto', dur: 3, nombre: x.nombre, texto: { ...x.texto }, t: { ...(x.t || {}) } }); },
    agregarColor: () => agregar({ tipo: 'color', color: '#111111', dur: 3, nombre: 'Fondo' }),
    agregarMedio: (_, b) => agregarMedioExistente(b.dataset.m),
    usarArchivo: async (_, b) => {
      const a = await CsMedios.archivo(b.dataset.l); if (!a) return;
      const datos = { tipo: a.tipo, nombre: a.nombre, origen: 'local', localId: a.id, bytes: a.bytes, mime: a.mime };
      if (a.tipo !== 'imagen') { const u = await CsMedios.urlDe({ ...datos, id: 'x' }); const el = document.createElement(a.tipo === 'video' ? 'video' : 'audio'); el.preload = 'metadata'; el.src = u; await new Promise(ok => { el.onloadedmetadata = ok; el.onerror = ok; setTimeout(ok, 8000); }); if (Number.isFinite(el.duration)) datos.dur = el.duration; if (el.videoWidth) { datos.w = el.videoWidth; datos.h = el.videoHeight; datos.conAudio = true; } }
      cambio('Usar archivo', P => M.agregarMedio(P, datos)); pintarMedios();
    },
    borrarArchivo: async (_, b) => { if (!(await confirmar('Borrar archivo', 'Se borra de este equipo. Los proyectos que lo usen lo pedirán de nuevo.', 'Borrar'))) return; await CsMedios.borrarArchivo(b.dataset.l); refrescarArchivos(); },
    quitarMedio: (_, b) => { cambio('Quitar archivo', P => M.quitarMedio(P, b.dataset.m)); pintarMedios(); },
    reemplazarMedio: (_, b) => { CS.reemplazar = b.dataset.m; const i = $('#csReemplazar'); if (i) { i.value = ''; i.click(); } },
    subirNube: async (_, b) => {
      const m = M.medio(CS.P, b.dataset.m); if (!m) return;
      if (!(await confirmar('Subir a Cloudinary', `Se sube "${m.nombre}" (${CsMedios.mb(m.bytes)}) a tu cuenta de Cloudinary para abrir este proyecto en otros equipos. Usa ${CsMedios.mb(m.bytes)} de almacenamiento de tu plan, más ancho de banda cada vez que se abra. Máximo ${CsMedios.MAX_NUBE} MB por archivo.`, 'Subir'))) return;
      aviso('Subiendo…');
      try { const url = await CsMedios.subirANube(m); cambio('Subir a la nube', P => { const x = M.medio(P, m.id); x.url = url; x.origen = 'nube'; }); aviso('Listo: el archivo quedó en la nube.'); pintarMedios(); }
      catch (e) { aviso(e.message, 'error'); }
    },
    escuchar: (_, b) => { const m = M.medio(CS.P, b.dataset.m); if (m) CsAudio.escuchar(m).catch(e => aviso(e.message, 'error')); },
    escucharMusica: (_, b) => { const x = CS.musica?.[b.dataset.i]; if (x) CsAudio.escuchar({ ...x, id: 'bib-' + x.pistaId }).catch(e => aviso(e.message, 'error')); },
    usarMusica: (_, b) => agregarMusica(Number(b.dataset.i)),
    pararAudio: () => CsAudio.parar(),
    recuperar: () => { if (!CS.recup) return; ponerProyecto(CS.recup.doc); CS.recup = null; CsProyectos.borrarRecuperacion(); pintarTodo(); aviso('Proyecto recuperado'); },
    descartarRecup: () => { CS.recup = null; CsProyectos.borrarRecuperacion(); pintarBarra(); },
    cerrarModal: () => { if (CS.exp?.estado === 'creando') return; $('#csModal').hidden = true; if (CS.movil && CS.vistaMovil === 'exportar') ACC.vistaMovil('linea'); },
    exportarYa, cancelarExp: () => { if (CS.exp) CS.exp.cancelar = true; },
    exportarOtra: () => { CS.exp.estado = 'opciones'; pintarExportar(); },
    nuevo: async () => { if (CS.P.clips.length && !(await confirmar('Nuevo proyecto', 'El proyecto actual queda en tu lista si lo guardaste, y en la copia de recuperación de este equipo.', 'Empezar'))) return; await CsProyectos.recuperacion(CS.P, 'nuevo-proyecto'); ponerProyecto(M.nuevoProyecto({ formato: CS.P.formato })); $('#csModal').hidden = true; pintarEsqueleto(); },
    desdeRapido: async () => { try { const P = await CsProyectos.deModoRapido(); ponerProyecto(P); $('#csModal').hidden = true; pintarEsqueleto(); aviso('El Reel del Modo rápido quedó en la línea de tiempo.'); } catch (e) { aviso(e.message, 'error'); } },
    abrirProy: async (_, b) => { try { ponerProyecto(await CsProyectos.abrir(b.dataset.id)); $('#csModal').hidden = true; pintarEsqueleto(); aviso('Proyecto abierto'); } catch (e) { aviso(e.message, 'error'); } },
    duplicarProy: async (_, b) => { try { await CsProyectos.duplicar(b.dataset.id); aviso('Proyecto duplicado'); abrirProyectos(); } catch (e) { aviso(e.message, 'error'); } },
    borrarProy: async (_, b) => { if (!(await confirmar('Borrar proyecto', 'Se borra el proyecto y sus versiones (no toca el inventario ni tus archivos).', 'Borrar'))) return; await CsProyectos.borrar(b.dataset.id); abrirProyectos(); },
    abrirVersion: async (_, b) => { try { const P = await CsProyectos.abrirVersion(b.dataset.id); CS.hist.guardar(CS.P, 'Volver a versión'); CS.P = P; CS.sel = []; $('#csModal').hidden = true; pintarTodo(); aviso('Se cargó esa versión (puedes deshacer).'); } catch (e) { aviso(e.message, 'error'); } },
    exportarProy: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(CsProyectos.aArchivo(CS.P)); a.download = (CS.P.nombre || 'proyecto').replace(/[^\w-]+/g, '-') + '.stmpstudio.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  };
  function ponerZoom(z) {
    const s = $('#csScroll'), tCentro = s ? (s.scrollLeft + s.clientWidth / 2 - CAB()) / CS.zoom : 0;
    CS.zoom = M.lim(Math.round(z * 10) / 10, 8, 400); guardarPref('zoom', CS.zoom);
    pintarLinea(); const r = $('#csZoom'); if (r) r.value = CS.zoom;
    if (s) s.scrollLeft = Math.max(0, tCentro * CS.zoom + CAB() - s.clientWidth / 2);
  }

  // ── Eventos ───────────────────────────────────────────────
  function conectarEventos(r) {
    r.addEventListener('click', ev => {
      const b = ev.target.closest('[data-a]');
      if (!ev.target.closest('#csMenu')) cerrarMenu();
      if (!b || b.disabled) return;
      if (b.closest('#csMenu')) cerrarMenu();
      const f = ACC[b.dataset.a]; if (f) { ev.preventDefault(); f(b.dataset.v, b); }
    });
    r.addEventListener('pointerdown', ev => {
      if (ev.target.closest('#csContenido')) alPresionarLinea(ev);
      else if (ev.target.closest('#csLienzo')) alPresionarMonitor(ev);
      else if (ev.target.closest('#csCurva .asa')) alPresionarAsa(ev);
      else if (ev.target.closest('.cs-sep, .cs-sep-h')) alPresionarSeparador(ev);
    });
    r.addEventListener('contextmenu', ev => { const c = ev.target.closest('.cs-clip'); if (c) menu(ev, c.dataset.clip); });
    r.addEventListener('input', ev => {
      const t = ev.target;
      if (t.id === 'csBuscar') { CS.buscar = t.value; clearTimeout(CS.tBuscar); CS.tBuscar = setTimeout(() => { const pos = t.selectionStart; pintarMedios(); const n = $('#csBuscar'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250); return; }
      if (t.id === 'csZoom') { ponerZoom(Number(t.value)); return; }
      if (t.id === 'csZoomMon') return;
      if (t.dataset.c && t.type !== 'number' && t.tagName !== 'SELECT') aplicarCampo(t, false);
      if (t.dataset.e) { const E = CS.exp; E[t.dataset.e] = t.type === 'checkbox' ? t.checked : t.value; }
    });
    r.addEventListener('change', async ev => {
      const t = ev.target;
      if (t.id === 'csImportar') { await importar(t.files); t.value = ''; return; }
      if (t.id === 'csImportarProy') { try { const { P, faltan } = await CsProyectos.deArchivo(t.files[0]); ponerProyecto(P); $('#csModal').hidden = true; pintarEsqueleto(); aviso(faltan.length ? `Proyecto importado. Faltan ${faltan.length} archivo(s) en este equipo: ${faltan.slice(0, 2).join(', ')}.` : 'Proyecto importado'); } catch (e) { aviso(e.message, 'error'); } return; }
      if (t.id === 'csReemplazar') {
        const id = CS.reemplazar, f = t.files[0]; if (!id || !f) return;
        try {
          const datos = await CsMedios.importar(f), m = M.medio(CS.P, id);
          if (datos.tipo !== m.tipo) throw new Error(`Tiene que ser ${m.tipo === 'imagen' ? 'una foto' : m.tipo === 'video' ? 'un video' : 'un audio'}, como el original.`);
          cambio('Reemplazar archivo', P => M.reemplazarMedio(P, id, datos));
          CS.minis.delete(id); CsMedios.liberar(); CsAudio.olvidar(id); refrescarArchivos(); pintarTodo(); aviso('Archivo reemplazado: la edición se conservó.');
        } catch (e) { aviso(e.message, 'error'); }
        return;
      }
      if (t.id === 'csZoomMon') { ponerZoomMonitor(t.value === 'ajustar' ? 'ajustar' : Number(t.value)); return; }
      if (t.dataset.kfcurva) { const c = seleccionado(); if (c) { const tl = tLocal(c); cambio('Curva del keyframe', P => M.curvaKf(P, c.id, tl, t.value), { pintar: 'linea' }); } return; }
      if (t.id === 'csNombre') { CS.P.nombre = M.txt(t.value.trim(), 80); CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube }); return; }
      if (t.dataset.nom) { cambio('Renombrar pista', P => M.ajustarPista(P, t.dataset.nom, { nombre: t.value })); return; }
      if (t.dataset.c) aplicarCampo(t, true);
      if (t.dataset.e) { const E = CS.exp; E[t.dataset.e] = t.type === 'checkbox' ? t.checked : t.dataset.e === 'usarMarcas' ? !!t.value : t.dataset.e === 'fps' ? Number(t.value) : t.value; pintarExportar(); }
    });
    // Arrastrar desde la biblioteca a una pista (compu)
    r.addEventListener('dragstart', ev => {
      const f = ev.target.closest('[data-a="agregarFoto"]'), a = ev.target.closest('[data-medio]'), mu = ev.target.closest('[data-musica]'), tx = ev.target.closest('[data-texto]');
      const datos = f ? { foto: [f.dataset.p, f.dataset.i] } : a?.dataset.medio ? { medio: a.dataset.medio } : mu ? { musica: Number(mu.dataset.musica) } : tx ? { texto: tx.dataset.texto } : null;
      if (!datos) return;
      ev.dataTransfer.setData('application/x-cs', JSON.stringify(datos)); ev.dataTransfer.effectAllowed = 'copy';
    });
    r.addEventListener('dragover', ev => { if (ev.target.closest('.cs-carril') && [...(ev.dataTransfer?.types || [])].includes('application/x-cs')) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } });
    r.addEventListener('drop', ev => {
      const carril = ev.target.closest('.cs-carril'); if (!carril) return;
      let d; try { d = JSON.parse(ev.dataTransfer.getData('application/x-cs')); } catch { return; }
      ev.preventDefault();
      const donde = { pista: carril.dataset.carril, inicio: imanar(tiempoEn(ev.clientX), [], [0]).t };
      if (d.foto) agregarFoto(d.foto[0], Number(d.foto[1]), donde);
      else if (d.medio) agregarMedioExistente(d.medio, donde);
      else if (d.musica != null) agregarMusica(d.musica, donde);
      else if (d.texto) { const x = PLANTILLAS_TEXTO[d.texto]; if (x) agregar({ tipo: 'texto', dur: 3, nombre: x.nombre, texto: { ...x.texto }, t: { ...(x.t || {}) } }, donde); }
    });
    r.addEventListener('wheel', ev => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      if (ev.target.closest('#csScroll')) { ev.preventDefault(); ponerZoom(CS.zoom * (ev.deltaY < 0 ? 1.15 : 1 / 1.15)); }
      else if (ev.target.closest('#csMonitor')) {
        ev.preventDefault(); if (CS.tRueda && Date.now() - CS.tRueda < 120) return; CS.tRueda = Date.now();
        const L = ZOOMS.slice(1), w = ($('#csLienzo')?.clientWidth || 1) / CS.P.w;
        const actual = CS.zoomMon === 'ajustar' ? w : CS.zoomMon;
        const z = ev.deltaY < 0 ? L.find(x => x > actual + 1e-3) : [...L].reverse().find(x => x < actual - 1e-3);
        ponerZoomMonitor(z ?? (ev.deltaY < 0 ? L[L.length - 1] : 'ajustar'));
      }
    }, { passive: false });
    r.addEventListener('dblclick', ev => { const c = ev.target.closest('.cs-clip'); if (c) { CS.sel = [c.dataset.clip]; if (CS.movil) ACC.vistaMovil('editar'); pintarInspector(); } });
    document.addEventListener('keydown', teclas);
  }
  // Editor de curvas: arrastrar una asa convierte la curva en Bézier personalizada
  function alPresionarAsa(ev) {
    const c = seleccionado(), svg = $('#csCurva'); if (!c?.kf || !svg) return;
    ev.preventDefault();
    const n = Number(ev.target.dataset.asa), tl = tLocal(c);
    const k = Object.values(c.kf).map(l => l.find(x => Math.abs(x.t - tl) < 0.0005)).find(Boolean); if (!k) return;
    const b0 = k.curva === 'bezier' ? [...k.b] : [...(M.CURVAS[k.curva]?.b || [0.33, 0.33, 0.67, 0.67])];
    const antes = JSON.stringify(CS.P), vb = svg.viewBox.baseVal, r = svg.getBoundingClientRect();
    const mover = e => {
      const X = (e.clientX - r.left) / r.width * vb.width, Y = (e.clientY - r.top) / r.height * vb.height;
      const x = M.lim((X - 10) / (vb.width - 20), 0, 1), y = M.lim(CURVA_Y[0] + (vb.height - 10 - Y) / (vb.height - 20) * (CURVA_Y[1] - CURVA_Y[0]), -1, 2);
      const b = [...b0]; b[n === 1 ? 0 : 2] = Math.round(x * 100) / 100; b[n === 1 ? 1 : 3] = Math.round(y * 100) / 100;
      M.curvaKf(CS.P, c.id, tl, 'bezier', b);
      const nk = Object.values(M.clip(CS.P, c.id).kf).map(l => l.find(x => Math.abs(x.t - tl) < 0.0005)).find(Boolean);
      svg.outerHTML = editorCurva(nk);
      dibujar();
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
      if (JSON.stringify(CS.P) === antes) return;
      CS.hist.guardar(JSON.parse(antes), 'Curva del keyframe');
      CS.sucio = true; CsProyectos.autoguardar(CS.P, { nube: CS.guardadoNube }); pintarInspector(); pintarBarra();
    };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  }
  function alPresionarSeparador(ev) {
    const s = ev.target.closest('[data-sep]'), lado = s.dataset.sep, L = CS.layout, x0 = ev.clientX, y0 = ev.clientY, v0 = { ...L };
    ev.preventDefault();
    const raiz = $('#csRaiz');
    const mover = e => {
      if (lado === 'izq') L.izq = M.lim(v0.izq + e.clientX - x0, 200, 560);
      if (lado === 'der') L.der = M.lim(v0.der - (e.clientX - x0), 240, 560);
      if (lado === 'abajo') L.abajo = M.lim(v0.abajo - (e.clientY - y0), 140, window.innerHeight - 260);
      raiz.style.setProperty('--cs-izq', (L.izqOculto ? 0 : L.izq) + 'px'); raiz.style.setProperty('--cs-der', (L.derOculto ? 0 : L.der) + 'px'); raiz.style.setProperty('--cs-abajo', L.abajo + 'px');
    };
    const soltar = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); guardarPref('layout', L); ajustarLienzo(); dibujar(); };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar);
  }
  function teclas(ev) {
    if (!CS.abierto || $('#csRaiz')?.hidden) return;
    const escribiendo = ev.target.closest?.('input, textarea, select, [contenteditable]');
    const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if (mod && k === 's') { ev.preventDefault(); return guardar(); }
    if (escribiendo) return;
    if (!$('#csModal').hidden) { if (ev.key === 'Escape') ACC.cerrarModal(); return; }
    const hecho = () => ev.preventDefault();
    if (mod && k === 'z' && !ev.shiftKey) { hecho(); return deshacer(); }
    if ((mod && k === 'z' && ev.shiftKey) || (mod && k === 'y')) { hecho(); return rehacer(); }
    if (mod && k === 'd') { hecho(); return ACC.duplicar(); }
    if (mod && k === 'k') { hecho(); return ACC.dividir(); }
    if (mod) return;
    if (ev.key === ' ') { hecho(); return play(); }
    if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && ev.altKey) { hecho(); return ACC.kfIr(ev.key === 'ArrowLeft' ? -1 : 1); }
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { hecho(); const d = ev.key === 'ArrowLeft' ? -1 : 1; return irA(ev.shiftKey ? CS.t + d : M.cuadro(CS.t, CS.P.fps) + d / CS.P.fps); }
    if (ev.key === 'Home') { hecho(); return irA(0); }
    if (ev.key === 'End') { hecho(); return irA(M.duracion(CS.P)); }
    if (ev.key === 'Delete' || ev.key === 'Backspace') { hecho(); return ev.shiftKey ? ACC.borrarCerrar() : ACC.borrar(); }
    if (ev.key === 'Escape') { CS.sel = []; cerrarMenu(); pintarLinea(); pintarInspector(); pintarHerr(); dibujar(); return; }
    if (k === 'v') return ACC.herramienta('seleccion');
    if (k === 'c') return ACC.herramienta('corte');
    if (k === 'y') return ACC.herramienta('slip');
    if (k === 'u') return ACC.herramienta('slide');
    if (k === 'k') { hecho(); return ACC.kfTodos(); }
    if (k === 's') { hecho(); return ACC.dividir(); }
    if (k === 'n') return ACC.iman();
    if (k === 'i') return ACC.marca('entrada');
    if (k === 'o') return ACC.marca('salida');
    if (ev.key === '+' || ev.key === '=') return ACC.zoom(1);
    if (ev.key === '-') return ACC.zoom(-1);
  }

  return { abrir, cerrar, estado: () => CS, cambio, deshacer, rehacer, irA, play, parar, dibujar, ACC };
})();
