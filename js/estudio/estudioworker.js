// ─────────────────────────────────────────────────────────────
//  js/estudio/estudioworker.js — v61: Creative Studio · exportar en segundo plano
//
//  Corre en un Web Worker (js/dist/estudioworker.js = modelo + motor + MP4 +
//  este archivo). Dibuja cada cuadro en un OffscreenCanvas con el mismo
//  CsMotor de la vista previa, lo codifica en H.264 (WebCodecs) y arma el MP4
//  con RlMp4. El panel le manda las fotos una vez y, por cuadro, los cuadros
//  de video que hagan falta; así la página sigue respondiendo mientras tanto.
//
//  v61 Fase 2: los videos MP4/MOV vienen como archivo (archivos[medio] = { blob, info })
//  y el worker los decodifica él mismo con CsVideo (cuadro exacto); el panel solo
//  manda cuadros de los videos que no se pueden decodificar así.
//
//  Mensajes:  ← iniciar { P, op, fotos, audio, archivos } → listo { codec, decodifica } | error
//             ← cuadro { f, videos }             → hecho { f, cola }
//             ← terminar { sonido }              → archivo { blob, cuadros } | error
//             ← cancelar
// ─────────────────────────────────────────────────────────────
let W = null;
function enviar(m, transferir) { self.postMessage(m, transferir || []); }

