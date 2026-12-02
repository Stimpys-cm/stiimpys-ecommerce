// ─────────────────────────────────────────────────────────────
//  js/estudio/estudiomedios.js — v61: Creative Studio · biblioteca de medios
//
//  · Almacén local (IndexedDB "stmp-estudio"): proyectos, archivos importados,
//    copias de recuperación y versiones. Los archivos pesados (videos, audio)
//    se quedan en este dispositivo; nunca van a la base de datos.
//  · Importar: valida tipo y tamaño, lee duración y medidas y hace miniatura.
//  · Fuentes para el motor: fotos del inventario (Cloudinary), archivos
//    locales, videos (un <video> por archivo) y música de audio/.
//  · Subida a Cloudinary: solo cuando la persona la pide, mostrando el peso.
// ─────────────────────────────────────────────────────────────
const CsMedios = (() => {
  // ── Almacén local ─────────────────────────────────────────
  const DB = 'stmp-estudio', VER = 1, TABLAS = ['proyectos', 'archivos', 'recuperacion', 'versiones'];
  let abierta = null;
  function base() {
    if (abierta) return abierta;
    abierta = new Promise((ok, mal) => {
      if (typeof indexedDB === 'undefined') return mal(new Error('Este navegador no tiene almacén local.'));
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const d = r.result; for (const t of TABLAS) if (!d.objectStoreNames.contains(t)) d.createObjectStore(t); };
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
      t.onerror = () => mal(t.error || new Error('Error del almacén local.'));
      t.onabort = () => mal(t.error || new Error('El almacén local está lleno o no se pudo escribir.'));
    });
  }
  const local = {
    get: (t, k) => tx(t, 'readonly', s => s.get(k)).catch(() => null),
    put: (t, k, v) => tx(t, 'readwrite', s => s.put(v, k)),
    del: (t, k) => tx(t, 'readwrite', s => s.delete(k)).catch(() => null),
    todos: t => tx(t, 'readonly', s => s.getAll()).catch(() => []),
    llaves: t => tx(t, 'readonly', s => s.getAllKeys()).catch(() => []),
  };
  async function espacio() {
    try { const e = await navigator.storage?.estimate?.(); return e ? { usado: e.usage || 0, total: e.quota || 0 } : null; } catch { return null; }
  }

  // ── Importar archivos ─────────────────────────────────────
  const LIMITES = { imagen: 30, video: 600, audio: 80 };   // MB
  const EXT = { imagen: /\.(jpe?g|png|webp|gif|avif)$/i, video: /\.(mp4|m4v|mov|webm)$/i, audio: /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac)$/i };
  function tipoDe(file) {
    const t = String(file.type || ''), n = String(file.name || '');
    if (/^image\/(jpeg|png|webp|gif|avif)$/.test(t) || (!t && EXT.imagen.test(n))) return 'imagen';
    if (/^video\//.test(t) || (!t && EXT.video.test(n)) || EXT.video.test(n)) return 'video';
    if (/^audio\//.test(t) || EXT.audio.test(n)) return 'audio';
    return null;
  }
  const mb = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
  const conTiempo = (p, ms, msg) => Promise.race([p, new Promise((_, mal) => setTimeout(() => mal(new Error(msg)), ms))]);
  // Lee medidas y duración con el propio navegador: si no lo puede leer, no lo acepta
  async function leerDatos(tipo, blob) {
    const url = URL.createObjectURL(blob);
    try {
      if (tipo === 'imagen') {
        const img = new Image(); img.decoding = 'async'; img.src = url;
        await conTiempo(img.decode(), 20000, 'La imagen tarda demasiado en abrir.');
        return { w: img.naturalWidth, h: img.naturalHeight, miniatura: await miniatura(img, img.naturalWidth, img.naturalHeight) };
      }
      const el = document.createElement(tipo === 'video' ? 'video' : 'audio');
      el.preload = 'metadata'; el.muted = true; el.playsInline = true; el.src = url;
      await conTiempo(new Promise((ok, mal) => { el.onloadedmetadata = ok; el.onerror = () => mal(new Error('formato')); }), 20000, 'formato');
      const dur = Number.isFinite(el.duration) ? el.duration : null;
      if (!dur) throw new Error('formato');
      if (tipo === 'audio') return { dur };
      if (!el.videoWidth) throw new Error('formato');
      // Miniatura: un cuadro del 10 % (o del segundo 1)
      let mini = null;
      try {
        el.currentTime = Math.min(1, dur * 0.1);
        await conTiempo(new Promise(ok => { el.onseeked = ok; }), 8000, 'x');
        mini = await miniatura(el, el.videoWidth, el.videoHeight);
      } catch {}
      return { dur, w: el.videoWidth, h: el.videoHeight, miniatura: mini, conAudio: tieneAudio(el) };
    } catch (e) {
      if (e.message === 'formato') throw new Error(tipo === 'video' ? 'Este navegador no puede abrir ese video. Usa MP4 (H.264) o WebM.' : 'Este navegador no puede abrir ese audio. Usa MP3, M4A o WAV.');
      throw e;
    } finally { URL.revokeObjectURL(url); }
  }
  function tieneAudio(v) {
    if (typeof v.mozHasAudio === 'boolean') return v.mozHasAudio;
    if (v.audioTracks) return v.audioTracks.length > 0;
    return null;   // no se sabe hasta intentar leerlo
  }
  async function miniatura(fuente, w, h) {
    try {
      const s = 160 / Math.max(w, h), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
      c.getContext('2d').drawImage(fuente, 0, 0, c.width, c.height);
      return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.7));
    } catch { return null; }
  }
  // Guarda el archivo en este dispositivo y devuelve el medio para el proyecto
  async function importar(file, { carpeta = '' } = {}) {
    if (!file) throw new Error('Elige un archivo.');
    const tipo = tipoDe(file);
    if (!tipo) throw new Error(`"${file.name}" no es foto, video ni audio compatible.`);
    if (file.size > LIMITES[tipo] * 1048576) throw new Error(`"${file.name}" pesa ${mb(file.size)}; el máximo para ${tipo === 'imagen' ? 'fotos' : tipo === 'video' ? 'videos' : 'audio'} es ${LIMITES[tipo]} MB.`);
    const lugar = await espacio();
    if (lugar && lugar.total && lugar.total - lugar.usado < file.size * 1.2) throw new Error('No queda espacio en este dispositivo para guardar ese archivo.');
    const datos = await leerDatos(tipo, file);
    const localId = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    await local.put('archivos', localId, { id: localId, nombre: String(file.name).slice(0, 120), tipo, mime: file.type || '', bytes: file.size, blob: file, miniatura: datos.miniatura || null, guardado: new Date().toISOString() });
    return { tipo, nombre: String(file.name).slice(0, 120), origen: 'local', localId, dur: datos.dur ?? null, w: datos.w || 0, h: datos.h || 0, bytes: file.size, mime: file.type || '', conAudio: datos.conAudio === true || (tipo === 'video' && datos.conAudio == null), carpeta };
  }
  async function archivo(localId) { return localId ? local.get('archivos', localId) : null; }
  async function borrarArchivo(localId) { olvidar(localId); return local.del('archivos', localId); }
  // Lista de archivos guardados (sin los datos), para la biblioteca
  async function archivos() {
    const l = await local.todos('archivos');
    return l.map(a => ({ id: a.id, nombre: a.nombre, tipo: a.tipo, mime: a.mime, bytes: a.bytes, guardado: a.guardado, subido: a.subido || '' }));
  }

  // ── Direcciones ──────────────────────────────────────────
  const urls = new Map();     // localId → objectURL
  async function urlLocal(localId, mini = false) {
    const k = localId + (mini ? ':m' : '');
    if (urls.has(k)) return urls.get(k);
    const a = await archivo(localId); if (!a) return null;
    const b = mini ? a.miniatura : a.blob; if (!b) return null;
    const u = URL.createObjectURL(b); urls.set(k, u); return u;
  }
  function olvidar(localId) { for (const k of [localId, localId + ':m']) { if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } } }
  // Foto de Cloudinary con la mejor calidad útil (sin pasarse de 2160 px)
  const urlNube = (u, w = 2160) => /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(u) ? u.replace('/image/upload/', `/image/upload/c_limit,w_${w},h_${w},q_auto:best,f_jpg/`) : u;
  const urlMiniNube = u => /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(u) ? u.replace('/image/upload/', '/image/upload/c_fill,w_160,h_200,q_auto,f_jpg/') : u;
  async function urlDe(m, { mini = false } = {}) {
    if (!m) return null;
    if (m.origen === 'local' || (m.origen === 'nube' && m.localId && !mini && await archivo(m.localId))) return urlLocal(m.localId, mini);
    if (m.origen === 'biblioteca') return null;
    return mini && m.tipo === 'imagen' ? urlMiniNube(m.url) : m.tipo === 'imagen' ? urlNube(m.url) : m.url;
  }

  // ── Fuentes para el motor ─────────────────────────────────
  const imagenes = new Map();   // medio.id → { img, w, h } | Promise
  const videos = new Map();     // medio.id → <video>
  function cargarImagen(m) {
    if (imagenes.has(m.id)) return imagenes.get(m.id);
    const p = (async () => {
      const u = await urlDe(m); if (!u) throw new Error(`Falta el archivo "${m.nombre}" en este dispositivo.`);
      const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async'; img.src = u;
      await conTiempo(img.decode(), 30000, `La foto "${m.nombre}" no cargó.`);
      const r = { img, w: img.naturalWidth, h: img.naturalHeight };
      imagenes.set(m.id, r); return r;
    })();
    imagenes.set(m.id, p);
    p.catch(() => imagenes.delete(m.id));
    return p;
  }
  // Ya cargada (para dibujar sin esperar); si no, la pide y devuelve null
  function imagenLista(m) {
    const x = imagenes.get(m.id);
    if (x && !(x instanceof Promise)) return x;
    if (!x) cargarImagen(m).catch(() => {});
    return null;
  }
  async function cargarVideo(m) {
    if (videos.has(m.id)) { const v = videos.get(m.id); if (v.readyState >= 1) return v; }
    const u = await urlDe(m); if (!u) throw new Error(`Falta el video "${m.nombre}" en este dispositivo.`);
    let v = videos.get(m.id);
    if (!v) {
      v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
      v.src = u; videos.set(m.id, v);
    }
    if (v.readyState < 1) await conTiempo(new Promise((ok, mal) => { v.addEventListener('loadedmetadata', ok, { once: true }); v.addEventListener('error', () => mal(new Error(`El video "${m.nombre}" no se pudo abrir.`)), { once: true }); }), 30000, `El video "${m.nombre}" tarda demasiado.`);
    return v;
  }
  const videoListo = m => videos.get(m.id) || null;
  // v61 Fase 2: el archivo del video y su índice de cuadros (mp4box), para leerlo cuadro exacto con WebCodecs.
  // null si no es MP4/MOV o el navegador no puede decodificarlo (entonces se usa el <video>).
  const decodificables = new Map();
  function decodificable(m) {
    if (m.tipo !== 'video' || typeof CsVideo === 'undefined') return Promise.resolve(null);
    const k = m.id + '|' + (m.localId || m.url);
    if (!decodificables.has(k)) decodificables.set(k, (async () => {
      let blob = null;
      const a = m.localId ? await archivo(m.localId) : null;
      if (a?.blob) blob = a.blob;
      else if (m.url) { const r = await fetch(m.url); if (!r.ok) return null; blob = await r.blob(); }
      if (!blob) return null;
      const info = await CsVideo.analizar(blob);
      if (!info || !(await CsVideo.soporta(info))) return null;
      return { blob, info };
    })().catch(() => null));
    return decodificables.get(k);
  }
  // Lleva el video a un tiempo exacto y espera a que el cuadro esté listo
  async function irA(v, t) {
    t = Math.max(0, Math.min(t, (v.duration || t) - 0.001));
    if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2) return;
    await new Promise(ok => {
      let hecho = false; const listo = () => { if (!hecho) { hecho = true; ok(); } };
      v.addEventListener('seeked', listo, { once: true });
      setTimeout(listo, 4000);
      v.currentTime = t;
    });
    if (v.readyState < 2) await new Promise(ok => { v.addEventListener('loadeddata', ok, { once: true }); setTimeout(ok, 2000); });
  }
  // Proveedor de imágenes para CsMotor en el panel (vista previa)
  function proveedor(P) {
    return {
      fuente(c) {
        const m = CsModelo.medio(P, c.medio); if (!m) return null;
        if (c.tipo === 'imagen') return imagenLista(m);
        if (c.tipo === 'video') {
          const v = videoListo(m);
          if (!v) { cargarVideo(m).catch(() => {}); return null; }
          return v.readyState >= 2 ? { img: v, w: v.videoWidth, h: v.videoHeight } : null;
        }
        return null;
      },
    };
  }
  // Suelta lo que ya no usa el proyecto (memoria)
  function liberar(P) {
    const usados = new Set(P ? P.medios.map(m => m.id) : []);
    for (const [id, v] of videos) if (!usados.has(id)) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} videos.delete(id); }
    for (const id of [...imagenes.keys()]) if (!usados.has(id)) imagenes.delete(id);
    if (!P) for (const k of [...urls.keys()]) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); }
  }

  // ── Inventario y música ───────────────────────────────────
  function prendas(buscar = '') {
    const q = String(buscar).trim().toLowerCase();
    const base = typeof rlCatalogo === 'function' ? rlCatalogo() : (typeof getDB === 'function' ? getDB().filter(p => !p.vendido && !p.oculto) : []);
    return base.filter(p => (p.imagenes || []).some(Boolean) && (!q || `${p.nombre} ${p.marca || ''} ${p.talla || ''} ${p.categoria || ''}`.toLowerCase().includes(q))).slice(0, 120);
  }
  function medioDePrenda(p, i) {
    return { tipo: 'imagen', origen: 'inventario', url: p.imagenes[i], prendaId: p.id, nombre: `${p.nombre || 'Prenda'}${i ? ' · foto ' + (i + 1) : ''}` };
  }
  async function musica() {
    if (typeof RlAudio === 'undefined') return [];
    const l = await RlAudio.biblioteca();
    return l.map(x => ({ tipo: 'audio', origen: 'biblioteca', pistaId: x.id, nombre: x.titulo, autor: x.autor, licencia: x.licencia, bpm: x.bpm, dur: x.tipo === 'generada' ? 64 : null }));
  }

  // ── Subir a Cloudinary (solo si la persona lo pide) ───────
  const MAX_NUBE = 100;   // MB: lo más que acepta una subida simple de Cloudinary en el plan gratis
  async function subirANube(m) {
    const a = await archivo(m.localId); if (!a?.blob) throw new Error('Ese archivo ya no está en este dispositivo.');
    if (a.bytes > MAX_NUBE * 1048576) throw new Error(`Pesa ${mb(a.bytes)}; Cloudinary acepta hasta ${MAX_NUBE} MB por archivo.`);
    if (typeof igApi !== 'function' || typeof rlSubir !== 'function') throw new Error('La subida no está disponible aquí.');
    const f = await igApi('ig-firma-video', {});
    const url = await rlSubir(f, a.blob, a.nombre, m.tipo === 'imagen' ? 'image' : 'video');
    await local.put('archivos', a.id, { ...a, subido: url });
    return url;
  }

  return { local, espacio, LIMITES, MAX_NUBE, mb, tipoDe, importar, archivo, archivos, borrarArchivo, urlDe, urlNube,
    cargarImagen, imagenLista, cargarVideo, videoListo, decodificable, irA, proveedor, liberar, olvidar, prendas, medioDePrenda, musica, subirANube };
})();
