// ─────────────────────────────────────────────────────────────
//  js/estudio/estudioexportar.js — v61: Creative Studio · exportar MP4
//
//  1. Copia el proyecto (lo que edites mientras exporta no cambia el video).
//  2. Carga fotos, videos y letras que usa el rango.
//  3. Mezcla el audio y lo codifica (AAC, u Opus si el navegador no tiene AAC).
//  4. Dibuja y codifica cada cuadro en el worker (js/dist/estudioworker.js);
//     el panel solo le pasa los cuadros de video. Si el navegador no tiene
//     OffscreenCanvas o WebCodecs en workers, se hace aquí mismo, cediendo el
//     control cada pocos milisegundos para que la página no se congele.
//  5. Revisa el archivo: todos los cuadros, el audio si se pidió y el tamaño.
//     Nunca da por bueno un archivo incompleto.
// ─────────────────────────────────────────────────────────────
const CsExportar = (() => {
  const CALIDADES = { estandar: { nombre: 'Estándar', mbps: 6 }, alta: { nombre: 'Alta', mbps: 10 }, maxima: { nombre: 'Máxima', mbps: 16 } };
  const RESOLUCIONES = { 1080: { nombre: '1080p', s: 1 }, 720: { nombre: '720p', s: 2 / 3 } };
  const par = x => Math.max(2, Math.round(x / 2) * 2);
  function opciones(P, { resolucion = '1080', fps = P.fps, calidad = 'alta', mbps = null, usarMarcas = false, audio = true } = {}) {
    const R = RESOLUCIONES[resolucion] || RESOLUCIONES[1080];
    const w = par(P.w * R.s), h = par(P.h * R.s);
    fps = CsModelo.FPS.includes(Number(fps)) ? Number(fps) : 30;
    const base = Number(mbps) > 0 ? Math.min(60, Number(mbps)) : (CALIDADES[calidad] || CALIDADES.alta).mbps;
    // La calidad se mide para 1080×1920 a 30 fps; se ajusta al área y a los fps
    const bitrate = Math.round((Number(mbps) > 0 ? base : base * (w * h) / (1080 * 1920) * Math.sqrt(fps / 30)) * 1e6);
    const { desde, hasta } = CsModelo.rango(P, usarMarcas);
    const cuadros = Math.max(0, Math.round((hasta - desde) * fps));
    return { w, h, fps, bitrate, desde, hasta, cuadros, audio: !!audio, resolucion: String(resolucion), calidad };
  }
  // Peso aproximado: video + audio (192 kbps)
  const estimar = op => Math.round((op.bitrate + (op.audio ? 192000 : 0)) * (op.hasta - op.desde) / 8);
  // ¿Puede este navegador codificar H.264 a ese tamaño y esos fps? (para no ofrecer lo que no sale)
  const cacheSoporte = new Map();
  function soporta(w, h, fps) {
    const k = `${w}x${h}@${fps}`;
    if (!cacheSoporte.has(k)) cacheSoporte.set(k, (async () => {
      if (typeof VideoEncoder === 'undefined') return typeof MediaRecorder !== 'undefined' ? 'grabacion' : false;
      const grande = w * h > 1920 * 1088 || fps > 30;
      for (const codec of grande ? ['avc1.42e033', 'avc1.4d0033', 'avc1.640033', 'avc1.42e02a', 'avc1.64002a'] : ['avc1.42e028', 'avc1.4d0028', 'avc1.640028'])
        try { if ((await VideoEncoder.isConfigSupported({ codec, width: w, height: h, framerate: fps, bitrate: 8e6 })).supported) return 'webcodecs'; } catch {}
      return false;
    })());
    return cacheSoporte.get(k);
  }

  // ── Preparar ──────────────────────────────────────────────
  async function fuentesListas(P) {
    if (!document.fonts?.load) return;
    const pedidas = new Set(P.clips.filter(c => c.tipo === 'texto').map(c => CsMotor.fuenteCss({ ...c.texto, tam: 40 })));
    await Promise.all([...pedidas].map(f => document.fonts.load(f).catch(() => {})));
  }
  async function preparar(P, op, avance) {
    const ids = CsMotor.mediosUsados(P, op.desde, op.hasta);
    const fotos = new Map(), videos = new Map(), archivos = new Map(), faltan = [];
    let i = 0;
    for (const id of ids) {
      const m = CsModelo.medio(P, id); if (!m) continue;
      try {
        if (m.tipo === 'imagen') fotos.set(id, await CsMedios.cargarImagen(m));
        else if (m.tipo === 'video') {
          // v61 Fase 2: MP4/MOV se leen cuadro exacto (WebCodecs); el <video> queda de respaldo
          const x = await CsMedios.decodificable(m);
          if (x) archivos.set(id, x); else videos.set(id, await CsMedios.cargarVideo(m));
        }
      } catch (e) { faltan.push(e.message); }
      avance?.(++i / Math.max(1, ids.length) * 0.05, 'Cargando archivos…');
    }
    if (faltan.length) throw new Error(faltan[0] + (faltan.length > 1 ? ` (y ${faltan.length - 1} más)` : ''));
    await fuentesListas(P);
    return { fotos, videos, archivos };
  }
  // Clips de video visibles en t, con su cuadro ya en el <video>
  async function cuadrosDeVideo(P, t, videos, comoBitmap, propios) {
    const out = {};
    for (const c of CsModelo.visiblesEn(P, t)) {
      if (c.tipo !== 'video' || propios?.has(c.medio)) continue;
      const v = videos.get(c.medio); if (!v) continue;
      await CsMedios.irA(v, CsModelo.tiempoMedio(c, t));
      out[c.id] = comoBitmap ? await createImageBitmap(v) : { img: v, w: v.videoWidth, h: v.videoHeight };
    }
    return out;
  }
  // v61 Fase 2: cuadros exactos de los videos decodificables (en la página, respaldo sin worker)
  async function cuadrosPropios(P, t, archivos, lectores) {
    const out = {};
    for (const c of CsModelo.visiblesEn(P, t)) {
      if (c.tipo !== 'video' || !archivos.has(c.medio)) continue;
      let L = lectores.get(c.id);
      if (!L) { const x = archivos.get(c.medio); L = new CsVideo.Lector(x.blob, x.info); if (!(await L.iniciar())) continue; lectores.set(c.id, L); }
      const fr = await L.cuadro(CsModelo.tiempoMedio(c, t));
      out[c.id] = { img: fr, w: fr.displayWidth, h: fr.displayHeight, rot: L.info.rot };
    }
    for (const [id, L] of lectores) { const c = CsModelo.clip(P, id); if (!c || t >= c.inicio + c.dur) { L.cerrar(); lectores.delete(id); } }
    return out;
  }
  // Audio: mezcla + codificación (en el panel: OfflineAudioContext no existe en workers)
  async function prepararAudio(P, op, avisos, avance, cancelado) {
    if (!op.audio) return null;
    const buf = await CsAudio.mezclar(P, { desde: op.desde, hasta: op.hasta });
    CsAudio.leerAvisos().forEach(a => avisos.push(a));
    if (!buf) return null;
    const codec = typeof RlAudio !== 'undefined' ? await RlAudio.soporte() : null;
    if (!codec) { avisos.push('Este navegador no codifica audio dentro del MP4: el video sale sin sonido y puedes bajar el audio aparte (WAV).'); return { wav: buf }; }
    const trozos = []; let desc = null;
    const juntar = { agregarAudio(ch, meta) {
      const d = new Uint8Array(ch.byteLength); ch.copyTo(d);
      trozos.push({ datos: d.buffer, ts: ch.timestamp, dur: ch.duration });
      if (!desc && meta?.decoderConfig?.description) { const x = meta.decoderConfig.description; desc = (x instanceof ArrayBuffer ? x : x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)).slice(0); }
    } };
    await RlAudio.codificar(buf, juntar, codec, x => avance?.(0.05 + x * 0.05, 'Preparando el audio…'), cancelado);
    return { codec, trozos, desc, wav: buf };
  }

  // ── En el worker ──────────────────────────────────────────
  let urlWorker = null;
  const ponerWorker = u => { urlWorker = u; };
  function canal(w) {
    const st = { hechos: 0, error: null, archivo: null, listo: null };
    const oyentes = new Set();
    const avisar = () => oyentes.forEach(f => f());
    w.onmessage = ev => { const m = ev.data || {}; if (m.tipo === 'hecho') st.hechos++; else if (m.tipo === 'error') st.error = m; else if (m.tipo === 'archivo') st.archivo = m; else if (m.tipo === 'listo') st.listo = m; avisar(); };
    w.onerror = e => { st.error = { mensaje: e.message || 'El proceso de exportación se cerró (¿falta memoria?).' }; avisar(); };
    st.esperar = (cond, ms = 120000) => new Promise((ok, mal) => {
      const reloj = setTimeout(() => { oyentes.delete(f); mal(new Error('tiempo')); }, ms);
      const f = () => { if (cond() || st.error) { clearTimeout(reloj); oyentes.delete(f); ok(); } };
      oyentes.add(f); f();
    });
    return st;
  }
  async function enWorker(P, op, prep, sonido, avance, cancelado) {
    if (!urlWorker || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return null;
    let w;
    try { w = new Worker(urlWorker); } catch { return null; }
    const st = canal(w);
    try {
      const fotos = {}, transf = [];
      for (const [id, f] of prep.fotos) { const bm = await createImageBitmap(f.img); fotos[id] = bm; transf.push(bm); }
      const audio = sonido?.codec ? { codec: sonido.codec, sampleRate: CsAudio.SR, canales: 2 } : null;
      const archivos = Object.fromEntries(prep.archivos);
      w.postMessage({ tipo: 'iniciar', P, op, fotos, audio, fuentes: CsModelo.archivosDeFuentes(), archivos }, transf);
      try { await st.esperar(() => st.listo, 30000); } catch { return null; }
      // Si el worker no llegó a arrancar (no se pudo cargar, o sin OffscreenCanvas/WebCodecs), se exporta en la página
      if (st.error || !st.listo) return null;
      // Los que el worker no pudo decodificar van por el <video> del panel
      const propios = new Set(st.listo.decodifica || []);
      for (const id of prep.archivos.keys()) if (!propios.has(id) && !prep.videos.has(id)) prep.videos.set(id, await CsMedios.cargarVideo(CsModelo.medio(P, id)));
      const N = op.cuadros, ENVUELO = 3;
      for (let f = 0; f < N; f++) {
        if (cancelado()) throw new Error('cancelado');
        await st.esperar(() => f - st.hechos < ENVUELO);
        if (st.error) throw new Error(st.error.mensaje);
        const t = op.desde + f / op.fps;
        const vids = await cuadrosDeVideo(P, t, prep.videos, true, propios);
        w.postMessage({ tipo: 'cuadro', f, videos: vids }, Object.values(vids));
        if (f % 3 === 0) avance(0.1 + 0.85 * st.hechos / N, 'Creando video…');
      }
      await st.esperar(() => st.hechos >= N, 300000);
      if (st.error) throw new Error(st.error.mensaje);
      if (cancelado()) throw new Error('cancelado');
      avance(0.96, 'Armando el MP4…');
      const tr = sonido?.trozos ? sonido.trozos.map(s => s.datos) : [];
      w.postMessage({ tipo: 'terminar', sonido: sonido?.codec ? { trozos: sonido.trozos, desc: sonido.desc } : null }, tr);
      await st.esperar(() => st.archivo, 120000);
      if (st.error) throw new Error(st.error.mensaje);
      return { blob: st.archivo.blob, cuadros: st.archivo.cuadros, audio: st.archivo.conAudio ? sonido.codec : '', motor: 'worker', cuadroExacto: propios.size };
    } finally {
      try { w.postMessage({ tipo: 'cancelar' }); } catch {}
      setTimeout(() => w.terminate(), 50);
    }
  }

  // ── En el panel (respaldo) ────────────────────────────────
  const ceder = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); });
  async function enPanel(P, op, prep, sonido, avance, cancelado) {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') throw new Error('Tu navegador no puede crear video MP4. Usa Chrome, Edge o Safari actualizado.');
    const grande = op.w * op.h > 1920 * 1088 || op.fps > 30;
    const base = { width: op.w, height: op.h, bitrate: op.bitrate, framerate: op.fps, avc: { format: 'avc' } };
    let cfg = null;
    for (const codec of grande ? ['avc1.42e033', 'avc1.4d0033', 'avc1.640033', 'avc1.42e02a', 'avc1.64002a'] : ['avc1.42e028', 'avc1.42e02a', 'avc1.4d0028', 'avc1.640028'])
      try { if ((await VideoEncoder.isConfigSupported({ ...base, codec })).supported) { cfg = { ...base, codec }; break; } } catch {}
    if (!cfg) throw new Error(`Este navegador no puede codificar H.264 a ${op.w}×${op.h} y ${op.fps} fps.`);
    const mp4 = RlMp4.nuevo({ ancho: op.w, alto: op.h, fps: op.fps, audio: sonido?.codec ? { codec: sonido.codec, sampleRate: CsAudio.SR, canales: 2 } : null });
    let fallo = null;
    const enc = new VideoEncoder({ output: (ch, meta) => { try { mp4.agregar(ch, meta); } catch (e) { fallo = e; } }, error: e => { fallo = e; } });
    enc.configure(cfg);
    const cv = document.createElement('canvas'); cv.width = op.w; cv.height = op.h;
    const ctx = cv.getContext('2d', { alpha: false });
    let vids = {};
    const lectores = new Map(), propios = new Set();
    for (const [id, x] of prep.archivos) { if (await CsVideo.soporta(x.info)) propios.add(id); else if (!prep.videos.has(id)) prep.videos.set(id, await CsMedios.cargarVideo(CsModelo.medio(P, id))); }
    const R = { fuente: c => c.tipo === 'imagen' ? prep.fotos.get(c.medio) || null : c.tipo === 'video' ? vids[c.id] || null : null };
    try {
      let ultimo = performance.now();
      for (let f = 0; f < op.cuadros; f++) {
        if (fallo) throw fallo;
        if (cancelado()) throw new Error('cancelado');
        const t = op.desde + f / op.fps;
        vids = { ...await cuadrosDeVideo(P, t, prep.videos, false, propios), ...await cuadrosPropios(P, t, prep.archivos, lectores) };
        CsMotor.dibujar(ctx, P, t, R, { escala: op.w / P.w });
        const vf = new VideoFrame(cv, { timestamp: Math.round(f * 1e6 / op.fps), duration: Math.round(1e6 / op.fps) });
        try { enc.encode(vf, { keyFrame: f % (op.fps * 2) === 0 }); } finally { vf.close(); }
        while (enc.encodeQueueSize > 6 && !fallo) await new Promise(ok => setTimeout(ok, 4));
        if (performance.now() - ultimo > 30) { avance(0.1 + 0.85 * f / op.cuadros, 'Creando video…'); await ceder(); ultimo = performance.now(); }
      }
      await enc.flush();
      if (fallo) throw fallo;
    } finally { try { enc.close(); } catch {} for (const L of lectores.values()) L.cerrar(); }
    if (sonido?.codec) sonido.trozos.forEach((s, i) => mp4.agregarAudio({ byteLength: s.datos.byteLength, timestamp: s.ts, duration: s.dur, type: 'key', copyTo: d => d.set(new Uint8Array(s.datos)) }, i === 0 && sonido.desc ? { decoderConfig: { description: sonido.desc } } : undefined));
    avance(0.97, 'Armando el MP4…');
    return { blob: mp4.terminar(), cuadros: mp4.cuadros, audio: mp4.conAudio ? sonido.codec : '', motor: 'panel', cuadroExacto: propios.size };
  }

  // ── Exportar ──────────────────────────────────────────────
  let enCurso = null;
  async function exportar(Poriginal, opcionesElegidas, { avance = () => {}, cancelado = () => false } = {}) {
    if (enCurso) throw new Error('Ya se está exportando un video.');
    const yo = enCurso = { inicio: Date.now() };
    try {
      const P = CsModelo.copia(Poriginal);
      const op = opciones(P, opcionesElegidas);
      if (op.cuadros < 1) throw new Error('No hay nada que exportar: agrega clips a la línea de tiempo.');
      const avisos = [];
      avance(0, 'Cargando archivos…');
      const prep = await preparar(P, op, avance);
      if (cancelado()) throw new Error('cancelado');
      const sonido = await prepararAudio(P, op, avisos, avance, cancelado);
      if (cancelado()) throw new Error('cancelado');
      let res = await enWorker(P, op, prep, sonido, avance, cancelado);
      if (!res) { avisos.push('Se exportó en la página (este navegador no deja hacerlo en segundo plano).'); res = await enPanel(P, op, prep, sonido, avance, cancelado); }
      // Revisión del archivo
      if (!res.blob || res.blob.size < 2048) throw new Error('El archivo de video salió vacío.');
      if (res.cuadros !== op.cuadros) throw new Error(`Faltaron cuadros (${res.cuadros} de ${op.cuadros}).`);
      if (sonido?.codec && !res.audio) throw new Error('El audio no quedó dentro del video.');
      avance(1, 'Listo');
      return { ...res, op, avisos, wav: sonido && !res.audio ? sonido.wav : null, segundos: (Date.now() - yo.inicio) / 1000 };
    } finally { if (enCurso === yo) enCurso = null; }
  }
  const ocupado = () => !!enCurso;
  return { CALIDADES, RESOLUCIONES, opciones, estimar, soporta, exportar, ocupado, ponerWorker };
})();