async function cargarFuentes(lista) {
  if (!self.FontFace || !self.fonts) return false;
  await Promise.all(lista.map(async f => {
    try { const ff = new FontFace(f.familia, `url(${f.url})`, { weight: f.peso, unicodeRange: f.rango }); await ff.load(); self.fonts.add(ff); } catch {}
  }));
  return true;
}
async function elegirCodec(base, fps, w, h) {
  // Baseline primero (lo más compatible), luego Main y High; para 60 fps o más de 1080p hace falta un nivel mayor
  const grande = w * h > 1920 * 1088 || fps > 30;
  const lista = grande ? ['avc1.42e033', 'avc1.4d0033', 'avc1.640033', 'avc1.42e02a', 'avc1.4d002a', 'avc1.64002a'] : ['avc1.42e028', 'avc1.42e02a', 'avc1.4d0028', 'avc1.640028', 'avc1.640032'];
  for (const codec of lista) {
    for (const hw of ['prefer-hardware', 'no-preference']) {
      try { const c = { ...base, codec, hardwareAcceleration: hw }; if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch {}
    }
  }
  return null;
}

async function iniciar({ P, op, fotos, audio, fuentes, archivos }) {
  if (typeof OffscreenCanvas === 'undefined' || typeof VideoEncoder === 'undefined') throw new Error('sin-soporte');
  await cargarFuentes(fuentes || []);
  const w = op.w, h = op.h, fps = op.fps;
  const lienzo = new OffscreenCanvas(w, h), ctx = lienzo.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('sin-soporte');
  const cfg = await elegirCodec({ width: w, height: h, bitrate: op.bitrate, framerate: fps, avc: { format: 'avc' }, latencyMode: 'quality' }, fps, w, h);
  if (!cfg) throw new Error('Este navegador no puede codificar H.264 a ' + w + '×' + h + ' y ' + fps + ' fps.');
  const mp4 = RlMp4.nuevo({ ancho: w, alto: h, fps, audio });
  let fallo = null;
  const enc = new VideoEncoder({ output: (ch, meta) => { try { mp4.agregar(ch, meta); } catch (e) { fallo = e; } }, error: e => { fallo = e; } });
  enc.configure(cfg);
  const imgs = new Map(Object.entries(fotos || {}).map(([id, bm]) => [id, { img: bm, w: bm.width, h: bm.height }]));
  // v61 Fase 2: videos que este worker decodifica solo (cuadro exacto con WebCodecs)
  const decod = new Map();
  for (const [id, x] of Object.entries(archivos || {})) if (typeof CsVideo !== 'undefined' && await CsVideo.soporta(x.info)) decod.set(id, x);
  W = { P, op, ctx, enc, mp4, imgs, fallo: () => fallo, cancelado: false, videos: new Map(), decod, lectores: new Map() };
  return { codec: cfg.codec, decodifica: [...decod.keys()] };
}
// Lector por clip (dos clips del mismo video no se estorban); se cierra cuando el clip ya pasó
async function cuadrosPropios(t) {
  const { P } = W, out = new Map();
  for (const c of CsModelo.visiblesEn(P, t)) {
    if (c.tipo !== 'video' || !W.decod.has(c.medio)) continue;
    let L = W.lectores.get(c.id);
    if (!L) { const x = W.decod.get(c.medio); L = new CsVideo.Lector(x.blob, x.info); if (!(await L.iniciar())) continue; W.lectores.set(c.id, L); }
    const fr = await L.cuadro(CsModelo.tiempoMedio(c, t));
    out.set(c.id, { img: fr, w: fr.displayWidth, h: fr.displayHeight, rot: L.info.rot });
  }
  for (const [id, L] of W.lectores) { const c = CsModelo.clip(P, id); if (!c || t >= c.inicio + c.dur) { L.cerrar(); W.lectores.delete(id); } }
  return out;
}

function proveedor() {
  return {
    fuente(c) {
      if (c.tipo === 'imagen') return W.imgs.get(c.medio) || null;
      if (c.tipo === 'video') return W.videos.get(c.id) || null;
      return null;
    },
  };
}

async function cuadro({ f, videos }) {
  if (!W || W.cancelado) return;
  if (W.fallo()) throw W.fallo();
  const { P, op, ctx, enc } = W;
  for (const v of W.videos.values()) if (typeof ImageBitmap !== 'undefined' && v.img instanceof ImageBitmap) v.img.close();   // los VideoFrame son de su lector
  W.videos = new Map(Object.entries(videos || {}).map(([id, bm]) => [id, { img: bm, w: bm.width, h: bm.height }]));
  for (const [id, x] of await cuadrosPropios(op.desde + f / op.fps)) W.videos.set(id, x);
  const t = op.desde + f / op.fps;
  CsMotor.dibujar(ctx, P, t, proveedor(), { escala: op.w / P.w });
  const vf = new VideoFrame(ctx.canvas, { timestamp: Math.round(f * 1e6 / op.fps), duration: Math.round(1e6 / op.fps) });
  try { enc.encode(vf, { keyFrame: f % (op.fps * 2) === 0 }); } finally { vf.close(); }
  // Que la cola del codificador no crezca sin límite
  while (enc.encodeQueueSize > 8 && !W.fallo()) await new Promise(ok => setTimeout(ok, 4));
  enviar({ tipo: 'hecho', f, cola: enc.encodeQueueSize });
}

async function terminar({ sonido }) {
  const { enc, mp4 } = W;
  await enc.flush();
  if (W.fallo()) throw W.fallo();
  try { enc.close(); } catch {}
  for (const v of W.videos.values()) if (typeof ImageBitmap !== 'undefined' && v.img instanceof ImageBitmap) v.img.close();
  for (const L of W.lectores.values()) L.cerrar(); W.lectores.clear();
  for (const x of W.imgs.values()) x.img.close?.();
  if (sonido?.trozos?.length) {
    sonido.trozos.forEach((s, i) => mp4.agregarAudio(
      { byteLength: s.datos.byteLength, timestamp: s.ts, duration: s.dur, type: 'key', copyTo: d => d.set(new Uint8Array(s.datos)) },
      i === 0 && sonido.desc ? { decoderConfig: { description: sonido.desc } } : undefined));
  }
  const blob = mp4.terminar();
  enviar({ tipo: 'archivo', blob, cuadros: mp4.cuadros, muestrasAudio: mp4.muestrasAudio || 0, conAudio: !!mp4.conAudio });
  W = null;
}

// Los mensajes se atienden de a uno (leer un video es asíncrono y los cuadros deben ir en orden).
// "cancelar" no espera la fila.
let fila = Promise.resolve();
self.onmessage = ev => {
  const m = ev.data || {};
  if (m.tipo === 'cancelar') return atender(m);
  fila = fila.then(() => atender(m));
};
async function atender(m) {
  try {
    if (m.tipo === 'iniciar') enviar({ tipo: 'listo', ...(await iniciar(m)) });
    else if (m.tipo === 'cuadro') await cuadro(m);
    else if (m.tipo === 'terminar') await terminar(m);
    else if (m.tipo === 'cancelar') { if (W) { W.cancelado = true; try { W.enc.close(); } catch {} for (const L of W.lectores?.values() || []) L.cerrar(); W = null; } }
  } catch (e) {
    enviar({ tipo: 'error', mensaje: String(e?.message || e), sinSoporte: e?.message === 'sin-soporte' });
    if (W) { try { W.enc.close(); } catch {} for (const L of W.lectores?.values() || []) L.cerrar(); W = null; }
  }
}
