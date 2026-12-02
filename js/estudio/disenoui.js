// ─────────────────────────────────────────────────────────────
//  js/estudio/disenoui.js — v62: Creative Studio · Modo Diseño (interfaz)
//
//  Editor por capas para posts y stories de venta, con el inventario y el
//  kit de marca adentro. Se abre desde la barra del Creative Studio
//  (Video | Diseño) y se descarga solo cuando alguien lo abre
//  (js/dist/creativodiseno.js).
//
//    Izquierda: Plantillas · Prendas · Elementos · Texto
//    Centro:    mesa de trabajo (formatos 4:5, 9:16, 1:1 y medida libre)
//    Derecha:   inspector de la capa y lista de capas
//  En celular (≤ 760 px) la mesa queda arriba y las secciones abajo.
//
//  Flujo rápido: Nuevo → plantilla → prenda(s) → formatos → Crear.
//  Todo cambio pasa por cambio(): deshacer, autoguardado y repintado.
// ─────────────────────────────────────────────────────────────
const CsDisenoUI = (() => {
  const D = CsDiseno, K = CsMarca, MO = CsDisenoMotor, PL = CsPlantillas;
  const S = {
    d: null, hist: new D.Historial(150), sel: [], tab: 'plantillas', vista: 'mesa', buscar: '', zoom: 'ajustar',
    movil: false, abierto: false, todos: true, acento: null, guias: [], exp: null, nube: false, sucio: false, asistente: null,
  };
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const aviso = (m, tipo) => { if (typeof toast === 'function') toast(m, tipo); else console.log(m); };
  const L = () => D.actual(S.d);
  const capaSel = () => S.sel.length === 1 ? D.buscar(S.d, S.sel[0]) : null;
  const mini = u => /^https:\/\/res\.cloudinary\.com\//.test(u || '') ? u.replace('/image/upload/', '/image/upload/c_fill,w_120,h_150,q_auto,f_jpg/') : '';
  const servidor = (op, datos) => typeof igApi === 'function' ? igApi(op, datos) : Promise.reject(new Error('Inicia sesión en el panel para guardar en el servidor.'));
  let prendasCache = null;
  // Contexto para resolver los campos ligados y el color de la prenda
  function ctx() {
    if (!prendasCache) prendasCache = D.prendasDe(S.d);
    const drop = S.d.dropId ? K.drops().find(x => String(x.id) === S.d.dropId) || null : null;
    return { prendas: prendasCache, kit: K.kit(), drop, acento: S.acento, medio: S.d.formato === '9:16' ? 'historia' : 'post' };
  }
  function calcularAcento() {
    const p = (prendasCache || [])[0], u = p?.imagenes?.find(Boolean);
    if (!u) { S.acento = null; return; }
    const r = MO.lista(MO.urlDeFoto({ prenda: 0, i: 0 }, ctx()));
    if (r) S.acento = K.colorPrenda(r.img);
  }

  // ── Cambios con deshacer ──────────────────────────────────
  function cambio(etiqueta, fn, { repintar = true, propagar = null } = {}) {
    const antes = JSON.stringify(S.d);
    S.hist.guardar(S.d, etiqueta);
    try { fn(S.d); S.d = D.normalizar(S.d); }
    catch (e) { S.d = JSON.parse(antes); S.hist.atras.pop(); aviso(e.usuario ? e.message : 'No se pudo: ' + (e.message || e), 'error'); pintar(); return false; }
    if (JSON.stringify(S.d) === antes) { S.hist.atras.pop(); return false; }
    S.sel = S.sel.filter(id => D.buscar(S.d, id));
    prendasCache = null; S.sucio = true; autoguardar();
    if (repintar) pintar(); else { dibujar(); pintarBarra(); }
    return true;
  }
  function deshacer() { const r = S.hist.deshacer(S.d); if (!r) return; S.d = D.normalizar(r.d); prendasCache = null; S.sel = S.sel.filter(id => D.buscar(S.d, id)); autoguardar(); pintar(); aviso('Deshecho: ' + (r.etiqueta || 'cambio')); }
  function rehacer() { const r = S.hist.rehacer(S.d); if (!r) return; S.d = D.normalizar(r.d); prendasCache = null; S.sel = S.sel.filter(id => D.buscar(S.d, id)); autoguardar(); pintar(); aviso('Rehecho: ' + (r.etiqueta || 'cambio')); }

  // ── Guardado ──────────────────────────────────────────────
  let tLocal = null, tNube = null;
  function autoguardar() {
    clearTimeout(tLocal);
    tLocal = setTimeout(() => { try { localStorage.setItem('cd-doc', JSON.stringify(S.d)); } catch {} }, 300);
    if (S.nube) { clearTimeout(tNube); tNube = setTimeout(() => guardar({ silencioso: true }), 5000); }
  }
  async function guardar({ silencioso = false } = {}) {
    if (!S.d) return;
    if (!S.d.nombre.trim()) S.d.nombre = 'Diseño ' + new Date().toLocaleDateString('es-MX');
    try {
      await servidor('ig-reel-proyecto', { tipo: 'diseno', id: S.d.id, nombre: S.d.nombre, datos: S.d });
      S.nube = true; S.sucio = false; pintarBarra();
      if (!silencioso) aviso('Diseño guardado', 'ok');
    } catch (e) { if (!silencioso) aviso(e.message || 'No se pudo guardar.', 'error'); }
  }
  async function listaNube() {
    const r = await servidor('ig-reel-proyectos');
    return (r.diseno || []).filter(x => x?.v === 1 && x.tipo === 'diseno');
  }

  // ── Abrir y cerrar ────────────────────────────────────────
  async function abrir({ doc = null } = {}) {
    if (!$('#cdRaiz')) {
      const r = document.createElement('div'); r.id = 'cdRaiz'; r.className = 'cs cd'; r.setAttribute('role', 'application'); r.setAttribute('aria-label', 'STMPYS Creative Studio · Diseño');
      document.body.appendChild(r);
      conectar(r);
    }
    $('#cdRaiz').hidden = false; S.abierto = true;
    document.documentElement.classList.add('cs-abierto');
    const mq = matchMedia('(max-width: 760px)');
    S.movil = mq.matches;
    if (!S.mq) { S.mq = mq; mq.addEventListener?.('change', e => { S.movil = e.matches; esqueleto(); }); }
    MO.alCargar = () => { if (!S.acento) calcularAcento(); pedirDibujo(); };
    if (doc) ponerDoc(doc);
    else if (!S.d) {
      let guardado = null;
      try { guardado = JSON.parse(localStorage.getItem('cd-doc')); } catch {}
      if (guardado?.tipo === 'diseno') { try { ponerDoc(guardado); } catch {} }
    }
    esqueleto();
    K.fuentesListas().then(pedirDibujo);
    if (!S.d) abrirAsistente();
  }
  function ponerDoc(doc, { nube = false } = {}) {
    S.d = D.normalizar(doc); S.hist.limpiar(); S.sel = []; prendasCache = null; S.acento = null; S.nube = nube; S.sucio = false;
    calcularAcento();
  }
  function cerrar() {
    const r = $('#cdRaiz'); if (r) r.hidden = true;
    S.abierto = false; document.documentElement.classList.remove('cs-abierto');
  }
  function aVideo() {
    cerrar();
    if (typeof csAbrir === 'function') csAbrir(); else if (typeof CsUI !== 'undefined') CsUI.abrir();
  }

  // ── Esqueleto ─────────────────────────────────────────────
  function esqueleto() {
    const r = $('#cdRaiz'); if (!r) return;
    r.dataset.movil = S.movil ? '1' : '';
    r.dataset.vista = S.vista;
    r.innerHTML = `
      <header class="cs-barra" id="cdBarra"></header>
      <div class="cd-cuerpo">
        <aside class="cd-izq" id="cdIzq" aria-label="Plantillas, prendas y elementos"></aside>
        <main class="cd-centro">
          <div class="cd-formatos" id="cdFormatos"></div>
          <div class="cd-mesa" id="cdMesa"><div class="cd-hoja" id="cdHoja"><canvas id="cdLienzo" aria-label="Diseño"></canvas><canvas id="cdSel" class="cd-sel"></canvas></div></div>
          <div class="cd-avisos" id="cdAvisos"></div>
        </main>
        <aside class="cd-der" id="cdDer" aria-label="Inspector y capas"></aside>
      </div>
      ${S.movil ? `<nav class="cs-tabs cd-tabs" id="cdTabs">${[['mesa', 'Diseño'], ['plantillas', 'Plantillas'], ['prendas', 'Prendas'], ['elementos', 'Elementos'], ['editar', 'Editar']].map(([k, n]) => `<button data-a="vistaMovil" data-v="${k}" class="${S.vista === k ? 'on' : ''}">${n}</button>`).join('')}</nav>` : ''}
      <div class="cs-modal" id="cdModal" hidden></div>`;
    if (!S.ro) S.ro = new ResizeObserver(() => { ajustar(); dibujar(); });
    S.ro.disconnect(); S.ro.observe($('#cdMesa'));
    pintar();
  }
  function pintar() { pintarBarra(); pintarIzq(); pintarDer(); pintarFormatos(); pintarAvisos(); ajustar(); dibujar(); }

  // ── Barra ─────────────────────────────────────────────────
  function pintarBarra() {
    const b = $('#cdBarra'); if (!b) return;
    b.innerHTML = `
      <div class="cs-marca"><b>STMPYS</b><span>Creative Studio</span></div>
      <div class="cd-modos" role="tablist" aria-label="Modo"><button role="tab" aria-selected="false" data-a="aVideo">Video</button><button role="tab" aria-selected="true" class="on">Diseño</button></div>
      ${S.d ? `<input class="cs-nombre" id="cdNombre" value="${esc(S.d.nombre)}" placeholder="Nombre del diseño" maxlength="80" aria-label="Nombre del diseño">` : '<span class="cd-vacio-nombre">Sin diseño abierto</span>'}
      <div class="cs-barra-acc">
        <button data-a="deshacer" ${S.hist.puedeDeshacer ? '' : 'disabled'} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">↶</button>
        <button data-a="rehacer" ${S.hist.puedeRehacer ? '' : 'disabled'} title="Rehacer (Ctrl+Shift+Z)" aria-label="Rehacer">↷</button>
        <button data-a="nuevo" title="Crear un diseño desde una plantilla">Nuevo</button>
        <button data-a="biblioteca" title="Tus diseños guardados">Diseños</button>
        <button data-a="guardar" ${S.d ? '' : 'disabled'} title="Guardar en el servidor (Ctrl+S)">${S.nube && !S.sucio ? 'Guardado' : 'Guardar'}</button>
        <button class="cs-pri" data-a="exportar" ${S.d ? '' : 'disabled'} title="Descargar o publicar">Exportar</button>
        <button data-a="cerrar" title="Volver al panel" aria-label="Cerrar">✕</button>
      </div>`;
  }

  // ── Panel izquierdo ───────────────────────────────────────
  function pintarIzq() {
    const el = $('#cdIzq'); if (!el) return;
    if (S.movil && !['plantillas', 'prendas', 'elementos'].includes(S.vista)) { el.innerHTML = ''; return; }
    const tab = S.movil ? S.vista : S.tab;
    const tabs = [['plantillas', 'Plantillas'], ['prendas', 'Prendas'], ['elementos', 'Elementos']];
    el.innerHTML = `${S.movil ? '' : `<div class="cs-tabs-sup" role="tablist">${tabs.map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" data-a="tab" data-v="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`}
      <div class="cd-izq-cuerpo">${tab === 'plantillas' ? izqPlantillas() : tab === 'prendas' ? izqPrendas() : izqElementos()}</div>`;
  }
  function izqPlantillas() {
    const inv = K.inventario();
    return `<p class="cs-nota">Cada plantilla tiene un objetivo de venta. Se llena con los datos reales de tus prendas.</p>
      <div class="cd-plantillas">${PL.PLANTILLAS.map(p => { const st = PL.estado(p, inv); return `<button class="cd-pl ${st.ok ? '' : 'no'}" data-a="usarPlantilla" data-v="${p.id}" ${st.ok ? '' : 'aria-disabled="true"'} title="${esc(st.ok ? p.orden : st.motivo)}">
        <b>${esc(p.nombre)}</b><small>${esc(p.objetivo)}</small>${st.ok ? '' : `<em>${esc(st.motivo)}</em>`}</button>`; }).join('')}</div>`;
  }
  function izqPrendas() {
    const q = S.buscar.trim().toLowerCase();
    const lista = K.inventario().filter(p => !p.vendido && (p.imagenes || []).some(Boolean) && (!q || `${p.nombre} ${p.marca || ''} ${p.talla || ''}`.toLowerCase().includes(q))).slice(0, 80);
    const enDoc = S.d ? S.d.prendas : [];
    return `<input class="cs-in" id="cdBuscar" type="search" placeholder="Buscar prenda, marca o talla" value="${esc(S.buscar)}" aria-label="Buscar en el inventario">
      <p class="cs-nota">${S.d ? 'Toca una foto para agregarla al diseño. "Usar" cambia la prenda del diseño y sus datos se actualizan solos.' : 'Crea un diseño primero (Nuevo) o elige una plantilla.'}</p>
      <div class="cs-prendas">${lista.map(p => `<div class="cs-prenda ${enDoc.includes(String(p.id)) ? 'en' : ''}">
        <div class="cs-prenda-fotos">${(p.imagenes || []).slice(0, 6).map((u, i) => u && mini(u) ? `<button class="cs-mini" data-a="agregarFoto" data-p="${esc(p.id)}" data-i="${i}" ${S.d ? '' : 'disabled'} title="Agregar foto ${i + 1}"><img loading="lazy" alt="" src="${esc(mini(u))}"></button>` : '').join('')}</div>
        <div class="cs-prenda-txt"><b>${esc(p.nombre)}</b><small>${esc([p.marca, p.talla ? 'Talla ' + p.talla : '', K.selloEstado(p.estado), K.precio(p)].filter(Boolean).join(' · '))}${p.apartada ? ' · Apartada' : ''}</small></div>
        ${S.d ? `<div class="cs-prenda-acc"><button data-a="usarPrenda" data-p="${esc(p.id)}" title="Poner esta prenda en lugar de la actual">Usar</button><button data-a="agregarDatos" data-p="${esc(p.id)}" title="Texto ligado: nombre, talla y precio">+ Datos</button></div>` : ''}
      </div>`).join('') || '<p class="cs-nota">No hay prendas disponibles con foto que coincidan.</p>'}</div>`;
  }
  const ELEMENTOS = [
    ['Sellos', [['selloEstado', 'Estado (circular)'], ['selloEstadoRecto', 'Estado (recto)'], ['sello1de1', '1 de 1'], ['selloApartada', 'Apartada']]],
    ['Etiquetas', [['badgePrecio', 'Precio'], ['badgeAntes', 'Precio antes (tachado)'], ['badgeTalla', 'Talla'], ['badgeNuevo', 'Nuevo ingreso'], ['badgeDrop', 'Drop']]],
    ['QR', [['qrTienda', 'A la tienda'], ['qrPrenda', 'A la prenda']]],
    ['Logo', [['logoBlanco', 'Blanco'], ['logoNegro', 'Negro']]],
    ['Formas', [['rect', 'Rectángulo'], ['circulo', 'Círculo'], ['linea', 'Línea'], ['marco', 'Marco']]],
    ['Texto', Object.entries(K.ESTILOS).map(([k, e]) => ['texto:' + k, e.nombre])],
  ];
  function izqElementos() {
    const p = ctx2().prendas?.[0];
    const frases = p ? K.frases(p) : [];
    return `${ELEMENTOS.map(([t, l]) => `<div class="cs-sub">${t}</div><div class="cd-elem">${l.map(([k, n]) => `<button data-a="elemento" data-v="${k}" ${S.d ? '' : 'disabled'}>${esc(n)}</button>`).join('')}</div>`).join('')}
      <div class="cs-sub">Frases verdaderas${p ? ` · ${esc(p.nombre)}` : ''}</div>
      ${frases.length ? `<div class="cd-elem">${frases.map(f => `<button data-a="frase" data-v="${esc(f.texto)}" title="${esc(f.motivo)}">${esc(f.texto)}</button>`).join('')}</div>` : '<p class="cs-nota">Aparecen al tener una prenda en el diseño. Solo se ofrecen las que son verdad (disponible, apartada, precio anterior guardado, drop con fecha).</p>'}`;
  }
  const ctx2 = () => S.d ? ctx() : { prendas: [] };

  // ── Elementos nuevos ──────────────────────────────────────
  function centro(w, h) { const l = L(); return { x: Math.round((l.w - w) / 2), y: Math.round((l.h - h) / 2), w, h }; }
  function nuevoElemento(k) {
    const l = L(), s = Math.min(l.w, l.h) / 1080, pal = PL.paleta(S.d.variante, S.acento), R = Math.round;
    const pr = capaSel()?.prenda ?? 0;
    const m = {
      selloEstado: { tipo: 'sello', nombre: 'Sello de estado', ...centro(R(200 * s), R(200 * s)), texto: '{sello}', estilo: 'circular', color: pal.sello, fondo: pal.selloFondo, prenda: pr },
      selloEstadoRecto: { tipo: 'sello', nombre: 'Sello de estado', ...centro(R(340 * s), R(110 * s)), texto: '{sello}', estilo: 'recta', color: pal.sello, fondo: pal.selloFondo, prenda: pr },
      sello1de1: { tipo: 'sello', nombre: 'Sello 1 de 1', ...centro(R(190 * s), R(190 * s)), texto: '1 de 1', estilo: 'circular', color: pal.sello, fondo: pal.selloFondo },
      selloApartada: { tipo: 'sello', nombre: 'Sello Apartada', ...centro(R(330 * s), R(110 * s)), texto: 'Apartada', estilo: 'recta', color: pal.sello, fondo: pal.selloFondo },
      badgePrecio: { tipo: 'badge', nombre: 'Precio', ...centro(R(240 * s), R(76 * s)), texto: '{precio}', letra: 'precio', fondo: pal.boton, color: pal.botonTinta, radio: 999, prenda: pr },
      badgeAntes: { tipo: 'badge', nombre: 'Precio antes', ...centro(R(200 * s), R(56 * s)), texto: '{antes}', letra: 'dato', fondo: '', color: pal.suave, tachado: true, prenda: pr },
      badgeTalla: { tipo: 'badge', nombre: 'Talla', ...centro(R(200 * s), R(60 * s)), texto: 'Talla {talla}', letra: 'etiqueta', fondo: pal.badge, color: pal.badgeTinta, radio: 999, prenda: pr },
      badgeNuevo: { tipo: 'badge', nombre: 'Nuevo ingreso', ...centro(R(300 * s), R(60 * s)), texto: 'Nuevo ingreso', letra: 'etiqueta', fondo: pal.boton, color: pal.botonTinta, radio: 999 },
      badgeDrop: { tipo: 'badge', nombre: 'Drop', ...centro(R(420 * s), R(64 * s)), texto: K.dropProximo() ? `Drop · ${K.fechaDrop(K.dropProximo().fecha)}` : 'Drop', letra: 'etiqueta', fondo: pal.boton, color: pal.botonTinta, radio: 999 },
      qrTienda: { tipo: 'qr', nombre: 'QR a la tienda', ...centro(R(260 * s), R(306 * s)), destino: 'tienda', leyenda: 'Escanéame', color: 'negro', fondo: 'blancoRoto' },
      qrPrenda: { tipo: 'qr', nombre: 'QR a la prenda', ...centro(R(260 * s), R(306 * s)), destino: 'prenda', prenda: pr, leyenda: 'Apártala aquí', color: 'negro', fondo: 'blancoRoto' },
      logoBlanco: { tipo: 'logo', nombre: 'Logo', ...centro(R(260 * s), R(181 * s)), variante: 'blanco' },
      logoNegro: { tipo: 'logo', nombre: 'Logo', ...centro(R(260 * s), R(181 * s)), variante: 'negro' },
      rect: { tipo: 'forma', nombre: 'Rectángulo', ...centro(R(420 * s), R(260 * s)), figura: 'rect', relleno: 'carbon', radio: R(12 * s) },
      circulo: { tipo: 'forma', nombre: 'Círculo', ...centro(R(260 * s), R(260 * s)), figura: 'circulo', relleno: 'crema' },
      linea: { tipo: 'forma', nombre: 'Línea', ...centro(R(600 * s), R(6 * s)), figura: 'linea', relleno: 'arena', grosor: R(3 * s) },
      marco: { tipo: 'forma', nombre: 'Marco', ...centro(l.w - R(80 * s), l.h - R(80 * s)), figura: 'marco', relleno: '', borde: 'arena', grosor: R(3 * s) },
    };
    if (k.startsWith('texto:')) {
      const e = k.slice(6), alto = { titulo: 110, nombre: 130, precio: 80, dato: 46, frase: 50, etiqueta: 34, pie: 36 }[e] || 50;
      const ejemplo = { titulo: 'Nuevos ingresos', nombre: '{nombre}', precio: '{precio}', dato: '{marca} · Talla {talla} · {sello}', frase: 'Apártala antes que alguien más', etiqueta: 'Nuevo ingreso', pie: '{contacto}' }[e];
      return { tipo: 'texto', nombre: K.ESTILOS[e].nombre, ...centro(l.w - R(140 * s), R(alto * s)), texto: ejemplo, estilo: e, color: e === 'precio' ? pal.acento : e === 'dato' || e === 'pie' || e === 'etiqueta' ? pal.suave : pal.tinta, prenda: pr };
    }
    return m[k] || null;
  }
  function agregar(c, etiqueta) {
    let id = null;
    // Si ya hay algo en el mismo lugar, la nueva capa se corre un poco para que se vea
    for (let k = 0; k < 12 && L().capas.some(o => Math.abs(o.x - c.x) < 4 && Math.abs(o.y - c.y) < 4); k++) { c.x += 32; c.y += 32; }
    cambio(etiqueta || 'Agregar ' + (D.TIPOS[c.tipo] || 'capa').toLowerCase(), d => { id = D.agregar(d, c).id; });
    if (id) { S.sel = [id]; pintar(); if (S.movil) { S.vista = 'mesa'; esqueleto(); } }
  }
  // Pone una prenda en el diseño (o la cambia) y devuelve su posición
  function indicePrenda(d, id, reemplazar = null) {
    id = String(id);
    let i = d.prendas.indexOf(id);
    if (i >= 0) return i;
    if (reemplazar != null) { d.prendas[reemplazar] = id; return reemplazar; }
    if (d.prendas.length >= D.MAX_PRENDAS) throw Object.assign(new Error(`Un diseño usa hasta ${D.MAX_PRENDAS} prendas.`), { usuario: true });
    d.prendas.push(id); return d.prendas.length - 1;
  }

  // ── Formatos ──────────────────────────────────────────────
  function pintarFormatos() {
    const el = $('#cdFormatos'); if (!el) return;
    if (!S.d) { el.innerHTML = ''; return; }
    const faltan = D.ORDEN.filter(f => !S.d.lienzos[f]);
    el.innerHTML = `${Object.entries(S.d.lienzos).map(([f, l]) => `<button class="${f === S.d.formato ? 'on' : ''}" data-a="formato" data-v="${esc(f)}" title="${esc(D.FORMATOS[f]?.para || 'Medida libre')}">${esc(D.FORMATOS[f]?.nombre || `${l.w}×${l.h}`)}</button>`).join('')}
      <select id="cdAgregarFormato" aria-label="Agregar formato"><option value="">+ Formato</option>${faltan.map(f => `<option value="${f}">${esc(D.FORMATOS[f].nombre)}</option>`).join('')}<option value="libre">Medida libre…</option></select>
      <span class="cd-esp"></span>
      <button data-a="restablecer" title="Vuelve a acomodar este formato con la plantilla (conserva tus textos)">Restablecer acomodo</button>
      <select id="cdZoom" aria-label="Zoom">${[['ajustar', 'Ajustar'], [0.25, '25 %'], [0.5, '50 %'], [1, '100 %']].map(([v, n]) => `<option value="${v}" ${String(S.zoom) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  }
  function pintarAvisos() {
    const el = $('#cdAvisos'); if (!el) return;
    if (!S.d) { el.innerHTML = `<div class="cd-inicio"><h2>Diseño de posts y stories</h2><p>Elige una plantilla, la prenda y los formatos: en un minuto tienes el post listo para publicar.</p><button class="cs-btn cs-pri" data-a="nuevo">Crear diseño</button></div>`; return; }
    const l = D.avisos(S.d, ctx().prendas);
    el.innerHTML = l.map(t => `<div class="cs-aviso">${esc(t)}</div>`).join('');
  }

  // ── Mesa de trabajo ───────────────────────────────────────
  const V = { e: 1, dpr: 1 };
  function ajustar() {
    const mesa = $('#cdMesa'), cv = $('#cdLienzo'), sel = $('#cdSel'), hoja = $('#cdHoja');
    if (!mesa || !cv) return;
    if (!S.d) { hoja.hidden = true; return; }
    hoja.hidden = false;
    const l = L(), pad = S.movil ? 12 : 28;
    const disp = { w: Math.max(50, mesa.clientWidth - pad * 2), h: Math.max(50, mesa.clientHeight - pad * 2) };
    V.e = S.zoom === 'ajustar' ? Math.min(disp.w / l.w, disp.h / l.h) : Number(S.zoom);
    V.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(l.w * V.e), h = Math.round(l.h * V.e);
    for (const c of [cv, sel]) { c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * V.dpr); c.height = Math.round(h * V.dpr); }
    hoja.style.width = w + 'px'; hoja.style.height = h + 'px';
    mesa.dataset.zoom = S.zoom === 'ajustar' ? '' : '1';
  }
  let rafId = 0;
  function pedirDibujo() { if (rafId) return; rafId = requestAnimationFrame(() => { rafId = 0; dibujar(); }); }
  function dibujar() {
    const cv = $('#cdLienzo'); if (!cv || !S.d) return;
    const g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    S.estados = MO.dibujar(g, L(), ctx(), { escala: V.e * V.dpr, editor: true });
    dibujarSeleccion();
  }
  function esquinas(c) {
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2, a = (c.rot || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    const p = (x, y) => ({ x: cx + x * co - y * si, y: cy + x * si + y * co });
    return { p, cx, cy, co, si };
  }
  const MANIJAS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const POS = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
  function dibujarSeleccion() {
    const cv = $('#cdSel'); if (!cv) return;
    const g = cv.getContext('2d'), k = V.e * V.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const l = L();
    // Zonas que tapa Instagram en Stories
    if (S.d.formato === '9:16') {
      g.fillStyle = 'rgba(77,163,255,.08)'; g.fillRect(0, 0, cv.width, l.h * 0.12 * k); g.fillRect(0, l.h * 0.83 * k, cv.width, cv.height);
      g.strokeStyle = 'rgba(77,163,255,.5)'; g.setLineDash([6, 6]); g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, l.h * 0.12 * k); g.lineTo(cv.width, l.h * 0.12 * k); g.moveTo(0, l.h * 0.83 * k); g.lineTo(cv.width, l.h * 0.83 * k); g.stroke(); g.setLineDash([]);
    }
    g.strokeStyle = '#ff4fd8'; g.lineWidth = 1;
    for (const gu of S.guias) { g.beginPath(); if (gu.x != null) { g.moveTo(gu.x * k, 0); g.lineTo(gu.x * k, cv.height); } else { g.moveTo(0, gu.y * k); g.lineTo(cv.width, gu.y * k); } g.stroke(); }
    const r = (S.movil ? 9 : 6) * V.dpr;
    for (const id of S.sel) {
      const c = D.buscar(S.d, id); if (!c) continue;
      const q = esquinas(c), hw = c.w / 2, hh = c.h / 2;
      const pts = [q.p(-hw, -hh), q.p(hw, -hh), q.p(hw, hh), q.p(-hw, hh)];
      g.strokeStyle = c.bloqueada ? '#f5c542' : '#4da3ff'; g.lineWidth = 1.5 * V.dpr;
      g.beginPath(); pts.forEach((pt, i) => i ? g.lineTo(pt.x * k, pt.y * k) : g.moveTo(pt.x * k, pt.y * k)); g.closePath(); g.stroke();
      if (S.sel.length !== 1 || c.bloqueada) continue;
      g.fillStyle = '#fff';
      for (const m of MANIJAS) { const [a, b] = POS[m], pt = q.p(a * hw, b * hh); g.beginPath(); g.rect(pt.x * k - r, pt.y * k - r, r * 2, r * 2); g.fill(); g.stroke(); }
      const rt = q.p(0, -hh - 36 / V.e);
      const tp = q.p(0, -hh);
      g.beginPath(); g.moveTo(tp.x * k, tp.y * k); g.lineTo(rt.x * k, rt.y * k); g.stroke();
      g.beginPath(); g.arc(rt.x * k, rt.y * k, r, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  // Punto de la pantalla → coordenadas del lienzo
  function punto(ev) { const b = $('#cdSel').getBoundingClientRect(); return { x: (ev.clientX - b.left) / V.e, y: (ev.clientY - b.top) / V.e }; }
  function local(c, pt) { const q = esquinas(c), dx = pt.x - q.cx, dy = pt.y - q.cy; return { x: dx * q.co + dy * q.si, y: -dx * q.si + dy * q.co }; }
  function capaEn(pt) {
    const cs = L().capas;
    for (let i = cs.length - 1; i >= 0; i--) {
      const c = cs[i]; if (c.oculta) continue;
      const p = local(c, pt);
      if (Math.abs(p.x) <= c.w / 2 && Math.abs(p.y) <= c.h / 2) return c;
    }
    return null;
  }
  function manijaEn(pt) {
    const c = capaSel(); if (!c || c.bloqueada) return null;
    const p = local(c, pt), tol = (S.movil ? 18 : 10) / V.e, hw = c.w / 2, hh = c.h / 2;
    if (Math.hypot(p.x, p.y + hh + 36 / V.e) <= tol) return 'rot';
    for (const m of MANIJAS) { const [a, b] = POS[m]; if (Math.abs(p.x - a * hw) <= tol && Math.abs(p.y - b * hh) <= tol) return m; }
    return null;
  }
  // Imán: bordes y centros del lienzo y de las otras capas
  function imantar(c, ignorar) {
    S.guias = [];
    if (c.rot) return;
    const l = L(), tol = 7 / V.e;
    const xs = [0, l.w / 2, l.w], ys = [0, l.h / 2, l.h];
    for (const o of l.capas) if (!ignorar.includes(o.id) && !o.oculta && !o.rot) { xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); }
    const mejor = (vals, objetivos) => { let b = null; for (const [i, v] of vals.entries()) for (const o of objetivos) { const d = o - v; if (Math.abs(d) <= tol && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, o, i }; } return b; };
    const bx = mejor([c.x, c.x + c.w / 2, c.x + c.w], xs), by = mejor([c.y, c.y + c.h / 2, c.y + c.h], ys);
    if (bx) { c.x = Math.round(c.x + bx.d); S.guias.push({ x: bx.o }); }
    if (by) { c.y = Math.round(c.y + by.d); S.guias.push({ y: by.o }); }
  }
  function alPresionar(ev) {
    if (!S.d || ev.button > 0) return;
    const pt = punto(ev);
    const m = manijaEn(pt);
    let c = m ? capaSel() : capaEn(pt);
    if (!m) {
      if (!c) { S.sel = []; pintarDer(); dibujarSeleccion(); return; }
      if (ev.shiftKey || ev.metaKey || ev.ctrlKey) { S.sel = S.sel.includes(c.id) ? S.sel.filter(x => x !== c.id) : [...S.sel, c.id]; pintarDer(); dibujarSeleccion(); return; }
      if (!S.sel.includes(c.id)) { S.sel = [c.id]; pintarDer(); }
      dibujarSeleccion();
    }
    const movibles = S.sel.map(id => D.buscar(S.d, id)).filter(x => x && !x.bloqueada);
    if (!movibles.length) return;
    ev.preventDefault();
    const sel = $('#cdSel'); sel.setPointerCapture?.(ev.pointerId);
    const origen = JSON.parse(JSON.stringify(S.d)), orig = movibles.map(x => ({ ...x }));
    let movio = false;
    const mover = e => {
      const p = punto(e), dx = p.x - pt.x, dy = p.y - pt.y;
      if (!movio && Math.hypot(dx, dy) * V.e < 3) return;
      movio = true;
      if (!m) {
        movibles.forEach((x, i) => { x.x = Math.round(orig[i].x + dx); x.y = Math.round(orig[i].y + dy); });
        if (movibles.length === 1 && !e.altKey) imantar(movibles[0], [movibles[0].id]); else S.guias = [];
      } else if (m === 'rot') {
        const x = movibles[0], cx = orig[0].x + orig[0].w / 2, cy = orig[0].y + orig[0].h / 2;
        let a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90;
        if (a > 180) a -= 360;
        if (e.shiftKey) a = Math.round(a / 15) * 15; else for (const s of [-180, -90, 0, 90, 180]) if (Math.abs(a - s) < 3) a = s;
        x.rot = Math.round(a * 10) / 10;
      } else redimensionar(movibles[0], orig[0], m, dx, dy, e.shiftKey);
      dibujar();
    };
    const soltar = () => {
      sel.removeEventListener('pointermove', mover); sel.removeEventListener('pointerup', soltar); sel.removeEventListener('pointercancel', soltar);
      S.guias = [];
      if (!movio) { dibujarSeleccion(); return; }
      const nuevo = S.d; S.d = origen;
      cambio(m === 'rot' ? 'Girar' : m ? 'Cambiar tamaño' : 'Mover', d => { Object.assign(d, nuevo); }, { repintar: false });
      pintarDer();
    };
    sel.addEventListener('pointermove', mover); sel.addEventListener('pointerup', soltar); sel.addEventListener('pointercancel', soltar);
  }
  const PROPORCION = new Set(['sello', 'qr', 'logo']);
  function redimensionar(c, o, m, dx, dy, shift) {
    const a = (o.rot || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    const lx = dx * co + dy * si, ly = -dx * si + dy * co;
    const [sx, sy] = POS[m];
    let w = o.w + sx * lx, h = o.h + sy * ly;
    if ((shift || PROPORCION.has(c.tipo)) && sx && sy) { const f = Math.max(w / o.w, h / o.h); w = o.w * f; h = o.h * f; }
    w = Math.max(8, w); h = Math.max(8, h);
    const ddx = sx ? sx * (w - o.w) / 2 : 0, ddy = sy ? sy * (h - o.h) / 2 : 0;
    const cx = o.x + o.w / 2 + ddx * co - ddy * si, cy = o.y + o.h / 2 + ddx * si + ddy * co;
    c.w = Math.round(w); c.h = Math.round(h); c.x = Math.round(cx - w / 2); c.y = Math.round(cy - h / 2);
  }

  // ── Inspector ─────────────────────────────────────────────
  const COLORES = [...Object.keys(K.COLORES), 'prenda'];
  function muestras(campo, actual, vacio = false) {
    return `<div class="cd-muestras" role="radiogroup">${vacio ? `<button class="cd-m vacio ${actual === '' ? 'on' : ''}" data-a="color" data-campo="${campo}" data-v="" title="Sin color" aria-label="Sin color"></button>` : ''}${COLORES.map(k => `<button class="cd-m ${actual === k ? 'on' : ''}" style="--c:${esc(K.color(k, S.acento))}" data-a="color" data-campo="${campo}" data-v="${k}" title="${esc(K.NOMBRE_COLOR[k])}" aria-label="${esc(K.NOMBRE_COLOR[k])}"></button>`).join('')}</div>`;
  }
  const num = (k, v, n, min, max, paso = 1) => `<label class="cd-num"><span>${n}</span><input type="number" data-campo="${k}" value="${Math.round(v * 100) / 100}" min="${min}" max="${max}" step="${paso}"></label>`;
  const rango = (k, v, n, min, max, paso) => `<label class="cd-rango"><span>${n}</span><input type="range" data-campo="${k}" value="${v}" min="${min}" max="${max}" step="${paso}"></label>`;
  const opciones = (k, v, lista) => `<div class="cd-seg" role="radiogroup">${lista.map(([x, n]) => `<button class="${v === x ? 'on' : ''}" data-a="valor" data-campo="${k}" data-v="${x}">${n}</button>`).join('')}</div>`;
  const check = (k, v, n) => `<label class="cd-check"><input type="checkbox" data-campo="${k}" ${v ? 'checked' : ''}> ${n}</label>`;
  function selectorPrenda(c) {
    if (S.d.prendas.length < 2) return '';
    const ps = ctx().prendas;
    return `<label class="cd-fila"><span>Prenda</span><select data-campo="prenda">${S.d.prendas.map((id, i) => `<option value="${i}" ${c.prenda === i ? 'selected' : ''}>${i + 1}. ${esc(ps[i]?.nombre || 'No encontrada')}</option>`).join('')}</select></label>`;
  }
  function editorTexto(c, etiqueta = 'Texto') {
    const ligado = D.tieneCampos(c.texto);
    return `<div class="cs-sub">${etiqueta}</div>
      <textarea id="cdTexto" rows="3" maxlength="300" data-campo="texto">${esc(c.texto)}</textarea>
      <div class="cd-campos">${['nombre', 'marca', 'talla', 'sello', 'precio', 'antes', 'medidas', 'contacto'].map(k => `<button data-a="campo" data-v="${k}" title="Insertar ${esc(D.CAMPOS[k])}">{${k}}</button>`).join('')}</div>
      <p class="cs-nota">${ligado ? `Ligado al inventario: se ve <b>${esc(D.resolver(c.texto, c.prenda, ctx()) || '(vacío)')}</b>. <button class="cd-link" data-a="desligar">Desligar</button>` : 'Texto fijo. Los campos entre llaves se leen del inventario.'}</p>
      ${c.rol ? check('todos', S.todos, 'Cambiar también en los otros formatos') : ''}`;
  }
  function inspectorCapa(c) {
    const t = c.tipo;
    let h = `<div class="cd-ins-cab"><b>${esc(c.nombre || D.TIPOS[t])}</b><small>${esc(D.TIPOS[t])}${c.rol ? ' · de la plantilla' : ''}</small></div>`;
    if (t === 'texto') {
      h += editorTexto(c) + selectorPrenda(c);
      h += `<div class="cs-sub">Estilo</div><label class="cd-fila"><span>Letra</span><select data-campo="estilo">${Object.entries(K.ESTILOS).map(([k, e]) => `<option value="${k}" ${c.estilo === k ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></label>`;
      h += opciones('tam', c.tam, [['chico', 'Chico'], ['normal', 'Normal'], ['grande', 'Grande']]);
      h += opciones('alin', c.alin, [['izq', 'Izq.'], ['centro', 'Centro'], ['der', 'Der.']]);
      h += opciones('valin', c.valin, [['arriba', 'Arriba'], ['centro', 'Medio'], ['abajo', 'Abajo']]);
      h += `<div class="cd-checks">${check('mayus', c.mayus, 'Mayúsculas')}${check('italica', c.italica, 'Cursiva')}${check('tachado', c.tachado, 'Tachado')}</div>`;
      h += `<div class="cs-sub">Color</div>${muestras('color', c.color)}`;
    }
    if (t === 'foto') {
      const p = ctx().prendas[c.prenda ?? 0], fotos = (p?.imagenes || []).filter(Boolean);
      h += selectorPrenda(c);
      if (!c.url && fotos.length) h += `<div class="cs-sub">Foto de la prenda</div><div class="cd-fotos">${fotos.slice(0, 10).map((u, i) => `<button class="cs-mini ${c.i === i ? 'on' : ''}" data-a="valor" data-campo="i" data-v="${i}" title="Foto ${i + 1}"><img alt="" loading="lazy" src="${esc(mini(u))}"></button>`).join('')}</div>`;
      if (!c.url && !fotos.length) h += '<p class="cs-error">Esta prenda no tiene fotos (o ya no está en el inventario).</p>';
      h += `<div class="cs-sub">Encuadre</div>${opciones('ajuste', c.ajuste, [['llenar', 'Llenar'], ['completa', 'Completa']])}`;
      h += rango('fx', c.fx, 'Horizontal', 0, 1, 0.01) + rango('fy', c.fy, 'Vertical', 0, 1, 0.01) + rango('zoom', c.zoom, 'Acercar', 1, 4, 0.05) + rango('radio', c.radio, 'Esquinas', 0, Math.round(Math.min(c.w, c.h) / 2), 1);
      if (c.ajuste === 'completa') h += `<div class="cs-sub">Fondo</div>${muestras('fondo', c.fondo, true)}`;
      h += '<p class="cs-nota">La foto se usa tal cual: no se cambian colores, logos ni estampados de la prenda.</p>';
    }
    if (t === 'forma') {
      h += opciones('figura', c.figura, [['rect', 'Rect.'], ['circulo', 'Círculo'], ['linea', 'Línea'], ['marco', 'Marco']]);
      h += `<div class="cs-sub">Relleno</div>${muestras('relleno', c.relleno, true)}<div class="cs-sub">Borde</div>${muestras('borde', c.borde, true)}`;
      h += rango('grosor', c.grosor, 'Grosor', 0, 40, 1) + rango('radio', c.radio, 'Esquinas', 0, Math.round(Math.min(c.w, c.h) / 2), 1);
    }
    if (t === 'sello') {
      h += editorTexto(c, 'Texto del sello') + selectorPrenda(c) + opciones('estilo', c.estilo, [['circular', 'Circular'], ['recta', 'Etiqueta recta']]);
      h += `<div class="cs-sub">Tinta</div>${muestras('color', c.color)}<div class="cs-sub">Fondo</div>${muestras('fondo', c.fondo, true)}`;
    }
    if (t === 'badge') {
      h += editorTexto(c, 'Texto de la etiqueta') + selectorPrenda(c) + opciones('letra', c.letra, [['precio', 'Cifra'], ['etiqueta', 'Etiqueta'], ['dato', 'Dato']]);
      h += `<div class="cd-checks">${check('tachado', c.tachado, 'Tachado')}</div><div class="cs-sub">Fondo</div>${muestras('fondo', c.fondo, true)}<div class="cs-sub">Texto</div>${muestras('color', c.color)}`;
      h += rango('radio', Math.min(c.radio, Math.round(c.h / 2)), 'Esquinas', 0, Math.round(c.h / 2), 1);
    }
    if (t === 'qr') {
      h += `<div class="cs-sub">Lleva a</div>${opciones('destino', c.destino, [['tienda', 'La tienda'], ['prenda', 'La prenda'], ['url', 'Otro link']])}`;
      if (c.destino === 'url') h += `<label class="cd-fila"><span>Link</span><input class="cs-in" data-campo="url" value="${esc(c.url)}" placeholder="https://…" maxlength="300"></label>`;
      if (c.destino === 'prenda') h += selectorPrenda(c);
      h += `<p class="cs-nota">Abre <b>${esc(MO.urlQR(c, ctx()))}</b>. El origen "qr" se cuenta en Ventas → De dónde vienen tus ventas.</p>`;
      h += `<label class="cd-fila"><span>Leyenda</span><input class="cs-in" data-campo="leyenda" value="${esc(c.leyenda)}" maxlength="30"></label>`;
      h += `<div class="cs-sub">Módulos</div>${muestras('color', c.color)}<div class="cs-sub">Fondo</div>${muestras('fondo', c.fondo)}<p class="cs-nota">Si el contraste no alcanza para leerlo, se dibuja en negro sobre blanco roto.</p>`;
    }
    if (t === 'logo') h += opciones('variante', c.variante, [['blanco', 'Blanco'], ['negro', 'Negro']]) + '<p class="cs-nota">El logo no se deforma: solo cambia de tamaño.</p>';
    h += `<div class="cs-sub">Posición</div><div class="cd-nums">${num('x', c.x, 'X', -9999, 9999)}${num('y', c.y, 'Y', -9999, 9999)}${num('w', c.w, 'Ancho', 1, 9999)}${num('h', c.h, 'Alto', 1, 9999)}${num('rot', c.rot, 'Giro °', -180, 180)}${num('opac', Math.round(c.opac * 100), 'Opac. %', 0, 100)}</div>`;
    h += `<div class="cd-acc">${[['centrarH', 'Centrar ↔'], ['centrarV', 'Centrar ↕'], ['subir', 'Subir'], ['bajar', 'Bajar'], ['duplicar', 'Duplicar'], ['bloquear', c.bloqueada ? 'Desbloquear' : 'Bloquear'], ['ocultar', c.oculta ? 'Mostrar' : 'Ocultar']].map(([a, n]) => `<button data-a="${a}">${n}</button>`).join('')}<button class="peligro" data-a="borrar" ${c.bloqueada ? 'disabled' : ''}>Borrar</button></div>`;
    return h;
  }
  function inspectorVarias() {
    return `<div class="cd-ins-cab"><b>${S.sel.length} capas</b><small>Shift + clic para sumar o quitar</small></div>
      <div class="cs-sub">Alinear entre ellas</div><div class="cd-acc">${[['izq', 'Izquierda'], ['centro', 'Centro ↔'], ['der', 'Derecha'], ['arriba', 'Arriba'], ['medio', 'Centro ↕'], ['abajo', 'Abajo']].map(([v, n]) => `<button data-a="alinear" data-v="${v}">${n}</button>`).join('')}</div>
      ${S.sel.length >= 3 ? `<div class="cs-sub">Repartir</div><div class="cd-acc"><button data-a="distribuir" data-v="h">Horizontal</button><button data-a="distribuir" data-v="v">Vertical</button></div>` : ''}
      <div class="cd-acc"><button data-a="duplicar">Duplicar</button><button class="peligro" data-a="borrar">Borrar</button></div>`;
  }
  function inspectorLienzo() {
    const l = L(), pl = PL.porId(S.d.plantilla), ps = ctx().prendas;
    return `<div class="cd-ins-cab"><b>${esc(D.FORMATOS[S.d.formato]?.nombre || 'Medida libre')}</b><small>${l.w} × ${l.h} px${pl ? ' · ' + esc(pl.nombre) : ''}</small></div>
      <div class="cs-sub">Fondo</div>${muestras('fondoLienzo', l.fondo)}
      ${pl ? `<div class="cs-sub">Estilo de la plantilla</div>${opciones('variante', S.d.variante, Object.entries(PL.PALETAS).map(([k, p]) => [k, p.nombre]))}<p class="cs-nota">Cambiar el estilo vuelve a acomodar todos los formatos (tus textos se conservan).</p>` : ''}
      <div class="cs-sub">Prendas del diseño</div>
      ${S.d.prendas.length ? `<ol class="cd-prendas-doc">${S.d.prendas.map((id, i) => { const p = ps[i]; return `<li><img alt="" src="${esc(mini(p?.imagenes?.find(Boolean)))}"><span><b>${esc(p?.nombre || 'Ya no está en el inventario')}</b><small>${esc(p ? [p.talla && 'Talla ' + p.talla, K.precio(p), p.vendido ? 'Vendida' : p.apartada ? 'Apartada' : ''].filter(Boolean).join(' · ') : '')}</small></span><button data-a="cambiarPrenda" data-v="${i}" title="Cambiar por otra prenda">Cambiar</button></li>`; }).join('')}</ol>` : '<p class="cs-nota">Sin prendas. Agrega una desde Prendas.</p>'}
      <p class="cs-nota">Toca una capa para editarla. Arrastra para mover; las manijas cambian el tamaño y la de arriba gira. <kbd>Alt</kbd> mueve sin imán.</p>`;
  }
  function pintarCapas() {
    const cs = [...L().capas].reverse();
    return `<div class="cs-sub">Capas</div><ul class="cd-capas">${cs.map(c => `<li class="${S.sel.includes(c.id) ? 'on' : ''} ${c.oculta ? 'oculta' : ''}" data-a="elegirCapa" data-v="${c.id}">
      <span class="cd-capa-t">${esc(D.TIPOS[c.tipo])}</span><span class="cd-capa-n">${esc(c.nombre || (c.texto ? D.resolver(c.texto, c.prenda, ctx()) : '') || D.TIPOS[c.tipo])}</span>
      <button data-a="ojo" data-v="${c.id}" title="${c.oculta ? 'Mostrar' : 'Ocultar'}" aria-label="${c.oculta ? 'Mostrar' : 'Ocultar'}">${c.oculta ? '◌' : '●'}</button>
      <button data-a="candado" data-v="${c.id}" title="${c.bloqueada ? 'Desbloquear' : 'Bloquear'}" aria-label="${c.bloqueada ? 'Desbloquear' : 'Bloquear'}">${c.bloqueada ? '🔒' : '🔓'}</button></li>`).join('')}</ul>`;
  }
  function pintarDer() {
    const el = $('#cdDer'); if (!el) return;
    if (!S.d || (S.movil && S.vista !== 'editar')) { el.innerHTML = ''; return; }
    const c = capaSel();
    el.innerHTML = `<div class="cd-ins">${S.sel.length > 1 ? inspectorVarias() : c ? inspectorCapa(c) : inspectorLienzo()}</div>${pintarCapas()}`;
  }

  // ── Asistente: plantilla → prendas → formatos ─────────────
  function abrirAsistente(plantilla = null) {
    const pl = plantilla ? PL.porId(plantilla) : null;
    S.asistente = { paso: pl ? 2 : 1, pl: pl?.id || null, prendas: [], formatos: ['4:5', '9:16', '1:1'], variante: 'oscura', buscar: '', drop: pl?.requiereDrop ? K.dropProximo() : null };
    pintarAsistente();
  }
  function pintarAsistente() {
    const m = $('#cdModal'), A = S.asistente; if (!m || !A) return;
    const pl = A.pl ? PL.porId(A.pl) : null, inv = K.inventario();
    let cuerpo = '';
    if (A.paso === 1) {
      cuerpo = `<p class="cs-nota">¿Qué quieres lograr con este post?</p><div class="cd-plantillas grande">${PL.PLANTILLAS.map(p => { const st = PL.estado(p, inv); return `<button class="cd-pl ${st.ok ? '' : 'no'}" data-a="asPlantilla" data-v="${p.id}" ${st.ok ? '' : 'aria-disabled="true"'}><b>${esc(p.nombre)}</b><small>${esc(p.objetivo)} · ${esc(p.orden)}</small>${st.ok ? '' : `<em>${esc(st.motivo)}</em>`}</button>`; }).join('')}</div>`;
    } else if (A.paso === 2) {
      const q = A.buscar.trim().toLowerCase();
      const lista = PL.elegibles(pl, inv, A.drop).filter(p => !q || `${p.nombre} ${p.marca || ''} ${p.talla || ''}`.toLowerCase().includes(q)).slice(0, 90);
      cuerpo = `${pl.requiereDrop ? `<div class="cs-aviso">Drop: <b>${esc(A.drop?.nombre)}</b> · ${esc(K.fechaDrop(A.drop?.fecha))}. Elige una foto de adelanto (opcional).</div>` : ''}
        <p class="cs-nota">${pl.max > 1 ? `Elige de ${pl.min} a ${pl.max} prendas, en el orden en que quieres que salgan.` : pl.min ? 'Elige la prenda.' : 'Puedes elegir una prenda para la foto.'} Solo salen las que cumplen la plantilla.</p>
        <input class="cs-in" id="cdAsBuscar" type="search" placeholder="Buscar prenda, marca o talla" value="${esc(A.buscar)}">
        <div class="cd-as-prendas">${lista.map(p => { const i = A.prendas.indexOf(String(p.id)); return `<button class="cd-as-p ${i >= 0 ? 'on' : ''}" data-a="asPrenda" data-v="${esc(p.id)}"><img alt="" loading="lazy" src="${esc(mini((p.imagenes || []).find(Boolean)))}">${i >= 0 ? `<i>${i + 1}</i>` : ''}<b>${esc(p.nombre)}</b><small>${esc([p.talla && 'Talla ' + p.talla, K.precio(p)].filter(Boolean).join(' · '))}</small></button>`; }).join('') || '<p class="cs-nota">No hay prendas que cumplan esta plantilla.</p>'}</div>`;
    } else {
      cuerpo = `<div class="cs-sub">Formatos (se crean todos a la vez)</div><div class="cd-checks">${D.ORDEN.map(f => `<label class="cd-check"><input type="checkbox" data-as-formato="${f}" ${A.formatos.includes(f) ? 'checked' : ''}> ${esc(D.FORMATOS[f].nombre)} <small>${esc(D.FORMATOS[f].para)}</small></label>`).join('')}</div>
        <div class="cs-sub">Estilo</div>${Object.entries(PL.PALETAS).map(([k, p]) => `<button class="cs-btn ${A.variante === k ? 'cs-pri' : ''}" data-a="asVariante" data-v="${k}">${esc(p.nombre)}</button>`).join(' ')}
        <p class="cs-nota">Oscura y Crema usan la paleta de la marca. "Color de la prenda" toma un acento del centro de la foto (con una regla fija: el promedio de colores) con la saturación limitada; la foto no se toca.</p>`;
    }
    const puedeSeguir = A.paso === 1 ? false : A.paso === 2 ? A.prendas.length >= pl.min : A.formatos.length > 0;
    m.hidden = false;
    m.innerHTML = `<div class="cs-dialogo ancho cd-asistente" role="dialog" aria-modal="true" aria-label="Nuevo diseño">
      <div class="cd-as-cab"><h3>Nuevo diseño</h3><ol class="cd-pasos">${['Objetivo', 'Prendas', 'Formatos'].map((n, i) => `<li class="${A.paso === i + 1 ? 'on' : A.paso > i + 1 ? 'hecho' : ''}">${i + 1}. ${n}${i === 0 && pl ? `: ${esc(pl.nombre)}` : ''}${i === 1 && A.prendas.length ? ` (${A.prendas.length})` : ''}</li>`).join('')}</ol><button data-a="cerrarModal" aria-label="Cerrar">✕</button></div>
      <div class="cd-as-cuerpo">${cuerpo}</div>
      <div class="cd-as-pie">${A.paso > 1 ? '<button class="cs-btn" data-a="asAtras">Atrás</button>' : ''}<span class="cd-esp"></span>
        ${A.paso === 2 ? `<button class="cs-btn cs-pri" data-a="asSiguiente" ${puedeSeguir ? '' : 'disabled'}>Siguiente</button>` : ''}
        ${A.paso === 3 ? `<button class="cs-btn cs-pri" data-a="asCrear" ${puedeSeguir ? '' : 'disabled'}>Crear diseño</button>` : ''}</div></div>`;
    if (A.paso === 2) { const b = $('#cdAsBuscar'); b?.addEventListener('input', () => { A.buscar = b.value; const pos = b.selectionStart; pintarAsistente(); const n = $('#cdAsBuscar'); n?.focus(); n?.setSelectionRange(pos, pos); }); }
  }
  async function crearDesdeAsistente() {
    const A = S.asistente, pl = PL.porId(A.pl), inv = K.inventario();
    const prendas = A.prendas.map(id => inv.find(p => String(p.id) === id)).filter(Boolean);
    // Color de la prenda: se lee de la primera foto antes de armar
    let acento = null;
    if (A.variante === 'acento' && prendas[0]) {
      try { const u = MO.urlDeFoto({ prenda: 0, i: 0 }, { prendas }); if (u) acento = K.colorPrenda((await MO.cargar(u)).img); } catch {}
    }
    try {
      const d = PL.crear(pl.id, { prendas, variante: A.variante, formatos: D.ORDEN.filter(f => A.formatos.includes(f)), acento, drop: A.drop });
      if (S.d) S.hist.guardar(S.d, 'Diseño anterior');
      const hist = S.hist; ponerDoc(d); S.hist = hist; S.acento = acento || S.acento;
      S.asistente = null; $('#cdModal').hidden = true;
      autoguardar(); if (S.movil) S.vista = 'mesa'; esqueleto();
      aviso('Diseño listo: toca cualquier texto o foto para cambiarlo.');
    } catch (e) { aviso(e.message, 'error'); }
  }

  // ── Biblioteca ────────────────────────────────────────────
  async function abrirBiblioteca() {
    const m = $('#cdModal'); m.hidden = false;
    m.innerHTML = `<div class="cs-dialogo ancho cd-biblio" role="dialog" aria-modal="true" aria-label="Tus diseños"><div class="cd-as-cab"><h3>Tus diseños</h3><button data-a="cerrarModal" aria-label="Cerrar">✕</button></div><div class="cd-as-cuerpo" id="cdBiblio"><p class="cs-nota">Cargando…</p></div></div>`;
    let lista = [], error = '';
    try { lista = await listaNube(); } catch (e) { error = e.message; }
    const el = $('#cdBiblio'); if (!el) return;
    const inv = K.inventario();
    el.innerHTML = `${error ? `<p class="cs-error">No se pudo leer el servidor: ${esc(error)}</p>` : ''}
      ${lista.length ? `<div class="cd-biblio-lista">${lista.map(x => { const vendidas = (x.prendas || []).filter(id => inv.find(p => String(p.id) === String(id))?.vendido).length;
        return `<div class="cd-biblio-it"><div class="cd-biblio-mini" data-mini="${esc(x.id)}"></div><div><b>${esc(x.nombre || 'Sin nombre')}</b><small>${esc(PL.porId(x.plantilla)?.nombre || 'Libre')} · ${Object.keys(x.lienzos || {}).length} formatos · ${esc(new Date(x.actualizado).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }))}</small>${vendidas ? `<em>${vendidas === 1 ? 'Una prenda ya se vendió' : vendidas + ' prendas ya se vendieron'}</em>` : ''}</div>
          <div class="cd-acc"><button data-a="abrirDiseno" data-v="${esc(x.id)}">Abrir</button><button data-a="duplicarDiseno" data-v="${esc(x.id)}">Duplicar</button><button class="peligro" data-a="borrarDiseno" data-v="${esc(x.id)}">Borrar</button></div></div>`; }).join('')}</div>` : !error ? '<p class="cs-nota">Todavía no guardas diseños. Usa "Guardar" en la barra.</p>' : ''}`;
    S.biblio = lista;
    for (const x of lista.slice(0, 16)) {
      try {
        const d = D.normalizar(x), Lz = D.actual(d);
        MO.miniatura(Lz, { prendas: D.prendasDe(d), kit: K.kit() }, 120).then(u => { const c = el.querySelector(`[data-mini="${CSS.escape(x.id)}"]`); if (c && u) c.style.backgroundImage = `url("${u}")`; });
      } catch {}
    }
  }

  // ── Exportar y publicar ───────────────────────────────────
  function abrirExportar() {
    S.exp = S.exp || { formatos: Object.keys(S.d.lienzos), tipo: 'png', escala: 1, estado: '', caption: '', pub: S.d.lienzos['4:5'] ? '4:5' : Object.keys(S.d.lienzos)[0] };
    S.exp.formatos = S.exp.formatos.filter(f => S.d.lienzos[f]); if (!S.exp.formatos.length) S.exp.formatos = [S.d.formato];
    if (!S.d.lienzos[S.exp.pub]) S.exp.pub = S.d.formato;
    if (!S.exp.caption) S.exp.caption = leyendaSugerida();
    pintarExportar();
  }
  function leyendaSugerida() {
    const ps = ctx().prendas.filter(Boolean), k = K.kit();
    if (S.d.plantilla === 'drop') { const d = ctx().drop; return d ? `${d.nombre}\n${K.fechaDrop(d.fecha)}\n\nPiezas únicas, una de cada una. Activa el recordatorio.\n${K.contacto(k)}` : ''; }
    if (ps.length > 1) return `Nuevos ingresos: ${ps.length} piezas únicas.\n${ps.map(p => `· ${p.nombre}${p.talla ? ' · Talla ' + p.talla : ''}${K.precio(p) ? ' · ' + K.precio(p) : ''}`).join('\n')}\n\nTodo en ${k.web} (link en bio)\n@${k.instagram}`;
    const p = ps[0]; if (!p) return '';
    return `${p.nombre}\n${[p.marca, p.talla && 'Talla ' + p.talla, K.selloEstado(p.estado)].filter(Boolean).join(' · ')}\n${K.precio(p)}${K.hayRebaja(p) ? ` (antes ${K.dinero(p.precioAnterior)})` : ''}\n\n${p.apartada ? 'Ya la apartaron. Mira lo que sigue disponible' : 'Pieza única. Apártala por DM'}\n${K.contacto(k)}`;
  }
  const esHistoria = f => { const l = S.d.lienzos[f]; return l && l.h / l.w > 1.26; };
  const postValido = f => { const l = S.d.lienzos[f]; const r = l ? l.w / l.h : 0; return r >= 0.8 - 1e-3 && r <= 1.91; };
  function pintarExportar() {
    const m = $('#cdModal'), E = S.exp; m.hidden = false;
    const pubOk = esHistoria(E.pub) || postValido(E.pub);
    m.innerHTML = `<div class="cs-dialogo ancho cd-exp" role="dialog" aria-modal="true" aria-label="Exportar"><div class="cd-as-cab"><h3>Exportar</h3><button data-a="cerrarModal" aria-label="Cerrar">✕</button></div>
      <div class="cd-as-cuerpo">
        <div class="cs-sub">Descargar</div>
        <div class="cd-checks">${Object.entries(S.d.lienzos).map(([f, l]) => `<label class="cd-check"><input type="checkbox" data-exp-formato="${esc(f)}" ${E.formatos.includes(f) ? 'checked' : ''}> ${esc(D.FORMATOS[f]?.nombre || 'Medida libre')} <small>${l.w * E.escala} × ${l.h * E.escala} px</small></label>`).join('')}</div>
        <div class="cd-fila2">${opciones('expTipo', E.tipo, [['png', 'PNG'], ['jpg', 'JPG']])}${opciones('expEscala', String(E.escala), [['1', 'Tamaño normal'], ['2', 'Doble (2×)']])}</div>
        <button class="cs-btn cs-pri" data-a="descargar" ${E.ocupado ? 'disabled' : ''}>${E.formatos.length > 1 ? `Descargar ZIP (${E.formatos.length} formatos)` : 'Descargar imagen'}</button>
        <div class="cs-sub">Publicar en Instagram</div>
        <label class="cd-fila"><span>Formato</span><select id="cdPubFormato">${Object.entries(S.d.lienzos).map(([f]) => `<option value="${esc(f)}" ${E.pub === f ? 'selected' : ''}>${esc(D.FORMATOS[f]?.nombre || 'Medida libre')} → ${esHistoria(f) ? 'historia' : postValido(f) ? 'post' : 'no se puede'}</option>`).join('')}</select></label>
        ${esHistoria(E.pub) ? '' : `<textarea id="cdCaption" rows="6" maxlength="2200" aria-label="Texto del post">${esc(E.caption)}</textarea>`}
        ${pubOk ? '' : '<p class="cs-error">Instagram acepta posts de 4:5 a 1.91:1. Usa 4:5, 1:1 o 9:16 (historia).</p>'}
        <button class="cs-btn" data-a="publicar" ${E.ocupado || !pubOk ? 'disabled' : ''}>${esHistoria(E.pub) ? 'Publicar como historia' : 'Publicar como post'}</button>
        <p class="cs-nota">La imagen se sube a Cloudinary solo en ese momento y se publica en la cuenta conectada en Instagram → Ajustes.</p>
        <div class="cd-exp-estado" id="cdExpEstado" role="status">${E.estado || ''}</div>
      </div></div>`;
  }
  function nombreArchivo(f, tipo) {
    const base = (S.d.nombre || 'diseno').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'diseno';
    return `stiimpys-${base}-${(D.FORMATOS[f] ? f : 'libre').replace(':', 'x')}.${tipo}`;
  }
  function bajar(blob, nombre) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  async function descargar() {
    const E = S.exp; if (!E.formatos.length) return aviso('Elige al menos un formato.', 'error');
    E.ocupado = true; E.estado = 'Preparando…'; pintarExportar();
    try {
      const archivos = [];
      for (const f of E.formatos) {
        E.estado = `Dibujando ${D.FORMATOS[f]?.nombre || f}…`; $('#cdExpEstado').textContent = E.estado;
        const r = await MO.exportar(S.d.lienzos[f], { ...ctx(), medio: esHistoria(f) ? 'historia' : 'post' }, { tipo: E.tipo, escala: E.escala });
        archivos.push({ nombre: nombreArchivo(f, E.tipo), blob: r.blob, w: r.w, h: r.h });
      }
      if (archivos.length === 1) bajar(archivos[0].blob, archivos[0].nombre);
      else bajar(await MO.zip(archivos), nombreArchivo('zip', 'zip').replace('-libre.zip', '.zip'));
      E.estado = `✅ Listo: ${archivos.map(a => `${a.w}×${a.h}`).join(', ')} · ${(archivos.reduce((s, a) => s + a.blob.size, 0) / 1048576).toFixed(1)} MB`;
      E.ultimo = archivos;
    } catch (e) { E.estado = `<span class="cs-error">${esc(e.message)}</span>`; }
    E.ocupado = false; pintarExportar();
  }
  const aDataUrl = blob => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error('No se pudo leer la imagen.')); r.readAsDataURL(blob); });
  async function publicar() {
    const E = S.exp, f = E.pub, historia = esHistoria(f);
    if (!historia) E.caption = ($('#cdCaption')?.value || '').trim();
    if (!confirm(historia ? '¿Publicar este diseño como historia en Instagram?' : '¿Publicar este diseño como post en Instagram?')) return;
    E.ocupado = true; E.estado = 'Dibujando…'; pintarExportar();
    try {
      const L1 = S.d.lienzos[f];
      const r = await MO.exportar(L1, { ...ctx(), medio: historia ? 'historia' : 'post' }, { tipo: 'jpg', escala: 1, calidad: 0.92 });
      E.estado = 'Subiendo…'; $('#cdExpEstado').textContent = E.estado;
      const up = await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: await aDataUrl(r.blob) }) });
      const subida = await up.json().catch(() => ({}));
      if (!up.ok || !subida.url) throw new Error(subida.error || 'No se pudo subir la imagen. ¿Iniciaste sesión en el panel?');
      E.estado = 'Publicando en Instagram…'; $('#cdExpEstado').textContent = E.estado;
      if (typeof igApi !== 'function') throw new Error('La publicación solo funciona dentro del panel.');
      const data = await igApi('ig-publicar', { tipo: historia ? 'historia' : 'post', imagenes: [subida.url], exacta: true, caption: historia ? '' : E.caption, prendaId: S.d.prendas.length === 1 ? S.d.prendas[0] : undefined });   // sin "plantilla": el servidor no le pone otra portada al diseño
      E.estado = historia ? '✅ Historia publicada.' : `✅ Publicado. ${data.permalink ? `<a href="${esc(data.permalink)}" target="_blank" rel="noopener">Ver en Instagram</a>` : ''}`;
    } catch (e) { E.estado = `<span class="cs-error">${esc(e.message)}</span>`; }
    E.ocupado = false; pintarExportar();
  }

  // ── Acciones ──────────────────────────────────────────────
  const ACC = {
    aVideo, cerrar, deshacer, rehacer,
    nuevo: () => abrirAsistente(),
    biblioteca: abrirBiblioteca,
    guardar: () => guardar(),
    exportar: () => S.d && abrirExportar(),
    tab: b => { S.tab = b.dataset.v; pintarIzq(); },
    vistaMovil: b => { S.vista = b.dataset.v; esqueleto(); },
    usarPlantilla: b => { const pl = PL.porId(b.dataset.v), st = PL.estado(pl); if (!st.ok) return aviso(st.motivo, 'error'); abrirAsistente(pl.id); },
    cerrarModal: () => { $('#cdModal').hidden = true; S.asistente = null; },
    asPlantilla: b => { const pl = PL.porId(b.dataset.v), st = PL.estado(pl); if (!st.ok) return aviso(st.motivo, 'error'); Object.assign(S.asistente, { pl: pl.id, paso: 2, prendas: [], drop: st.drop || null }); pintarAsistente(); },
    asPrenda: b => {
      const A = S.asistente, pl = PL.porId(A.pl), id = b.dataset.v, i = A.prendas.indexOf(id);
      if (i >= 0) A.prendas.splice(i, 1);
      else if (pl.max === 1) A.prendas = [id];
      else if (A.prendas.length < pl.max) A.prendas.push(id);
      else aviso(`Esta plantilla usa hasta ${pl.max} prendas.`);
      pintarAsistente();
    },
    asAtras: () => { S.asistente.paso--; pintarAsistente(); },
    asSiguiente: () => { S.asistente.paso = 3; pintarAsistente(); },
    asVariante: b => { S.asistente.variante = b.dataset.v; pintarAsistente(); },
    asCrear: crearDesdeAsistente,
    formato: b => { S.d.formato = b.dataset.v; S.sel = []; autoguardar(); pintar(); },
    restablecer: () => {
      if (!S.d.plantilla) return aviso('Este diseño no salió de una plantilla.');
      cambio('Restablecer acomodo', d => PL.rearmar(d, d.formato, { prendas: ctx().prendas, acento: S.acento, drop: ctx().drop, w: L().w, h: L().h }));
    },
    elemento: b => { const c = nuevoElemento(b.dataset.v); if (c) agregar(c); },
    frase: b => {
      const c = capaSel();
      if (c && 'texto' in c && c.tipo === 'texto') return cambio('Frase', () => { c.texto = b.dataset.v; if (S.todos) D.propagar(S.d, c); });
      const n = nuevoElemento('texto:frase'); n.texto = b.dataset.v; agregar(n, 'Agregar frase');
    },
    agregarFoto: b => {
      const s = Math.min(L().w, L().h) / 1080;
      let id = null;
      cambio('Agregar foto', d => { const k = indicePrenda(d, b.dataset.p); id = D.agregar(d, { tipo: 'foto', nombre: 'Foto', ...centro(Math.round(520 * s), Math.round(650 * s)), prenda: k, i: Number(b.dataset.i) || 0 }).id; });
      if (id) { S.sel = [id]; pintar(); }
    },
    agregarDatos: b => {
      const pal = PL.paleta(S.d.variante, S.acento), s = Math.min(L().w, L().h) / 1080;
      let id = null;
      cambio('Agregar datos', d => { const k = indicePrenda(d, b.dataset.p); id = D.agregar(d, { tipo: 'texto', nombre: 'Datos', ...centro(L().w - Math.round(140 * s), Math.round(120 * s)), texto: '{nombre}\n{marca} · Talla {talla} · {precio}', estilo: 'dato', color: pal.tinta, prenda: k }).id; });
      if (id) { S.sel = [id]; pintar(); }
    },
    usarPrenda: b => {
      const k = S.cambiando ?? capaSel()?.prenda ?? 0;
      S.cambiando = null;
      if (S.d.prendas.includes(String(b.dataset.p))) return aviso('Esa prenda ya está en el diseño.');
      cambio('Cambiar prenda', d => { if (d.prendas.length > k) d.prendas[k] = String(b.dataset.p); else d.prendas.push(String(b.dataset.p)); });
      S.acento = null; calcularAcento(); pintar();
      aviso('Listo: fotos y datos ahora son de la prenda nueva.');
    },
    cambiarPrenda: b => { S.cambiando = Number(b.dataset.v); S.tab = 'prendas'; if (S.movil) S.vista = 'prendas'; aviso('Elige la nueva prenda y toca "Usar".'); S.sel = []; esqueleto(); },
    elegirCapa: (b, ev) => { if (ev.target.closest('button')) return; const id = b.dataset.v; S.sel = ev.shiftKey ? (S.sel.includes(id) ? S.sel.filter(x => x !== id) : [...S.sel, id]) : [id]; pintarDer(); dibujarSeleccion(); },
    ojo: b => cambio('Mostrar u ocultar', d => { const c = D.buscar(d, b.dataset.v); if (c) c.oculta = !c.oculta; }),
    candado: b => cambio('Bloquear', d => { const c = D.buscar(d, b.dataset.v); if (c) c.bloqueada = !c.bloqueada; }),
    color: b => {
      const campo = b.dataset.campo, v = b.dataset.v;
      if (campo === 'fondoLienzo') return cambio('Fondo', () => { L().fondo = v; });
      const c = capaSel(); if (!c) return;
      cambio('Color', () => { c[campo] = v; });
    },
    valor: b => {
      const campo = b.dataset.campo, raw = b.dataset.v, c = capaSel();
      if (campo === 'variante' && !c) {
        if (raw === S.d.variante) return;
        if (!confirm('Cambiar el estilo vuelve a acomodar todos los formatos (tus textos se conservan). ¿Seguir?')) return;
        return cambio('Estilo', d => { d.variante = raw; for (const f of Object.keys(d.lienzos)) PL.rearmar(d, f, { prendas: ctx().prendas, acento: S.acento, drop: ctx().drop, w: d.lienzos[f].w, h: d.lienzos[f].h }); });
      }
      if (!c) return;
      const v = ['i'].includes(campo) ? Number(raw) : raw;
      cambio('Cambiar ' + campo, () => { c[campo] = v; if (c.tipo === 'texto' && S.todos && c.rol && ['tam'].includes(campo)) D.propagar(S.d, c, ['tam']); });
    },
    campo: b => {
      const ta = $('#cdTexto'), c = capaSel(); if (!ta || !c) return;
      const ins = `{${b.dataset.v}}`, a = ta.selectionStart ?? ta.value.length, z = ta.selectionEnd ?? a;
      const nuevo = ta.value.slice(0, a) + ins + ta.value.slice(z);
      cambio('Insertar campo', () => { c.texto = nuevo; if (S.todos) D.propagar(S.d, c); });
    },
    desligar: () => { const c = capaSel(); if (c) cambio('Desligar del inventario', () => { D.desligar(c, ctx()); if (S.todos) D.propagar(S.d, c); }); },
    centrarH: () => cambio('Centrar', d => D.alinear(d, S.sel, 'centro')),
    centrarV: () => cambio('Centrar', d => D.alinear(d, S.sel, 'medio')),
    subir: () => cambio('Subir capa', d => D.ordenar(d, S.sel[0], 'subir')),
    bajar: () => cambio('Bajar capa', d => D.ordenar(d, S.sel[0], 'bajar')),
    duplicar: () => { let n = []; cambio('Duplicar', d => { n = D.duplicar(d, S.sel); }); if (n.length) { S.sel = n; pintar(); } },
    bloquear: () => cambio('Bloquear', () => { const c = capaSel(); if (c) c.bloqueada = !c.bloqueada; }),
    ocultar: () => cambio('Ocultar', () => { const c = capaSel(); if (c) c.oculta = !c.oculta; }),
    borrar: () => { const ids = [...S.sel]; cambio('Borrar', d => D.quitar(d, ids)); },
    alinear: b => cambio('Alinear', d => D.alinear(d, S.sel, b.dataset.v)),
    distribuir: b => cambio('Repartir', d => D.distribuir(d, S.sel, b.dataset.v)),
    abrirDiseno: async b => {
      const x = (S.biblio || []).find(y => y.id === b.dataset.v); if (!x) return;
      try { ponerDoc(x, { nube: true }); $('#cdModal').hidden = true; autoguardar(); esqueleto(); } catch (e) { aviso(e.message, 'error'); }
    },
    duplicarDiseno: async b => {
      const x = (S.biblio || []).find(y => y.id === b.dataset.v); if (!x) return;
      const d = D.normalizar({ ...x, id: D.uid('d'), nombre: (x.nombre || 'Diseño') + ' (copia)' });
      ponerDoc(d); $('#cdModal').hidden = true; esqueleto(); await guardar();
    },
    borrarDiseno: async b => {
      if (!confirm('¿Borrar este diseño del servidor? No se puede deshacer.')) return;
      try { await servidor('ig-reel-proyecto-borrar', { id: b.dataset.v }); if (S.d?.id === b.dataset.v) S.nube = false; abrirBiblioteca(); } catch (e) { aviso(e.message, 'error'); }
    },
    descargar, publicar,
  };

  // ── Eventos ───────────────────────────────────────────────
  function conectar(r) {
    r.addEventListener('click', ev => {
      const b = ev.target.closest('[data-a]'); if (!b || !r.contains(b) || b.disabled) return;
      const f = ACC[b.dataset.a]; if (f) { ev.preventDefault(); f(b, ev); }
    });
    r.addEventListener('pointerdown', ev => { if (ev.target.id === 'cdSel') alPresionar(ev); else if (ev.target.id === 'cdMesa' && S.sel.length) { S.sel = []; pintarDer(); dibujarSeleccion(); } });
    r.addEventListener('dblclick', ev => { if (ev.target.id === 'cdSel' && capaSel() && 'texto' in capaSel()) { if (S.movil) { S.vista = 'editar'; esqueleto(); } setTimeout(() => $('#cdTexto')?.focus(), 30); } });
    // Escribir en el inspector: se ve al momento y queda un solo paso de deshacer por campo
    let gesto = null;
    r.addEventListener('input', ev => {
      const t = ev.target;
      if (t.id === 'cdNombre') { S.d.nombre = t.value.slice(0, 80); S.sucio = true; autoguardar(); return; }
      if (t.id === 'cdBuscar') { S.buscar = t.value; const pos = t.selectionStart; pintarIzq(); const n = $('#cdBuscar'); n?.focus(); n?.setSelectionRange(pos, pos); return; }
      if (t.id === 'cdCaption' && S.exp) { S.exp.caption = t.value; return; }
      const campo = t.dataset.campo; if (!campo || !S.d) return;
      if (campo === 'todos') return;
      const c = capaSel(); if (!c) return;
      if (gesto !== t) { gesto = t; S.hist.guardar(S.d, 'Editar ' + campo); }
      let v = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? Number(t.value) : t.value;
      if (campo === 'opac') v = v / 100;
      if (campo === 'prenda') v = Number(v);
      c[campo] = v;
      if (campo === 'texto' && S.todos) D.propagar(S.d, c);
      if (t.type === 'checkbox' && campo !== 'texto') { S.d = D.normalizar(S.d); gesto = null; prendasCache = null; autoguardar(); S.sucio = true; pintar(); return; }
      dibujar();
    });
    r.addEventListener('change', ev => {
      const t = ev.target;
      if (t.dataset.campo === 'todos') { S.todos = t.checked; return; }
      if (t.id === 'cdZoom') { S.zoom = t.value === 'ajustar' ? 'ajustar' : Number(t.value); ajustar(); dibujar(); return; }
      if (t.id === 'cdPubFormato') { S.exp.caption = $('#cdCaption')?.value ?? S.exp.caption; S.exp.pub = t.value; pintarExportar(); return; }
      if (t.dataset.expFormato) { const f = t.dataset.expFormato; S.exp.formatos = t.checked ? [...new Set([...S.exp.formatos, f])] : S.exp.formatos.filter(x => x !== f); pintarExportar(); return; }
      if (t.dataset.asFormato) { const A = S.asistente, f = t.dataset.asFormato; A.formatos = t.checked ? D.ORDEN.filter(x => x === f || A.formatos.includes(x)) : A.formatos.filter(x => x !== f); pintarAsistente(); return; }
      if (t.id === 'cdAgregarFormato') { agregarFormato(t.value); return; }
      if (t.dataset.campo && gesto === t || (t.dataset.campo && t.tagName === 'SELECT')) {
        const c = capaSel();
        if (t.tagName === 'SELECT' && c && gesto !== t) { S.hist.guardar(S.d, 'Editar'); c[t.dataset.campo] = t.dataset.campo === 'prenda' ? Number(t.value) : t.value; }
        gesto = null;
        try { S.d = D.normalizar(S.d); } catch {}
        prendasCache = null; S.sucio = true; autoguardar(); pintar();
      }
    });
    // Tiras de opciones con data-a="valor" para exportar
    r.addEventListener('click', ev => {
      const b = ev.target.closest('[data-campo^="exp"]'); if (!b || !S.exp || b.tagName !== 'BUTTON') return;
      if (b.dataset.campo === 'expTipo') S.exp.tipo = b.dataset.v;
      if (b.dataset.campo === 'expEscala') S.exp.escala = Number(b.dataset.v);
      ev.stopImmediatePropagation(); pintarExportar();
    }, true);
    window.addEventListener('keydown', teclas);
  }
  function agregarFormato(v) {
    if (!v) return;
    let w, h, f = v;
    if (v === 'libre') {
      const r = prompt('Medida en píxeles (ancho × alto), por ejemplo 1200x628', '1200x628');
      const m = /^\s*(\d{3,4})\s*[x×*]\s*(\d{3,4})\s*$/i.exec(r || '');
      if (!m) { pintarFormatos(); return r ? aviso('Escribe la medida como 1200x628 (entre 200 y 4000 px).', 'error') : null; }
      w = Math.min(D.MAX_LADO, Math.max(D.MIN_LADO, +m[1])); h = Math.min(D.MAX_LADO, Math.max(D.MIN_LADO, +m[2]));
      let n = 1; while (S.d.lienzos['libre' + n]) n++; f = 'libre' + n;
    }
    cambio('Agregar formato', d => { PL.rearmar(d, f, { w, h, prendas: ctx().prendas, acento: S.acento, drop: ctx().drop }); d.formato = f; });
  }
  function teclas(ev) {
    if (!S.abierto || !S.d || !$('#cdModal')?.hidden) return;
    const t = ev.target; if (t.closest?.('input, textarea, select, [contenteditable]')) return;
    const mod = ev.ctrlKey || ev.metaKey, k = ev.key;
    if (mod && k.toLowerCase() === 'z') { ev.preventDefault(); ev.shiftKey ? rehacer() : deshacer(); return; }
    if (mod && k.toLowerCase() === 'y') { ev.preventDefault(); rehacer(); return; }
    if (mod && k.toLowerCase() === 's') { ev.preventDefault(); guardar(); return; }
    if (mod && k.toLowerCase() === 'd') { ev.preventDefault(); ACC.duplicar(); return; }
    if (k === 'Escape') { S.sel = []; pintarDer(); dibujarSeleccion(); return; }
    if ((k === 'Delete' || k === 'Backspace') && S.sel.length) { ev.preventDefault(); ACC.borrar(); return; }
    const flechas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (flechas[k] && S.sel.length) {
      ev.preventDefault();
      const [dx, dy] = flechas[k], p = ev.shiftKey ? 10 : 1;
      cambio('Mover', d => { for (const id of S.sel) { const c = D.buscar(d, id); if (c && !c.bloqueada) { c.x += dx * p; c.y += dy * p; } } }, { repintar: false });
    }
  }

  return { abrir, cerrar, S, ponerDoc, ACC, guardar };
})();
