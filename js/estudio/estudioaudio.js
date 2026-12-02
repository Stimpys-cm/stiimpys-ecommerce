// ─────────────────────────────────────────────────────────────
//  js/estudio/estudioaudio.js — v61: Creative Studio · audio de la línea de tiempo
//
//  Fase 1: mezcla de todas las pistas de audio y del sonido de los videos, con
//  volumen por clip y por pista, fade de entrada y salida, silenciar pista o
//  clip y volumen final. La misma mezcla suena en la vista previa y va en el
//  MP4. (El mezclador completo, ecualizador, paneo y ducking llegan en la Fase 3.)
// ─────────────────────────────────────────────────────────────
const CsAudio = (() => {
  const SR = 48000;
  const buffers = new Map();   // medio.id → Promise<AudioBuffer|null>
  const avisos = new Set();
  function bufferDe(m) {
    if (buffers.has(m.id)) return buffers.get(m.id);
    const p = (async () => {
      if (m.origen === 'biblioteca') return RlAudio.buffer({ tipo: 'pista', id: m.pistaId });
      let datos = null;
      const a = m.localId ? await CsMedios.archivo(m.localId) : null;
      if (a?.blob) datos = await a.blob.arrayBuffer();
      else if (m.url) { const r = await fetch(m.url); if (!r.ok) throw new Error(`No se pudo bajar "${m.nombre}".`); datos = await r.arrayBuffer(); }
      else throw new Error(`Falta "${m.nombre}" en este dispositivo.`);
      return RlAudio.decodificar(datos);
    })().catch(e => {
      // Un video sin pista de audio (o que el navegador no sabe leer) suena en silencio
      if (m.tipo === 'video') return null;
      avisos.add(e.message); throw e;
    });
    buffers.set(m.id, p);
    return p;
  }
  const olvidar = id => buffers.delete(id);
  // Clips que suenan: audio y videos (si la pista y el clip no están en silencio)
  function sonoros(P, desde, hasta) {
    return P.clips.filter(c => {
      if (c.tipo !== 'audio' && c.tipo !== 'video') return false;
      const k = CsModelo.pista(P, c.pista);
      if (!k || k.muda || c.audio.mudo || (c.audio.volumen <= 0 && !c.kf?.volumen?.length)) return false;
      if (c.tipo === 'video' && (k.oculta || CsModelo.medio(P, c.medio)?.conAudio === false)) return false;
      return c.inicio < hasta && c.inicio + c.dur > desde;
    });
  }
  // Huella de todo lo que cambia el sonido (para no volver a mezclar si nada cambió)
  function clave(P, desde, hasta) {
    return JSON.stringify([desde, hasta, P.maestro, sonoros(P, desde, hasta).map(c => [c.id, c.medio, c.inicio, c.dur, c.entrada, c.audio, c.kf?.volumen || null, CsModelo.pista(P, c.pista).volumen])]);
  }
  // Mezcla offline del rango [desde, hasta). Devuelve null si no hay nada que suene.
  async function mezclar(P, { desde = 0, hasta = CsModelo.duracion(P) } = {}) {
    const lista = sonoros(P, desde, hasta);
    const total = Math.max(0, hasta - desde);
    if (!lista.length || total <= 0) return null;
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!C) throw new Error('Este navegador no puede mezclar audio.');
    const ctx = new C(2, Math.max(1, Math.ceil(total * SR)), SR);
    const maestro = ctx.createGain(); maestro.gain.value = P.maestro; maestro.connect(ctx.destination);
    let algo = false;
    for (const c of lista) {
      const m = CsModelo.medio(P, c.medio); if (!m) continue;
      let buf = null;
      try { buf = await bufferDe(m); } catch { continue; }
      if (!buf) continue;
      let cuando = c.inicio - desde, desdeArchivo = c.entrada, dur = c.dur;
      if (cuando < 0) { desdeArchivo -= cuando; dur += cuando; cuando = 0; }
      dur = Math.min(dur, total - cuando, buf.duration - desdeArchivo);
      if (dur <= 0.001) continue;
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf;
      const kVol = CsModelo.pista(P, c.pista)?.volumen ?? 1, vol = c.audio.volumen * kVol;
      // Fades medidos sobre el clip completo (aunque el rango lo corte)
      const t0 = c.inicio - desde, t1 = t0 + c.dur;
      if (c.kf?.volumen?.length) {
        // v61 Fase 2: volumen con keyframes → curva de ganancia (100 puntos por segundo) con los fades incluidos
        const n = Math.max(2, Math.ceil(dur * 100)), curva = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const tl = (cuando - t0) + dur * i / (n - 1);
          let v = CsModelo.valorEn(c, 'volumen', tl) * kVol;
          if (c.audio.fadeIn > 0) v *= Math.min(1, Math.max(0, tl / c.audio.fadeIn));
          if (c.audio.fadeOut > 0) v *= Math.min(1, Math.max(0, (c.dur - tl) / c.audio.fadeOut));
          curva[i] = v;
        }
        g.gain.setValueAtTime(curva[0], 0);
        g.gain.setValueCurveAtTime(curva, cuando, dur);
      } else {
        g.gain.setValueAtTime(vol, 0);
        if (c.audio.fadeIn > 0) { g.gain.setValueAtTime(0, Math.max(0, t0)); g.gain.linearRampToValueAtTime(vol, Math.max(0, t0 + c.audio.fadeIn)); }
        if (c.audio.fadeOut > 0) { g.gain.setValueAtTime(vol, Math.max(0, t1 - c.audio.fadeOut)); g.gain.linearRampToValueAtTime(0, Math.max(0, t1)); }
      }
      s.connect(g); g.connect(maestro);
      s.start(cuando, desdeArchivo, dur);
      algo = true;
    }
    if (!algo) return null;
    return ctx.startRendering();
  }

  // ── Vista previa ──────────────────────────────────────────
  let ctxVivo = null, fuente = null, ultima = { clave: '', buf: null };
  async function prepararVivo() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ctxVivo ||= new C({ sampleRate: SR });
    if (ctxVivo.state === 'suspended') await ctxVivo.resume().catch(() => {});
    return ctxVivo;
  }
  // Mezcla por adelantado (el editor la pide al quedarse quieto) para que Reproducir arranque al instante
  let enCamino = null;
  function preparar(P) {
    const total = CsModelo.duracion(P), k = clave(P, 0, total);
    if (ultima.clave === k) return Promise.resolve(ultima.buf);
    if (enCamino?.clave === k) return enCamino.p;
    const p = mezclar(P, { desde: 0, hasta: total }).catch(() => null).then(buf => { if (enCamino?.p === p) enCamino = null; ultima = { clave: k, buf }; return buf; });
    enCamino = { clave: k, p };
    return p;
  }
  // Suena desde t; devuelve el reloj del audio para que el video lo siga
  async function reproducir(P, t) {
    parar();
    await preparar(P);
    const ctx = await prepararVivo(); if (!ctx) return null;
    const inicio = ctx.currentTime + 0.05;
    if (ultima.buf && t < ultima.buf.duration) {
      fuente = ctx.createBufferSource(); fuente.buffer = ultima.buf; fuente.connect(ctx.destination);
      fuente.start(inicio, t);
    }
    return { ahora: () => t + Math.max(0, ctx.currentTime - inicio) };
  }
  function parar() { try { fuente?.stop(); } catch {} fuente = null; }
  // Escuchar un archivo de la biblioteca antes de usarlo
  async function escuchar(m, segundos = 15) {
    parar();
    const buf = await bufferDe(m); if (!buf) return;
    const ctx = await prepararVivo(); if (!ctx) return;
    fuente = ctx.createBufferSource(); fuente.buffer = buf; fuente.connect(ctx.destination);
    fuente.start(ctx.currentTime + 0.02, 0, Math.min(segundos, buf.duration));
  }
  function leerAvisos() { const l = [...avisos]; avisos.clear(); return l; }
  return { SR, mezclar, preparar, reproducir, parar, escuchar, bufferDe, olvidar, clave, sonoros, leerAvisos };
})();
