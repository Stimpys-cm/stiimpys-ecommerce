// ─────────────────────────────────────────────────────────────
//  js/estudio/disenomodelo.js — v62: Modo Diseño · modelo de datos
//
//  Un diseño guarda capas, no imágenes. Se guarda en el servidor junto a
//  los proyectos de video (igReelProyectos, tipo "diseno", tope 150 KB).
//
//  doc = { v, tipo:'diseno', id, nombre, plantilla, variante, formato,
//          prendas:[ids del inventario], dropId,
//          lienzos: { '4:5': { w, h, fondo, capas:[…] }, '9:16': …, '1:1': … } }
//
//  Cada formato tiene su propio acomodo (no se estira): se ajusta por
//  separado, pero cambiar un texto lo cambia en todos los formatos.
//
//  Los textos pueden llevar campos del inventario entre llaves
//  ({nombre}, {talla}, {precio}…): se leen de la prenda al dibujar, así
//  si cambias el precio en el inventario el diseño se actualiza solo.
//  "Desligar" escribe el valor actual y deja el texto fijo.
// ─────────────────────────────────────────────────────────────
const CsDiseno = (() => {
  const V = 1;
  const FORMATOS = {
    '4:5':  { w: 1080, h: 1350, nombre: 'Post 4:5', para: 'Feed (el que más espacio ocupa)' },
    '9:16': { w: 1080, h: 1920, nombre: 'Story 9:16', para: 'Stories y portada de Reel' },
    '1:1':  { w: 1080, h: 1080, nombre: 'Cuadrado 1:1', para: 'Post y catálogo' },
  };
  const ORDEN = ['4:5', '9:16', '1:1'];
  const TIPOS = { foto: 'Foto', texto: 'Texto', forma: 'Forma', sello: 'Sello', badge: 'Etiqueta', qr: 'QR', logo: 'Logo' };
  const MAX_CAPAS = 60, MAX_PRENDAS = 6, MAX_TEXTO = 300, MIN_LADO = 200, MAX_LADO = 4000;
  const CAMPOS = {
    nombre: 'Nombre', marca: 'Marca', talla: 'Talla', estado: 'Estado', sello: 'Sello de estado', precio: 'Precio', antes: 'Precio antes',
    ahorro: 'Ahorro', medidas: 'Medidas', rango: 'Rango de precios', cuantas: 'Número de prendas', drop: 'Fecha del drop', dropNombre: 'Nombre del drop',
    ig: '@ de Instagram', web: 'Sitio web', contacto: '@ y web',
  };

  const uid = (p = 'd') => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const num = (v, min, max, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d; };
  const txt = (v, max = MAX_TEXTO) => String(v ?? '').replace(/[\u0000-\u0008\u000B-\u001F]/g, '').slice(0, max);
  const uno = (v, lista, d) => lista.includes(v) ? v : d;
  const copia = o => JSON.parse(JSON.stringify(o));
  const COLOR_OK = v => v === 'prenda' || v in CsMarca.COLORES || /^#[0-9a-f]{6}$/i.test(v || '');
  const col = (v, d) => COLOR_OK(v) ? v : d;
  const colOVacio = (v, d) => v === '' ? '' : col(v, d);
  // Solo fotos de Cloudinary (las del inventario y las subidas del panel)
  const urlFoto = u => /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/[^\s"'<>]{1,400}$/i.test(String(u || '')) ? String(u) : '';
  const urlWeb = u => /^https:\/\/[^\s"'<>]{3,300}$/i.test(String(u || '')) ? String(u) : '';

  // ── Capas ─────────────────────────────────────────────────
  function capa(c, W = 1080, H = 1350) {
    const tipo = c?.tipo in TIPOS ? c.tipo : null;
    if (!tipo) return null;
    const lim = Math.max(W, H) * 4;
    const b = {
      id: /^[a-z0-9]{3,30}$/i.test(c.id || '') ? c.id : uid('c'), tipo,
      rol: /^[a-z0-9]{1,20}$/i.test(c.rol || '') ? c.rol : '', nombre: txt(c.nombre, 40),
      x: num(c.x, -lim, lim, 0), y: num(c.y, -lim, lim, 0), w: num(c.w, 1, lim, 200), h: num(c.h, 1, lim, 200),
      rot: num(c.rot, -180, 180, 0), opac: num(c.opac, 0, 1, 1), oculta: !!c.oculta, bloqueada: !!c.bloqueada,
    };
    const prenda = c.prenda == null || c.prenda === '' ? null : num(Math.round(c.prenda), 0, MAX_PRENDAS - 1, 0);
    if (tipo === 'foto') Object.assign(b, {
      prenda: urlFoto(c.url) ? null : prenda ?? 0, i: num(Math.round(c.i), 0, 9, 0), url: urlFoto(c.url),
      ajuste: uno(c.ajuste, ['llenar', 'completa'], 'llenar'), fx: num(c.fx, 0, 1, 0.5), fy: num(c.fy, 0, 1, 0.5), zoom: num(c.zoom, 1, 4, 1),
      radio: num(c.radio, 0, 2000, 0), fondo: colOVacio(c.fondo, ''),
    });
    if (tipo === 'texto') Object.assign(b, {
      texto: txt(c.texto), estilo: uno(c.estilo, Object.keys(CsMarca.ESTILOS), 'dato'), tam: uno(c.tam, Object.keys(CsMarca.TAMANOS), 'normal'),
      color: col(c.color, 'blancoRoto'), alin: uno(c.alin, ['izq', 'centro', 'der'], 'izq'), valin: uno(c.valin, ['arriba', 'centro', 'abajo'], 'arriba'),
      mayus: !!c.mayus, italica: !!c.italica, tachado: !!c.tachado, prenda: prenda ?? 0,
    });
    if (tipo === 'forma') Object.assign(b, {
      figura: uno(c.figura, ['rect', 'circulo', 'linea', 'marco'], 'rect'), relleno: colOVacio(c.relleno, 'carbon'), borde: colOVacio(c.borde, ''),
      grosor: num(c.grosor, 0, 80, 0), radio: num(c.radio, 0, 2000, 0),
    });
    if (tipo === 'sello') Object.assign(b, {
      texto: txt(c.texto ?? '{sello}', 60), estilo: uno(c.estilo, ['circular', 'recta'], 'circular'), color: col(c.color, 'blancoRoto'),
      fondo: colOVacio(c.fondo, ''), prenda: prenda ?? 0,
    });
    if (tipo === 'badge') Object.assign(b, {
      texto: txt(c.texto ?? '{precio}', 60), letra: uno(c.letra, ['precio', 'etiqueta', 'dato'], 'precio'), fondo: colOVacio(c.fondo, 'blancoRoto'),
      color: col(c.color, 'negro'), radio: num(c.radio, 0, 2000, 999), tachado: !!c.tachado, prenda: prenda ?? 0,
    });
    if (tipo === 'qr') Object.assign(b, {
      destino: uno(c.destino, ['prenda', 'tienda', 'url'], 'tienda'), url: urlWeb(c.url), prenda: prenda ?? 0,
      color: col(c.color, 'negro'), fondo: col(c.fondo, 'blancoRoto'), leyenda: txt(c.leyenda ?? 'Escanéame', 30),
    });
    if (tipo === 'logo') Object.assign(b, { variante: uno(c.variante, ['blanco', 'negro'], 'blanco') });
    return b;
  }
  function lienzo(l, formato) {
    const f = FORMATOS[formato] || {};
    const w = Math.round(num(l?.w, MIN_LADO, MAX_LADO, f.w || 1080)), h = Math.round(num(l?.h, MIN_LADO, MAX_LADO, f.h || 1350));
    const capas = (Array.isArray(l?.capas) ? l.capas : []).slice(0, MAX_CAPAS * 2).map(c => capa(c, w, h)).filter(Boolean).slice(0, MAX_CAPAS);
    const vistos = new Set();
    for (const c of capas) { if (vistos.has(c.id)) c.id = uid('c'); vistos.add(c.id); }
    return { w, h, fondo: col(l?.fondo, 'negro'), capas };
  }
  const formatoOk = f => f in FORMATOS || /^libre[0-9]{0,2}$/.test(f || '');

  // ── Documento ─────────────────────────────────────────────
  function nuevo({ formato = '4:5', nombre = '' } = {}) {
    return { v: V, tipo: 'diseno', id: uid('d'), nombre, plantilla: '', variante: 'oscura', formato, prendas: [], dropId: '', lienzos: { [formato]: lienzo({}, formato) } };
  }
  function normalizar(d) {
    if (!d || typeof d !== 'object') throw Object.assign(new Error('El diseño está vacío o dañado.'), { usuario: true });
    const lienzos = {};
    for (const [f, l] of Object.entries(d.lienzos || {}).slice(0, 8)) if (formatoOk(f)) lienzos[f] = lienzo(l, f);
    if (!Object.keys(lienzos).length) lienzos['4:5'] = lienzo({}, '4:5');
    const formato = d.formato in lienzos ? d.formato : Object.keys(lienzos)[0];
    return {
      v: V, tipo: 'diseno', id: /^[a-z][a-z0-9]{4,39}$/i.test(d.id || '') ? d.id : uid('d'), nombre: txt(d.nombre, 80),
      plantilla: /^[a-z0-9]{0,20}$/i.test(d.plantilla || '') ? d.plantilla || '' : '', variante: uno(d.variante, ['oscura', 'crema', 'acento'], 'oscura'),
      formato, prendas: (Array.isArray(d.prendas) ? d.prendas : []).slice(0, MAX_PRENDAS).map(x => txt(x, 40)).filter(Boolean),
      dropId: txt(d.dropId, 40), lienzos,
    };
  }
  const actual = d => d.lienzos[d.formato];
  const buscar = (d, id) => actual(d).capas.find(c => c.id === id) || null;

  // ── Operaciones de capas (todas sobre el formato abierto) ─
  function agregar(d, c) {
    const L = actual(d);
    if (L.capas.length >= MAX_CAPAS) throw Object.assign(new Error(`Un diseño puede tener hasta ${MAX_CAPAS} capas.`), { usuario: true });
    const n = capa(c, L.w, L.h); L.capas.push(n); return n;
  }
  function quitar(d, ids) { const L = actual(d); L.capas = L.capas.filter(c => !ids.includes(c.id) || c.bloqueada); }
  function duplicar(d, ids) {
    const L = actual(d), nuevos = [];
    for (const id of ids) {
      const c = buscar(d, id); if (!c) continue;
      if (L.capas.length >= MAX_CAPAS) break;
      const n = { ...copia(c), id: uid('c'), rol: '', x: c.x + 24, y: c.y + 24, bloqueada: false };
      L.capas.splice(L.capas.indexOf(c) + 1, 0, n); nuevos.push(n.id);
    }
    return nuevos;
  }
  // a: 'subir' | 'bajar' | 'arriba' | 'abajo'
  function ordenar(d, id, a) {
    const L = actual(d), i = L.capas.findIndex(c => c.id === id); if (i < 0) return;
    const [c] = L.capas.splice(i, 1);
    const j = a === 'arriba' ? L.capas.length : a === 'abajo' ? 0 : a === 'subir' ? Math.min(L.capas.length, i + 1) : Math.max(0, i - 1);
    L.capas.splice(j, 0, c);
  }
  function caja(cs) {
    const x = Math.min(...cs.map(c => c.x)), y = Math.min(...cs.map(c => c.y));
    return { x, y, w: Math.max(...cs.map(c => c.x + c.w)) - x, h: Math.max(...cs.map(c => c.y + c.h)) - y };
  }
  // Con una capa se alinea al lienzo; con varias, entre ellas
  function alinear(d, ids, a) {
    const L = actual(d), cs = ids.map(id => buscar(d, id)).filter(c => c && !c.bloqueada); if (!cs.length) return;
    const r = cs.length === 1 ? { x: 0, y: 0, w: L.w, h: L.h } : caja(cs);
    for (const c of cs) {
      if (a === 'izq') c.x = r.x; if (a === 'der') c.x = r.x + r.w - c.w; if (a === 'centro') c.x = Math.round(r.x + (r.w - c.w) / 2);
      if (a === 'arriba') c.y = r.y; if (a === 'abajo') c.y = r.y + r.h - c.h; if (a === 'medio') c.y = Math.round(r.y + (r.h - c.h) / 2);
    }
  }
  function distribuir(d, ids, eje = 'h') {
    const cs = ids.map(id => buscar(d, id)).filter(c => c && !c.bloqueada); if (cs.length < 3) return;
    const k = eje === 'h' ? 'x' : 'y', t = eje === 'h' ? 'w' : 'h';
    cs.sort((a, b) => a[k] - b[k]);
    const ini = cs[0][k], fin = cs[cs.length - 1][k] + cs[cs.length - 1][t], ocupado = cs.reduce((s, c) => s + c[t], 0);
    const hueco = (fin - ini - ocupado) / (cs.length - 1);
    let p = ini; for (const c of cs) { c[k] = Math.round(p); p += c[t] + hueco; }
  }
  // Cambiar un texto lo cambia en los otros formatos (misma función en la plantilla)
  function propagar(d, c, props = ['texto']) {
    if (!c?.rol) return 0;
    let n = 0;
    for (const [f, L] of Object.entries(d.lienzos)) {
      if (f === d.formato) continue;
      for (const o of L.capas) if (o.rol === c.rol && o.tipo === c.tipo) { for (const p of props) if (p in c) o[p] = copia(c[p]); n++; }
    }
    return n;
  }

  // ── Campos ligados al inventario ──────────────────────────
  // ctx = { prendas:[obj|null], kit, drop, acento }
  function valor(campo, p, ctx) {
    const k = ctx.kit || CsMarca.kit();
    switch (campo) {
      case 'nombre': return p?.nombre || '';
      case 'marca': return p?.marca || '';
      case 'talla': return p?.talla || '';
      case 'estado': return p?.estado || '';
      case 'sello': return CsMarca.selloEstado(p?.estado);
      case 'precio': return CsMarca.precio(p);
      case 'antes': return CsMarca.hayRebaja(p) ? CsMarca.dinero(p.precioAnterior) : '';
      case 'ahorro': return CsMarca.hayRebaja(p) ? CsMarca.dinero(p.precioAnterior - p.precio_venta) : '';
      case 'medidas': return CsMarca.medidas(p);
      case 'rango': {
        const v = (ctx.prendas || []).filter(Boolean).map(x => Number(x.precio_venta)).filter(x => x > 0);
        if (!v.length) return '';
        const a = Math.min(...v), b = Math.max(...v);
        return a === b ? CsMarca.dinero(a) : `${CsMarca.dinero(a)} – ${CsMarca.dinero(b)}`;
      }
      case 'cuantas': { const n = (ctx.prendas || []).filter(Boolean).length; return n ? String(n) : ''; }
      case 'drop': return ctx.drop ? CsMarca.fechaDrop(ctx.drop.fecha) : '';
      case 'dropNombre': return ctx.drop?.nombre || '';
      case 'ig': return '@' + k.instagram;
      case 'web': return k.web;
      case 'contacto': return CsMarca.contacto(k);
    }
    return null;   // no es un campo: se deja como está
  }
  // Un trozo separado por " · " que lleva un campo vacío desaparece entero
  // ("Talla {talla}" sin talla no deja un "Talla" suelto).
  function resolver(texto, prendaIdx, ctx) {
    const p = (ctx.prendas || [])[prendaIdx || 0] || null;
    return String(texto || '').split('\n').map(linea => linea.split(' · ').map(trozo => {
      let vacio = false;
      const r = trozo.replace(/\{([a-zA-Z]+)\}/g, (m, campo) => { const v = valor(campo, p, ctx); if (v === null) return m; if (!v) vacio = true; return v; });
      return vacio ? null : r;
    }).filter(x => x !== null && x !== '').join(' · ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const tieneCampos = t => /\{(nombre|marca|talla|estado|sello|precio|antes|ahorro|medidas|rango|cuantas|drop|dropNombre|ig|web|contacto)\}/.test(t || '');
  function desligar(c, ctx) { if ('texto' in c) c.texto = resolver(c.texto, c.prenda, ctx); }

  // Prendas del diseño leídas del inventario actual (null si ya no existe)
  function prendasDe(d) {
    const inv = CsMarca.inventario();
    return d.prendas.map(id => inv.find(p => String(p.id) === String(id)) || null);
  }
  function avisos(d, prendas = prendasDe(d)) {
    const l = [];
    prendas.forEach((p, i) => {
      if (!p) l.push(`La prenda ${i + 1} ya no está en el inventario.`);
      else if (p.vendido && d.plantilla !== 'vendida') l.push(`"${p.nombre}" ya se vendió.`);
      else if (p.apartada && d.plantilla !== 'apartada') l.push(`"${p.nombre}" está apartada.`);
    });
    return l;
  }

  // ── Deshacer ──────────────────────────────────────────────
  class Historial {
    constructor(max = 150) { this.max = max; this.atras = []; this.adelante = []; }
    guardar(d, etiqueta = '') { const foto = JSON.stringify(d); if (this.atras.at(-1)?.foto === foto) return; this.atras.push({ foto, etiqueta }); if (this.atras.length > this.max) this.atras.shift(); this.adelante = []; }
    get puedeDeshacer() { return this.atras.length > 0; }
    get puedeRehacer() { return this.adelante.length > 0; }
    deshacer(d) { const x = this.atras.pop(); if (!x) return null; this.adelante.push({ foto: JSON.stringify(d), etiqueta: x.etiqueta }); return { d: JSON.parse(x.foto), etiqueta: x.etiqueta }; }
    rehacer(d) { const x = this.adelante.pop(); if (!x) return null; this.atras.push({ foto: JSON.stringify(d), etiqueta: x.etiqueta }); return { d: JSON.parse(x.foto), etiqueta: x.etiqueta }; }
    limpiar() { this.atras = []; this.adelante = []; }
  }

  return {
    V, FORMATOS, ORDEN, TIPOS, CAMPOS, MAX_CAPAS, MAX_PRENDAS, MIN_LADO, MAX_LADO,
    uid, num, txt, copia, urlFoto, urlWeb, capa, lienzo, nuevo, normalizar, actual, buscar,
    agregar, quitar, duplicar, ordenar, alinear, distribuir, caja, propagar,
    valor, resolver, tieneCampos, desligar, prendasDe, avisos, Historial,
  };
})();
