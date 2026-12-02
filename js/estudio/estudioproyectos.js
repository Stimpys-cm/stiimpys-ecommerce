// ─────────────────────────────────────────────────────────────
//  js/estudio/estudioproyectos.js — v61: Creative Studio · proyectos
//
//  · Guardar: en este dispositivo (IndexedDB) y en el servidor
//    (igReelProyectos, tipo "estudio"; solo la línea de tiempo y ajustes,
//    nunca los archivos pesados).
//  · Autoguardado cada pocos segundos y copia de recuperación por si se cierra
//    la página o falla una exportación.
//  · Versiones: cada "Guardar" deja una versión (las últimas 20).
//  · Exportar / importar el proyecto como archivo .json.
//  · Abrir un proyecto del Modo rápido (V60) como clips editables.
// ─────────────────────────────────────────────────────────────
const CsProyectos = (() => {
  const L = () => CsMedios.local;
  const servidor = (op, datos) => typeof igApi === 'function' ? igApi(op, datos) : Promise.reject(new Error('Sin servidor'));
  const MAX_VERSIONES = 20;

  async function listar() {
    const locales = (await L().todos('proyectos')).filter(p => p?.v === 2);
    let remotos = [], sinRed = false;
    try { const r = await servidor('ig-reel-proyectos'); remotos = (r.estudio || []).filter(p => p?.v === 2); } catch { sinRed = true; }
    const m = new Map();
    for (const x of [...locales, ...remotos]) { if (!x?.id) continue; const y = m.get(x.id); if (!y || String(x.actualizado || '') > String(y.actualizado || '')) m.set(x.id, x); }
    return { proyectos: [...m.values()].sort((a, b) => String(b.actualizado || '').localeCompare(String(a.actualizado || ''))), sinRed };
  }
  // Guarda en el dispositivo y, si se puede, en el servidor. Devuelve si llegó a la nube.
  async function guardar(P, { version = false, nube = true } = {}) {
    if (!P.nombre) P.nombre = 'Proyecto ' + new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
    P.actualizado = new Date().toISOString();
    const doc = CsModelo.copia(P);
    await L().put('proyectos', doc.id, doc);
    if (version) await guardarVersion(doc);
    let enNube = false;
    if (nube) {
      const peso = JSON.stringify(doc).length;
      if (peso > 145000) throw new Error('El proyecto quedó muy grande para guardarse en el servidor (se guardó en este dispositivo).');
      try { await servidor('ig-reel-proyecto', { tipo: 'estudio', id: doc.id, nombre: doc.nombre, datos: doc }); enNube = true; } catch {}
    }
    return { enNube };
  }
  async function abrir(id) {
    const { proyectos } = await listar();
    const doc = proyectos.find(p => p.id === id) || await L().get('proyectos', id);
    if (!doc) throw new Error('No se encontró ese proyecto.');
    return CsModelo.normalizar(doc);
  }
  async function duplicar(id) {
    const P = await abrir(id);
    const n = CsModelo.normalizar({ ...CsModelo.copia(P), id: CsModelo.uid('s'), nombre: (P.nombre || 'Proyecto') + ' (copia)', creado: new Date().toISOString() });
    await guardar(n);
    return n;
  }
  async function borrar(id) {
    await L().del('proyectos', id);
    for (const k of await L().llaves('versiones')) if (String(k).startsWith(id + '@')) await L().del('versiones', k);
    try { await servidor('ig-reel-proyecto-borrar', { id }); } catch {}
  }

  // ── Versiones ─────────────────────────────────────────────
  async function guardarVersion(doc) {
    await L().put('versiones', `${doc.id}@${doc.actualizado}`, { id: doc.id, cuando: doc.actualizado, nombre: doc.nombre, clips: doc.clips.length, doc });
    const mias = (await L().llaves('versiones')).filter(k => String(k).startsWith(doc.id + '@')).sort();
    for (const k of mias.slice(0, Math.max(0, mias.length - MAX_VERSIONES))) await L().del('versiones', k);
  }
  async function versiones(id) {
    const todas = await L().todos('versiones');
    return todas.filter(v => v.id === id).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando))).map(v => ({ cuando: v.cuando, clips: v.clips, clave: `${v.id}@${v.cuando}` }));
  }
  async function abrirVersion(clave) { const v = await L().get('versiones', clave); if (!v) throw new Error('Esa versión ya no está.'); return CsModelo.normalizar(v.doc); }

  // ── Autoguardado y recuperación ───────────────────────────
  let tLocal = null, tNube = null, revisada = false;
  const recuperacionRevisada = () => { revisada = true; };
  function autoguardar(P, { nube = false } = {}) {
    if (!revisada) return;
    clearTimeout(tLocal);
    tLocal = setTimeout(() => { if (P.clips.length) recuperacion(P, 'cambios'); }, 800);
    if (nube && P.nombre) { clearTimeout(tNube); tNube = setTimeout(() => guardar(P).catch(() => {}), 8000); }
  }
  async function recuperacion(P, motivo) {
    if (motivo !== 'cambios') clearTimeout(tLocal);
    try { await L().put('recuperacion', 'ultimo', { motivo, cuando: new Date().toISOString(), doc: CsModelo.copia(P) }); } catch {}
  }
  const leerRecuperacion = () => L().get('recuperacion', 'ultimo');
  const borrarRecuperacion = () => L().del('recuperacion', 'ultimo');

  // ── Archivo .json ─────────────────────────────────────────
  function aArchivo(P) {
    const doc = { formato: 'stmpys-creative-studio', ...CsModelo.copia(P) };
    return new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' });
  }
  async function deArchivo(file) {
    if (!file || file.size > 2e6) throw new Error('Ese archivo no es un proyecto (o pesa demasiado).');
    let doc; try { doc = JSON.parse(await file.text()); } catch { throw new Error('Ese archivo no es un proyecto válido.'); }
    const P = CsModelo.normalizar(doc);
    P.id = CsModelo.uid('s'); P.nombre = (P.nombre || 'Proyecto') + ' (importado)';
    const faltan = [];
    for (const m of P.medios) if (m.origen === 'local' && !(await CsMedios.archivo(m.localId))) faltan.push(m.nombre);
    return { P, faltan };
  }

  // ── Del Modo rápido (V60) al editor ───────────────────────
  // Cada parte del Reel se vuelve clips normales: color de fondo, fotos y textos con
  // los datos reales de la prenda, y la música en su pista. Todo queda editable.
  async function deModoRapido() {
    if (typeof rlArmado !== 'function' || typeof IG === 'undefined') throw new Error('El Modo rápido no está disponible.');
    const R = IG.reel;
    const A = rlArmado(await rlPreparar());
    if (!A.items.length) throw new Error('Elige prendas en el Modo rápido primero.');
    const formato = R.formato === 'feed' ? 'feed' : 'reels';
    const P = CsModelo.nuevoProyecto({ nombre: (R.proyectoNombre || 'Reel') + ' (editor)', formato, fps: [24, 30, 60].includes(Number(R.fps)) ? Number(R.fps) : 30 });
    const [pTexto, pFotos, pAudio] = P.pistas;
    pTexto.nombre = 'Textos'; pFotos.nombre = 'Fotos';
    const H = P.h, abajo = formato === 'feed' ? 0.3 : 0.24;   // textos abajo, dentro de la zona segura
    const texto = (contenido, inicio, dur, extra) => CsModelo.agregarClip(P, { tipo: 'texto', inicio, dur, nombre: contenido.slice(0, 40), texto: { contenido, ...extra.texto }, t: extra.t || {}, fundido: { entrada: 0.25, salida: 0.2 } }, { pista: pTexto.id, inicio });
    const fondo = '#111111';
    const dinero = n => '$' + Number(n).toLocaleString('es-MX', { maximumFractionDigits: 0 });
    for (const s of A.linea.segs) {
      const t0 = CsModelo.r3(s.t0), dur = CsModelo.r3(s.dur);
      if (s.tipo === 'intro' || s.tipo === 'cierre') {
        CsModelo.agregarClip(P, { tipo: 'color', color: fondo, inicio: t0, dur, nombre: s.tipo === 'intro' ? 'Inicio' : 'Cierre' }, { pista: pFotos.id, inicio: t0 });
        const tit = s.tipo === 'intro' ? A.textos.introTitulo : A.textos.cierreTitulo;
        const sub = s.tipo === 'intro' ? A.textos.introSub : (A.textos.cierreCta || A.sitio || '');
        if (tit) texto(tit, t0, dur * (sub ? 0.5 : 1), { texto: { fuente: 'Playfair Display', tam: 120, peso: 600 }, t: { y: -60 } });
        if (sub) texto(sub, CsModelo.r3(t0 + dur * 0.5), CsModelo.r3(dur * 0.5), { texto: { fuente: 'DM Sans', tam: 54, peso: 500 }, t: { y: 40 } });
        continue;
      }
      const it = A.items[s.i]; if (!it) continue;
      const p = it.orig, idx = (it.indices || [0]).filter(i => p.imagenes?.[i] && CsModelo.normMedio(CsMedios.medioDePrenda(p, i))?.url);
      if (idx.length) {
        const parte = CsModelo.r3(dur / idx.length);
        idx.forEach((i, j) => {
          const m = CsModelo.agregarMedio(P, CsMedios.medioDePrenda(p, i));
          const ini = CsModelo.r3(t0 + parte * j);
          CsModelo.agregarClip(P, { tipo: 'imagen', medio: m.id, inicio: ini, dur: j === idx.length - 1 ? CsModelo.r3(t0 + dur - ini) : parte, nombre: p.nombre, t: { ajuste: 'contener', escala: 0.9, y: -H * 0.06 }, fundido: { entrada: j ? 0 : 0.2 } }, { pista: pFotos.id, inicio: ini });
        });
      } else CsModelo.agregarClip(P, { tipo: 'color', color: fondo, inicio: t0, dur, nombre: p.nombre }, { pista: pFotos.id, inicio: t0 });
      // Textos con los datos reales (respeta los campos que estaban apagados)
      const v = it.p;
      const linea1 = [v.marca, v.talla ? 'Talla ' + v.talla : '', v.estado].filter(Boolean).join(' · ');
      const precio = Number(v.precio_venta) > 0 && it.campos.precio ? dinero(v.precio_venta) + (Number(v.precioAnterior) > Number(v.precio_venta) ? `  (antes ${dinero(v.precioAnterior)})` : '') : '';
      const bloque = [v.nombre, linea1, precio, it.extra].filter(Boolean).join('\n');
      if (bloque) texto(bloque, t0, dur, { texto: { fuente: 'DM Sans', tam: 54, peso: 600, interlineado: 1.3 }, t: { y: H * abajo } });
    }
    // Música del Modo rápido
    const a = R.audio || {};
    const total = CsModelo.duracion(P);
    if (a.fuente) {
      let m = null;
      if (a.fuente.tipo === 'pista') {
        const pi = (await RlAudio.biblioteca()).find(x => x.id === a.fuente.id);
        if (pi) m = CsModelo.agregarMedio(P, { tipo: 'audio', origen: 'biblioteca', pistaId: pi.id, nombre: pi.titulo, dur: pi.tipo === 'generada' ? 64 : null });
      } else if (a.fuente.tipo === 'propio' && typeof RlProyecto !== 'undefined') {
        const g = await RlProyecto.leerAudio(a.fuente.id);
        if (g?.blob) m = CsModelo.agregarMedio(P, await CsMedios.importar(new File([g.blob], g.nombre || 'audio', { type: g.tipo || g.blob.type || 'audio/mpeg' })));
      }
      if (m) {
        if (m.dur == null) { const b = await CsAudio.bufferDe(m).catch(() => null); if (b) m.dur = CsModelo.r3(b.duration); }
        const entrada = Math.min(a.inicio || 0, Math.max(0, (m.dur || 64) - 1));
        CsModelo.agregarClip(P, { tipo: 'audio', medio: m.id, entrada, dur: Math.min(a.duracion > 0 ? a.duracion : total, (m.dur || 64) - entrada), nombre: m.nombre, audio: { volumen: a.volumen ?? 0.8, fadeIn: a.fadeIn || 0, fadeOut: a.fadeOut || 0 } }, { pista: pAudio.id, inicio: 0 });
      }
    }
    return P;
  }
  return { listar, guardar, abrir, duplicar, borrar, versiones, abrirVersion, autoguardar, recuperacion, recuperacionRevisada, leerRecuperacion, borrarRecuperacion, aArchivo, deArchivo, deModoRapido };
})();
