// ─────────────────────────────────────────────────────────────
//  js/panel/reelsproyecto.js — v60: proyectos, plantillas y recuperación
//
//   Tres cosas separadas:
//     1. PROYECTO  (lo que guardas): nombre, tipo de contenido, estilo,
//        formato, música y ajustes. Se guarda como borrador.
//     2. ESCENAS   (dentro del proyecto): una por prenda más inicio y cierre,
//        cada una con su duración, animaciones, fotos, textos y encuadre.
//     3. VIDEO MP4 (lo que sale): vive solo en memoria (IG.reel.blob). Nunca
//        se guarda dentro del proyecto; del último render solo se anotan
//        formato, duración, tamaño y si salió bien.
//
//   Dónde se guarda:
//     · En este navegador (IndexedDB) al instante: proyectos, plantillas,
//       audio propio y una copia de recuperación.
//     · En el servidor (MongoDB, colección igReelProyectos) cada pocos
//       segundos: proyectos y plantillas, para seguir en otro dispositivo.
//       El audio propio no se sube; en otro dispositivo se pide de nuevo.
// ─────────────────────────────────────────────────────────────
const RlProyecto = (() => {
  const DB = 'stmp-reels', VER = 1;
  let abierta = null;
  function base() {
    if (abierta) return abierta;
    abierta = new Promise((ok, mal) => {
      if (!window.indexedDB) return mal(new Error('Este navegador no guarda proyectos.'));
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const d = r.result; for (const t of ['proyectos', 'plantillas', 'audios', 'recuperacion']) if (!d.objectStoreNames.contains(t)) d.createObjectStore(t); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error || new Error('No se pudo abrir el almacén local.'));
    });
    abierta.catch(() => { abierta = null; });
    return abierta;
  }
  async function tx(tabla, modo, fn) {
    const d = await base();
    return new Promise((ok, mal) => {
      const t = d.transaction(tabla, modo), s = t.objectStore(tabla);
      let res; const r = fn(s);
      if (r) r.onsuccess = () => { res = r.result; };
      t.oncomplete = () => ok(res);
      t.onerror = t.onabort = () => mal(t.error || new Error('No se pudo guardar.'));
    });
  }
  const local = {
    get: (t, k) => tx(t, 'readonly', s => s.get(k)).catch(() => null),
    put: (t, k, v) => tx(t, 'readwrite', s => s.put(v, k)),
    del: (t, k) => tx(t, 'readwrite', s => s.delete(k)).catch(() => null),
    todos: t => tx(t, 'readonly', s => s.getAll()).catch(() => []),
  };

  // ── Modelo ──────────────────────────────────────────────────
  const CAMPOS = ['nombre', 'marca', 'talla', 'estado', 'precio', 'anterior', 'disponibilidad'];
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const txt = (v, n = 120) => v == null ? null : String(v).replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
  const num = (v, min, max, def) => { const x = Number(v); return Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : def; };
  const de = (v, opciones, def) => opciones.includes(v) ? v : def;

  function escenaNueva(prendaId, extra = {}) {
    return { id: uid('e'), prendaId: Number(prendaId), dur: null, entrada: 'auto', salida: 'auto', transicion: 'auto', movimiento: 'auto',
      fotos: null, modoFotos: 'auto', campos: null, textos: {}, ajustes: {}, posTexto: 'auto', ...extra };
  }
  function normEscena(e) {
    if (!e || !Number.isFinite(Number(e.prendaId))) return null;
    const campos = e.campos && typeof e.campos === 'object' ? Object.fromEntries(CAMPOS.filter(k => k in e.campos).map(k => [k, !!e.campos[k]])) : null;
    const ajustes = {};
    for (const [k, a] of Object.entries(e.ajustes || {}).slice(0, 8)) if (/^\d$/.test(k) && a) ajustes[k] = { escala: num(a.escala, .5, 2.5, 1), x: num(a.x, -1, 1, 0), y: num(a.y, -1, 1, 0) };
    return {
      id: txt(e.id, 30) || uid('e'), prendaId: Number(e.prendaId),
      dur: e.dur == null ? null : num(e.dur, .8, 15, null),
      entrada: de(e.entrada, ['auto', ...Object.keys(RL_ENTRADAS)], 'auto'),
      salida: de(e.salida, ['auto', ...Object.keys(RL_SALIDAS)], 'auto'),
      transicion: de(e.transicion, ['auto', ...Object.keys(RL_TRANSICIONES)], 'auto'),
      movimiento: de(e.movimiento, ['auto', ...Object.keys(RL_MOVIMIENTOS)], 'auto'),
      fotos: Array.isArray(e.fotos) ? [...new Set(e.fotos.map(Number).filter(n => n >= 0 && n < 10))].slice(0, 4) : null,
      modoFotos: de(e.modoFotos, ['auto', 'secuencia', 'collage', 'una'], 'auto'),
      campos, posTexto: de(e.posTexto, ['auto', 'arriba', 'abajo'], 'auto'),
      textos: { nombre: txt(e.textos?.nombre, 140), marca: txt(e.textos?.marca, 60), extra: txt(e.textos?.extra, 80) },
      ajustes,
    };
  }
  // Lo que se guarda del estado del estudio (sin video, sin fotos cargadas)
  const AJUSTES = ['estilo', 'plantilla', 'seg', 'fotos', 'produccion', 'formato', 'fps', 'calidad', 'velocidad', 'intensidad', 'transicion', 'tipografia', 'paleta', 'fondo', 'posTexto', 'durTotal', 'efectos'];
  function deEstudio(R) {
    return {
      v: 1, id: R.proyectoId || null, nombre: R.proyectoNombre || '',
      ajustes: Object.fromEntries(AJUSTES.map(k => [k, R[k]])),
      sel: [...(R.sel || [])],
      escenas: (R.escenas || []).map(normEscena).filter(Boolean),
      intro: { ...R.intro }, cierre: { ...R.cierre },
      audio: { ...R.audio, fuente: R.audio?.fuente ? { ...R.audio.fuente } : null },
      director: R.director ? { semilla: R.director.semilla, cuando: R.director.cuando } : null,
      ultimoRender: R.ultimoRender || null,
    };
  }
  function normProyecto(p) {
    if (!p || typeof p !== 'object') return null;
    const a = p.ajustes || {};
    const out = {
      v: 1, id: txt(p.id, 40), nombre: txt(p.nombre, 80) || '',
      ajustes: {
        estilo: de(a.estilo, Object.keys(RL_ESTILOS), 'nuevos'),
        plantilla: de(a.plantilla, Object.keys(RL_PLANTILLAS), 'galeria'),
        seg: num(a.seg, 1, 10, 2.6), fotos: num(a.fotos, 1, 4, 2),
        produccion: de(a.produccion, Object.keys(RL_PRODUCCION), 'clasico'),
        formato: de(a.formato, Object.keys(RL_FORMATOS), 'reels'),
        fps: de(Number(a.fps), [24, 30, 60], 30), calidad: de(a.calidad, Object.keys(RL_CALIDADES), 'alta'),
        velocidad: num(a.velocidad, .5, 2, 1), intensidad: num(a.intensidad, 0, 1, .6),
        transicion: de(a.transicion, ['auto', ...Object.keys(RL_TRANSICIONES)], 'auto'),
        tipografia: de(a.tipografia, ['auto', ...Object.keys(RL_TIPOS)], 'auto'),
        paleta: de(a.paleta, ['auto', ...Object.keys(RL_PALETAS)], 'auto'),
        fondo: de(a.fondo, ['auto', ...Object.keys(RL_FONDOS)], 'auto'),
        posTexto: de(a.posTexto, ['auto', 'arriba', 'abajo'], 'auto'),
        durTotal: a.durTotal ? num(a.durTotal, 5, 90, 0) : 0,
        efectos: de(a.efectos, ['auto', 'si', 'no'], 'auto'),
      },
      sel: (Array.isArray(p.sel) ? p.sel : []).map(Number).filter(Number.isFinite).slice(0, 10),
      escenas: (Array.isArray(p.escenas) ? p.escenas : []).slice(0, 20).map(normEscena).filter(Boolean),
      intro: { activa: p.intro?.activa !== false, dur: num(p.intro?.dur, 1, 8, RL.INTRO), titulo: txt(p.intro?.titulo, 60), sub: txt(p.intro?.sub, 90) },
      cierre: { activa: p.cierre?.activa !== false, dur: num(p.cierre?.dur, 1, 8, RL.OUTRO), titulo: txt(p.cierre?.titulo, 70), cta: txt(p.cierre?.cta, 60) },
      audio: normAudio(p.audio),
      director: p.director && typeof p.director === 'object' ? { semilla: num(p.director.semilla, 0, 1e9, 1), cuando: txt(p.director.cuando, 30) } : null,
      ultimoRender: p.ultimoRender && typeof p.ultimoRender === 'object' ? {
        ok: !!p.ultimoRender.ok, cuando: txt(p.ultimoRender.cuando, 30), formato: txt(p.ultimoRender.formato, 20), seg: num(p.ultimoRender.seg, 0, 600, 0),
        bytes: num(p.ultimoRender.bytes, 0, 2e9, 0), audio: txt(p.ultimoRender.audio, 10), error: txt(p.ultimoRender.error, 160) } : null,
    };
    return out;
  }
  function normAudio(a) {
    a = a && typeof a === 'object' ? a : {};
    const f = a.fuente && ['pista', 'propio'].includes(a.fuente.tipo) && a.fuente.id ? { tipo: a.fuente.tipo, id: txt(a.fuente.id, 60) } : null;
    return {
      fuente: f, nombre: txt(a.nombre, 80) || '', volumen: num(a.volumen, 0, 1.5, .8), inicio: num(a.inicio, 0, 600, 0),
      duracion: num(a.duracion, 0, 120, 0), fadeIn: num(a.fadeIn, 0, 8, .4), fadeOut: num(a.fadeOut, 0, 8, 1.2),
      ritmo: a.ritmo !== false, sfx: a.sfx === true, sfxVol: num(a.sfxVol, 0, 1, .45),
      ambiente: de(a.ambiente, ['', 'vinilo', 'cuarto'], ''), ambienteVol: num(a.ambienteVol, 0, 1, .5),
    };
  }
  // Proyecto → estado del estudio (no toca el video generado)
  function aEstudio(p, R) {
    p = normProyecto(p); if (!p) return false;
    Object.assign(R, p.ajustes);
    R.sel = new Set(p.sel);
    R.escenas = p.escenas;
    R.intro = p.intro; R.cierre = p.cierre; R.audio = p.audio;
    R.director = p.director; R.ultimoRender = p.ultimoRender;
    R.proyectoId = p.id; R.proyectoNombre = p.nombre;
    return true;
  }

  // ── Plantillas propias: estilo, animaciones, tipografía y ajustes (sin prendas) ──
  const DE_PLANTILLA = ['estilo', 'plantilla', 'seg', 'fotos', 'produccion', 'formato', 'fps', 'calidad', 'velocidad', 'intensidad', 'transicion', 'tipografia', 'paleta', 'fondo', 'posTexto', 'durTotal', 'efectos'];
  function plantillaDe(R, nombre) {
    const e0 = (R.escenas || [])[0] || {};
    return {
      v: 1, id: uid('t'), nombre: txt(nombre, 60) || 'Mi plantilla', creada: new Date().toISOString(),
      ajustes: Object.fromEntries(DE_PLANTILLA.map(k => [k, R[k]])),
      escena: { entrada: e0.entrada || 'auto', salida: e0.salida || 'auto', transicion: e0.transicion || 'auto', movimiento: e0.movimiento || 'auto', modoFotos: e0.modoFotos || 'auto', campos: e0.campos || null, posTexto: e0.posTexto || 'auto' },
      intro: { activa: R.intro?.activa !== false, dur: R.intro?.dur, titulo: R.intro?.titulo || null, sub: R.intro?.sub || null },
      cierre: { activa: R.cierre?.activa !== false, dur: R.cierre?.dur, titulo: R.cierre?.titulo || null, cta: R.cierre?.cta || null },
      audio: { ...normAudio(R.audio), fuente: R.audio?.fuente?.tipo === 'pista' ? { ...R.audio.fuente } : null, nombre: R.audio?.fuente?.tipo === 'pista' ? R.audio.nombre : '' },
    };
  }
  function aplicarPlantilla(t, R) {
    const p = normProyecto({ ajustes: t.ajustes, intro: t.intro, cierre: t.cierre, audio: t.audio });
    Object.assign(R, p.ajustes);
    R.intro = p.intro; R.cierre = p.cierre;
    R.audio = { ...p.audio, fuente: p.audio.fuente || R.audio?.fuente || null, nombre: p.audio.fuente ? p.audio.nombre : (R.audio?.nombre || '') };
    const e = normEscena({ prendaId: 0, ...(t.escena || {}) });
    R.escenas = (R.escenas || []).map(x => ({ ...x, entrada: e.entrada, salida: e.salida, transicion: e.transicion, movimiento: e.movimiento, modoFotos: e.modoFotos, campos: e.campos, posTexto: e.posTexto }));
  }

  // ── Servidor ────────────────────────────────────────────────
  async function servidor(op, datos) { return typeof igApi === 'function' ? igApi(op, datos) : Promise.reject(new Error('Sin servidor')); }
  async function listar() {
    const [locales, plantillasL] = await Promise.all([local.todos('proyectos'), local.todos('plantillas')]);
    let remotos = [], plantillasR = [], sinRed = false;
    try { const r = await servidor('ig-reel-proyectos'); remotos = r.proyectos || []; plantillasR = r.plantillas || []; } catch { sinRed = true; }
    const mezclar = (a, b) => {
      const m = new Map();
      for (const x of [...a, ...b]) { if (!x?.id) continue; const y = m.get(x.id); if (!y || String(x.actualizado || '') > String(y.actualizado || '')) m.set(x.id, x); }
      return [...m.values()].sort((x, y) => String(y.actualizado || '').localeCompare(String(x.actualizado || '')));
    };
    return { proyectos: mezclar(locales, remotos), plantillas: mezclar(plantillasL, plantillasR), sinRed };
  }
  async function guardar(R, { nombre, servidor: aServidor = true } = {}) {
    if (!R.proyectoId) R.proyectoId = uid('p');
    if (nombre != null) R.proyectoNombre = txt(nombre, 80) || '';
    if (!R.proyectoNombre) R.proyectoNombre = 'Reel ' + new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    const doc = { ...deEstudio(R), actualizado: new Date().toISOString() };
    await local.put('proyectos', doc.id, doc);
    let enNube = false;
    if (aServidor) { try { await servidor('ig-reel-proyecto', { tipo: 'proyecto', id: doc.id, nombre: doc.nombre, datos: doc }); enNube = true; } catch {} }
    return { doc, enNube };
  }
  async function abrir(id, R) {
    const l = await local.get('proyectos', id);
    let doc = l;
    try { const r = await servidor('ig-reel-proyectos', { id }); const s = (r.proyectos || []).find(x => x.id === id); if (s && (!l || String(s.actualizado) > String(l.actualizado || ''))) doc = s; } catch {}
    if (!doc) throw new Error('No se encontró ese proyecto.');
    return aEstudio(doc, R);
  }
  async function duplicar(id) {
    const { proyectos } = await listar();
    const p = proyectos.find(x => x.id === id); if (!p) throw new Error('No se encontró ese proyecto.');
    const doc = { ...normProyecto(p), id: uid('p'), nombre: (p.nombre || 'Reel') + ' (copia)', actualizado: new Date().toISOString(), ultimoRender: null };
    await local.put('proyectos', doc.id, doc);
    try { await servidor('ig-reel-proyecto', { tipo: 'proyecto', id: doc.id, nombre: doc.nombre, datos: doc }); } catch {}
    return doc;
  }
  async function borrar(id, tipo = 'proyecto') {
    await local.del(tipo === 'plantilla' ? 'plantillas' : 'proyectos', id);
    try { await servidor('ig-reel-proyecto-borrar', { id }); } catch {}
  }
  async function guardarPlantilla(R, nombre) {
    const t = { ...plantillaDe(R, nombre), actualizado: new Date().toISOString() };
    await local.put('plantillas', t.id, t);
    let enNube = false;
    try { await servidor('ig-reel-proyecto', { tipo: 'plantilla', id: t.id, nombre: t.nombre, datos: t }); enNube = true; } catch {}
    return { doc: t, enNube };
  }

  // ── Recuperación: copia automática del trabajo en curso ─────
  // La copia automática no pisa la anterior hasta que el estudio revisó si había algo
  // que recuperar (al abrir la página), ni guarda un proyecto vacío encima de uno con escenas.
  let tAuto = null, revisada = false;
  const recuperacionRevisada = () => { revisada = true; };
  function autoguardar(R, motivo = 'cambios') {
    if (!revisada) return;
    clearTimeout(tAuto);
    tAuto = setTimeout(() => { if ((R.escenas || []).length) recuperacion(R, motivo); }, 600);
  }
  async function recuperacion(R, motivo) {
    if (motivo !== 'cambios') clearTimeout(tAuto);   // que una copia automática pendiente no la pise
    try { await local.put('recuperacion', 'ultimo', { motivo, cuando: new Date().toISOString(), doc: deEstudio(R) }); } catch {}
  }
  const leerRecuperacion = () => local.get('recuperacion', 'ultimo');
  const borrarRecuperacion = () => local.del('recuperacion', 'ultimo');

  // ── Audio propio (solo en este dispositivo) ─────────────────
  async function guardarAudio(file) {
    if (!file) throw new Error('Elige un archivo de audio.');
    if (file.size > 40 * 1024 * 1024) throw new Error('El audio pesa más de 40 MB. Usa uno más corto o comprimido (MP3/M4A).');
    if (file.type && !/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|wav|ogg|oga|flac)$/i.test(file.name || '')) throw new Error('Ese archivo no es de audio.');
    const id = uid('a');
    await local.put('audios', id, { id, nombre: String(file.name || 'audio').slice(0, 80), tipo: file.type || '', blob: file, guardado: new Date().toISOString() });
    return { id, nombre: String(file.name || 'audio').slice(0, 80) };
  }
  const leerAudio = id => local.get('audios', id);

  return { CAMPOS, uid, escenaNueva, normEscena, normProyecto, normAudio, deEstudio, aEstudio, plantillaDe, aplicarPlantilla,
    listar, guardar, abrir, duplicar, borrar, guardarPlantilla, autoguardar, recuperacion, recuperacionRevisada, leerRecuperacion, borrarRecuperacion,
    guardarAudio, leerAudio, local };
})();
