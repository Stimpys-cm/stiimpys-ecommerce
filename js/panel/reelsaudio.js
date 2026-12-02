// ─────────────────────────────────────────────────────────────
//  js/panel/reelsaudio.js — v60: música y sonido del Estudio de Reels
//   · Biblioteca: /audio/pistas.json. Cada pista es un archivo que tú pones
//     en audio/ (libre de derechos, con su licencia anotada) o una pista
//     "generada": se compone aquí mismo con código, así que no tiene
//     derechos de nadie más.
//   · Audio propio: se lee en el navegador y se guarda en este dispositivo
//     (IndexedDB) junto con el proyecto. No se sube a ningún lado.
//   · Ritmo: detecta los golpes (beats) de la pista para que los cortes
//     caigan a tiempo.
//   · Mezcla (OfflineAudioContext): volumen, inicio, duración, fade de
//     entrada y salida, efectos sutiles (obturador, barrido, proyector) y
//     ambiente (vinil o cuarto), todo generado con código.
//   · Codificación con AudioEncoder: AAC (lo mejor para Instagram y
//     TikTok) y, si el navegador no tiene AAC, Opus. Va dentro del MP4.
// ─────────────────────────────────────────────────────────────
const RlAudio = (() => {
  const SR = 48000;
  const buffers = new Map();       // clave → Promise<AudioBuffer>
  const ritmos = new Map();        // clave → { bpm, beats }
  let lista = null, ctxEscucha = null, sonando = null;

  // ── Biblioteca ──────────────────────────────────────────────
  async function biblioteca() {
    if (lista) return lista;
    let pistas = [];
    try {
      const r = await fetch('/audio/pistas.json', { cache: 'no-cache' });
      if (r.ok) pistas = ((await r.json()).pistas || []);
    } catch {}
    lista = pistas.filter(p => p && p.id && (p.tipo === 'generada' ? RECETAS[p.receta] : p.archivo))
      .map(p => ({ ...p, id: String(p.id).slice(0, 60), titulo: String(p.titulo || p.id).slice(0, 80) }));
    if (!lista.length) lista = Object.entries(RECETAS).map(([k, r]) => ({ id: 'stmp-' + k, titulo: r.titulo, autor: 'STMPYS (generada en el navegador)', licencia: 'Propia, libre de derechos', tipo: 'generada', receta: k, bpm: r.bpm }));
    return lista;
  }
  const pista = id => (lista || []).find(p => p.id === id) || null;

  // ── Decodificar ─────────────────────────────────────────────
  function ctxDecodificar() {
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!C) throw new Error('Tu navegador no puede leer audio.');
    return new C(2, SR, SR);
  }
  async function decodificar(arrayBuffer) {
    const c = ctxDecodificar();
    return await new Promise((ok, mal) => {
      const p = c.decodeAudioData(arrayBuffer, ok, () => mal(new Error('No se pudo leer ese audio. Prueba con MP3, M4A o WAV.')));
      if (p && p.then) p.then(ok, () => mal(new Error('No se pudo leer ese audio. Prueba con MP3, M4A o WAV.')));
    });
  }
  // fuente: { tipo: 'pista', id } | { tipo: 'propio', id }
  function clave(f) { return f ? f.tipo + ':' + f.id : ''; }
  function buffer(f) {
    const k = clave(f);
    if (!k) return Promise.resolve(null);
    if (!buffers.has(k)) {
      const p = (async () => {
        if (f.tipo === 'propio') {
          const g = await RlProyecto.leerAudio(f.id);
          if (!g?.blob) throw new Error('Ese audio no está en este dispositivo. Vuelve a subirlo.');
          return decodificar(await g.blob.arrayBuffer());
        }
        await biblioteca();
        const pi = pista(f.id);
        if (!pi) throw new Error('Esa pista ya no está en la biblioteca.');
        if (pi.tipo === 'generada') return generar(pi.receta, RECETAS[pi.receta].largo || 64);
        const r = await fetch('/audio/' + encodeURIComponent(pi.archivo));
        if (!r.ok) throw new Error(`No se encontró audio/${pi.archivo}.`);
        return decodificar(await r.arrayBuffer());
      })();
      buffers.set(k, p);
      p.catch(() => buffers.delete(k));
    }
    return buffers.get(k);
  }
  function olvidar(f) { const k = clave(f); buffers.delete(k); ritmos.delete(k); }

  // ── Pistas generadas (composición con código, sin derechos de terceros) ──
  const NOTA = m => 440 * Math.pow(2, (m - 69) / 12);
  function azar(semilla) { let s = semilla >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const RECETAS = {
    lofi: { titulo: 'Vinilo de domingo', bpm: 84, largo: 64, energia: 'suave',
      acordes: [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59]], bajo: [45, 38, 43, 36] },
    pulso: { titulo: 'Pulso de calle', bpm: 118, largo: 64, energia: 'alta',
      acordes: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], bajo: [33, 29, 31, 28] },
    calma: { titulo: 'Sala blanca', bpm: 72, largo: 64, energia: 'baja',
      acordes: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]], bajo: [48, 45, 41, 43] },
  };
  function ruido(c, seg, sem = 7) {
    const b = c.createBuffer(1, Math.max(1, Math.round(c.sampleRate * seg)), c.sampleRate), d = b.getChannelData(0), r = azar(sem);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    return b;
  }
  function env(g, t, a, pico, sost, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + a);
    g.gain.setTargetAtTime(0.0001, t + a + sost, rel);
  }
  async function generar(receta, seg) {
    const R = RECETAS[receta]; if (!R) throw new Error('Receta de pista desconocida.');
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const c = new C(2, Math.round(SR * seg), SR);
    const maestro = c.createGain(); maestro.gain.value = .8;
    const filtro = c.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = R.energia === 'alta' ? 12000 : 6500;
    maestro.connect(filtro); filtro.connect(c.destination);
    const negra = 60 / R.bpm, compas = negra * 4, r = azar(receta.length * 991);
    const nRuido = ruido(c, 1.2, 3);
    const bombo = t => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); env(g, t, .004, R.energia === 'alta' ? .95 : .7, .06, .08); o.connect(g); g.connect(maestro); o.start(t); o.stop(t + .5); };
    const golpe = (t, vol, f0, q, dur) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = nRuido; f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = q; env(g, t, .002, vol, dur * .3, dur * .4); s.connect(f); f.connect(g); g.connect(maestro); s.start(t, r() * .5); s.stop(t + dur * 2.5); };
    const tono = (t, m, dur, vol, tipo = 'sine', det = 0) => { const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.value = NOTA(m); o.detune.value = det; env(g, t, .02, vol, dur * .7, dur * .35); o.connect(g); g.connect(maestro); o.start(t); o.stop(t + dur * 2); };
    const total = Math.floor(seg / compas);
    for (let k = 0; k < total; k++) {
      const t0 = k * compas, ac = R.acordes[k % R.acordes.length], bj = R.bajo[k % R.bajo.length];
      if (R.energia === 'suave') {
        [0, 2.5].forEach(b => bombo(t0 + b * negra));
        [1, 3].forEach(b => golpe(t0 + b * negra, .32, 1800, .8, .12));
        for (let h = 0; h < 8; h++) golpe(t0 + h * negra / 2 + (h % 2 ? negra * .08 : 0), h % 2 ? .07 : .11, 8000, 1.2, .03);
        ac.forEach((m, i) => { tono(t0, m, compas * .9, .055, 'triangle', (i - 1.5) * 6); tono(t0 + negra * 2, m + 12, negra * 1.6, .018, 'sine'); });
        tono(t0, bj, negra * 1.8, .22, 'sine'); tono(t0 + negra * 2.5, bj, negra * 1.2, .16, 'sine');
      } else if (R.energia === 'alta') {
        for (let b = 0; b < 4; b++) bombo(t0 + b * negra);
        [1, 3].forEach(b => golpe(t0 + b * negra, .42, 1500, .6, .1));
        for (let h = 0; h < 4; h++) golpe(t0 + (h + .5) * negra, .13, 9000, 1.5, .04);
        for (let h = 0; h < 4; h++) tono(t0 + (h + .5) * negra, bj, negra * .4, .3, 'sawtooth');
        if (k % 2 === 0) ac.forEach(m => tono(t0 + negra * 1.5, m + 12, negra * .25, .05, 'square'));
      } else {
        ac.forEach((m, i) => tono(t0, m, compas * 1.05, .05, 'sine', (i - 1.5) * 4));
        tono(t0, bj, compas * .9, .12, 'sine');
        [0, 1.5, 2.5].forEach((b, i) => tono(t0 + b * negra, ac[(i + k) % ac.length] + 12, negra * .8, .045, 'triangle'));
        if (k % 2) golpe(t0 + negra * 3, .05, 5000, 2, .05);
      }
    }
    // Entrada y salida suaves para que la pista se pueda repetir sin brincos
    maestro.gain.setValueAtTime(0, 0); maestro.gain.linearRampToValueAtTime(.8, .4);
    maestro.gain.setValueAtTime(.8, Math.max(.5, seg - .6)); maestro.gain.linearRampToValueAtTime(0, seg);
    const b = await c.startRendering();
    ritmos.set('generada:' + receta, { bpm: R.bpm, beats: Array.from({ length: Math.floor(seg / negra) }, (_, i) => i * negra), exacto: true });
    return b;
  }

  // ── Ritmo (beats) ───────────────────────────────────────────
  // Energía por tramos → aumentos bruscos (ataques) → autocorrelación para el tempo
  // → la fase que más ataques junta. Suficiente para música con pulso marcado.
  function detectarRitmo(buf) {
    const sr = buf.sampleRate, ch = buf.numberOfChannels, n = buf.length;
    const salto = 512, ventana = 1024, frames = Math.floor((n - ventana) / salto);
    if (frames < 50) return { bpm: 0, beats: [] };
    const a = buf.getChannelData(0), b = ch > 1 ? buf.getChannelData(1) : a;
    const ataque = new Float32Array(frames);
    let antes = 0;
    for (let f = 0; f < frames; f++) {
      let e = 0, prev = 0;
      for (let i = f * salto, fin = i + ventana; i < fin; i += 2) { const x = (a[i] + b[i]) * .5, d = x - prev; prev = x; e += d * d; }
      const l = Math.log(1e-9 + e);
      ataque[f] = Math.max(0, l - antes); antes = l;
    }
    const fps = sr / salto;
    let mejor = 0, lagM = 0;
    for (let bpm = 70; bpm <= 180; bpm += .5) {
      const lag = fps * 60 / bpm, L = Math.round(lag);
      let s = 0;
      for (let f = L; f < frames; f++) s += ataque[f] * ataque[f - L];
      s *= 1 / (1 + Math.pow(Math.log2(bpm / 120), 2));   // ligera preferencia por tempos comunes
      if (s > mejor) { mejor = s; lagM = lag; }
    }
    if (!lagM) return { bpm: 0, beats: [] };
    let fase = 0, mf = -1;
    for (let p = 0; p < lagM; p++) {
      let s = 0;
      for (let f = p; f < frames; f += lagM) s += ataque[Math.round(f)] || 0;
      if (s > mf) { mf = s; fase = p; }
    }
    const beats = [];
    for (let f = fase; f < frames; f += lagM) beats.push(Math.round(f) * salto / sr);
    return { bpm: Math.round(60 * fps / lagM), beats };
  }
  async function ritmo(f) {
    const k = clave(f); if (!k) return null;
    const buf = await buffer(f);
    if (f.tipo === 'pista') { const pi = pista(f.id); if (pi?.tipo === 'generada' && ritmos.has('generada:' + pi.receta)) return ritmos.get('generada:' + pi.receta); }
    if (!ritmos.has(k)) ritmos.set(k, detectarRitmo(buf));
    return ritmos.get(k);
  }
  // Beats ya movidos al tiempo del video (la pista empieza en "inicio")
  function beatsEnVideo(r, inicio, total) {
    if (!r?.beats?.length) return [];
    return r.beats.map(b => b - (inicio || 0)).filter(b => b > .05 && b < total);
  }

  // ── Efectos y ambiente (generados) ──────────────────────────
  function sfx(c, destino, tipo, t, vol) {
    const nb = ruido(c, .8, tipo.length * 13);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = nb; s.connect(f); f.connect(g); g.connect(destino);
    if (tipo === 'obturador') {
      f.type = 'highpass'; f.frequency.value = 2500;
      env(g, t, .001, vol * .9, .012, .02); s.start(t); s.stop(t + .2);
      const s2 = c.createBufferSource(), g2 = c.createGain(); s2.buffer = nb; s2.connect(g2); g2.connect(destino);
      env(g2, t + .07, .001, vol * .6, .01, .025); s2.start(t + .07, .3); s2.stop(t + .3);
    } else if (tipo === 'barrido') {
      f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(400, t - .18); f.frequency.exponentialRampToValueAtTime(5200, t + .12);
      g.gain.setValueAtTime(0.0001, t - .2); g.gain.linearRampToValueAtTime(vol * .55, t); g.gain.linearRampToValueAtTime(0.0001, t + .22);
      s.start(Math.max(0, t - .2)); s.stop(t + .3);
    } else if (tipo === 'proyector') {
      f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, Math.max(0, t - .25));
      for (let k = 0; k < 10; k++) { const tk = t - .25 + k * .05; if (tk > 0) { g.gain.setValueAtTime(vol * .35, tk); g.gain.setTargetAtTime(0.0001, tk + .006, .008); } }
      s.start(Math.max(0, t - .25)); s.stop(t + .4);
    } else {   // golpe suave
      f.type = 'lowpass'; f.frequency.value = 900;
      env(g, t, .002, vol * .6, .02, .06); s.start(t); s.stop(t + .4);
    }
  }
  function ambiente(c, destino, tipo, total, vol) {
    const nb = ruido(c, Math.min(total, 8), 99);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = nb; s.loop = true; s.connect(f); f.connect(g); g.connect(destino);
    f.type = tipo === 'vinilo' ? 'bandpass' : 'lowpass'; f.frequency.value = tipo === 'vinilo' ? 3000 : 500; f.Q.value = .7;
    g.gain.value = vol * (tipo === 'vinilo' ? .05 : .08);
    s.start(0); s.stop(total);
    if (tipo === 'vinilo') {   // chasquidos sueltos
      const r = azar(5);
      for (let t = .2; t < total; t += .15 + r() * .9) {
        const k = c.createBufferSource(), kg = c.createGain(); k.buffer = nb; k.connect(kg); kg.connect(destino);
        env(kg, t, .0005, vol * (.08 + r() * .18), .002, .004); k.start(t, r() * 4); k.stop(t + .03);
      }
    }
  }

  // ── Mezcla final ───────────────────────────────────────────
  // cfg: { fuente, volumen 0–1, inicio s, duracion s|0 (0 = todo el video), fadeIn, fadeOut, repetir,
  //        sfx: [{ t, tipo }], sfxVol, ambiente: ''|'vinilo'|'cuarto', ambienteVol }
  async function mezclar(cfg, total) {
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!C) throw new Error('Tu navegador no puede mezclar audio.');
    const c = new C(2, Math.max(1, Math.ceil(total * SR)), SR);
    const bus = c.createGain(); bus.connect(c.destination);
    let hay = false;
    if (cfg.fuente) {
      const buf = await buffer(cfg.fuente);
      if (buf) {
        hay = true;
        const fin = Math.min(total, cfg.duracion > 0 ? cfg.duracion : total);
        const s = c.createBufferSource(), g = c.createGain();
        s.buffer = buf; s.loop = cfg.repetir !== false && buf.duration - (cfg.inicio || 0) < fin;
        if (s.loop) { s.loopStart = Math.min(cfg.inicio || 0, buf.duration - .5); s.loopEnd = buf.duration; }
        const vol = Math.max(0, Math.min(1.5, cfg.volumen ?? .8));
        const fi = Math.min(cfg.fadeIn ?? .4, fin / 2), fo = Math.min(cfg.fadeOut ?? 1.2, fin / 2);
        g.gain.setValueAtTime(fi > 0 ? 0.0001 : vol, 0);
        if (fi > 0) g.gain.linearRampToValueAtTime(vol, fi);
        g.gain.setValueAtTime(vol, Math.max(fi, fin - fo));
        g.gain.linearRampToValueAtTime(0.0001, fin);
        s.connect(g); g.connect(bus);
        s.start(0, Math.max(0, Math.min(cfg.inicio || 0, buf.duration - .1)));
        s.stop(fin);
      }
    }
    for (const e of cfg.sfx || []) if (e.t >= 0 && e.t < total) { sfx(c, bus, e.tipo, e.t, cfg.sfxVol ?? .5); hay = true; }
    if (cfg.ambiente) { ambiente(c, bus, cfg.ambiente, total, cfg.ambienteVol ?? .5); hay = true; }
    if (!hay) return null;
    return await c.startRendering();
  }

  // ── Codificar dentro del MP4 ────────────────────────────────
  let soporteCache = null;
  async function soporte() {
    if (soporteCache) return soporteCache;
    soporteCache = (async () => {
      if (typeof AudioEncoder !== 'function' || typeof AudioData !== 'function') return null;
      for (const [codec, nombre] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) {
        try { if ((await AudioEncoder.isConfigSupported({ codec, sampleRate: SR, numberOfChannels: 2, bitrate: 192000 })).supported) return nombre; } catch {}
      }
      return null;
    })();
    return soporteCache;
  }
  // Codifica el AudioBuffer en trozos y se los pasa al MP4. avance(0–1), cancelado() → true para parar.
  async function codificar(buf, mp4, codec, avance, cancelado) {
    let fallo = null;
    const enc = new AudioEncoder({ output: (ch, meta) => { try { mp4.agregarAudio(ch, meta); } catch (e) { fallo = e; } }, error: e => { fallo = e; } });
    enc.configure({ codec: codec === 'aac' ? 'mp4a.40.2' : 'opus', sampleRate: SR, numberOfChannels: 2, bitrate: 192000 });
    const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
    const paso = 4800;
    try {
      for (let i = 0; i < buf.length; i += paso) {
        if (fallo) throw fallo;
        if (cancelado?.()) throw new Error('cancelado');
        const n = Math.min(paso, buf.length - i), datos = new Float32Array(n * 2);
        datos.set(L.subarray(i, i + n), 0); datos.set(R.subarray(i, i + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / SR), data: datos });
        enc.encode(ad); ad.close();
        while (enc.encodeQueueSize > 8 && !fallo) await new Promise(ok => setTimeout(ok, 5));
        if ((i / paso) % 20 === 0) { avance?.(i / buf.length); await new Promise(ok => setTimeout(ok, 0)); }
      }
      await enc.flush();
      if (fallo) throw fallo;
    } finally { try { enc.close(); } catch {} }
  }
  // WAV de 16 bits (para descargar el audio aparte o para el respaldo)
  function wav(buf) {
    const ch = buf.numberOfChannels, n = buf.length, dv = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const s = (o, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); s(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); s(36, 'data'); dv.setUint32(40, n * ch * 2, true);
    const cs = Array.from({ length: ch }, (_, k) => buf.getChannelData(k));
    let o = 44;
    for (let i = 0; i < n; i++) for (let k = 0; k < ch; k++) { const x = Math.max(-1, Math.min(1, cs[k][i])); dv.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); o += 2; }
    return new Blob([dv], { type: 'audio/wav' });
  }

  // ── Escuchar antes de elegir ───────────────────────────────
  async function escuchar(f, { inicio = 0, volumen = .8, segundos = 20 } = {}) {
    parar();
    const buf = await buffer(f);
    const C = window.AudioContext || window.webkitAudioContext;
    ctxEscucha ||= new C();
    if (ctxEscucha.state === 'suspended') await ctxEscucha.resume();
    const s = ctxEscucha.createBufferSource(), g = ctxEscucha.createGain();
    s.buffer = buf; g.gain.value = volumen; s.connect(g); g.connect(ctxEscucha.destination);
    const t = ctxEscucha.currentTime;
    s.start(t, Math.min(inicio, Math.max(0, buf.duration - 1)), segundos);
    sonando = { s, clave: clave(f) };
    s.onended = () => { if (sonando?.s === s) { sonando = null; document.dispatchEvent(new CustomEvent('rl-audio-fin')); } };
    return buf.duration;
  }
  function parar() { if (sonando) { try { sonando.s.stop(); } catch {} sonando = null; } }
  const escuchando = () => sonando?.clave || '';

  // Reproducir la mezcla junto con la vista previa (desde el segundo t)
  let mezclaViva = null;
  async function reproducirMezcla(cfg, total, t) {
    pararMezcla();
    const buf = await mezclar(cfg, total);
    if (!buf) return;
    const C = window.AudioContext || window.webkitAudioContext;
    ctxEscucha ||= new C();
    if (ctxEscucha.state === 'suspended') await ctxEscucha.resume();
    const s = ctxEscucha.createBufferSource(); s.buffer = buf; s.connect(ctxEscucha.destination);
    s.start(ctxEscucha.currentTime, Math.max(0, Math.min(t, total - .05)));
    mezclaViva = s;
  }
  function pararMezcla() { if (mezclaViva) { try { mezclaViva.stop(); } catch {} mezclaViva = null; } }

  return { SR, RECETAS, biblioteca, pista, buffer, olvidar, decodificar, detectarRitmo, ritmo, beatsEnVideo, mezclar, soporte, codificar, wav, escuchar, parar, escuchando, reproducirMezcla, pararMezcla, generar };
})();
