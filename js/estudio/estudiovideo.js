// ─────────────────────────────────────────────────────────────
//  js/estudio/estudiovideo.js — v61 Fase 2: leer video importado cuadro exacto
//
//  CsVideo.analizar(blob) separa un MP4/MOV (demux con mp4box.js) y devuelve la
//  lista de muestras de la pista de video: dónde está cada una en el archivo,
//  su tiempo y si es cuadro clave. No lee el archivo entero: va por pedazos y
//  salta los datos (mdat) hasta encontrar el índice (moov).
//
//  new CsVideo.Lector(blob, info) entrega el cuadro exacto de cualquier tiempo
//  con WebCodecs (VideoDecoder): busca el cuadro clave anterior, decodifica
//  hasta el cuadro pedido y, como al exportar se pide en orden, sigue de
//  corrido sin volver a empezar. Solo lee del archivo las muestras que usa.
//
//  Funciona igual en la página y en el worker de exportación. Si el archivo
//  no es MP4/MOV (WebM, por ejemplo) o el navegador no puede decodificar su
//  códec, analizar/iniciar devuelven null/false y el editor usa el respaldo
//  de la Fase 1 (el elemento <video>).
// ─────────────────────────────────────────────────────────────
const CsVideo = (() => {
  const MB = typeof MP4Box !== 'undefined' ? MP4Box : self.MP4Box;
  const TROZO = 1 << 20;   // se lee de a 1 MB

  // Configuración del decodificador (avcC / hvcC / vpcC / av1C sin la cabecera de la caja)
  function descripcion(trak) {
    for (const e of trak.mdia.minf.stbl.stsd.entries) {
      const caja = e.avcC || e.hvcC || e.vpcC || e.av1C;
      if (caja) {
        const ds = new MB.DataStream(undefined, 0, MB.Endianness.BIG_ENDIAN);
        caja.write(ds);
        return new Uint8Array(ds.buffer, 8).slice();
      }
    }
    return null;
  }
  // Rotación guardada en la matriz de la pista (los celulares graban así el video vertical)
  function rotacion(matriz) {
    if (!matriz || matriz.length < 2) return 0;
    const a = matriz[0] / 65536, b = matriz[1] / 65536;
    const g = Math.round(Math.atan2(b, a) * 180 / Math.PI / 90) * 90;
    return ((g % 360) + 360) % 360;
  }

  async function analizar(blob) {
    if (!MB || !blob?.size) return null;
    // Solo MP4/MOV (la primera caja dice qué es); WebM y otros van directo al respaldo
    const cab = new Uint8Array(await blob.slice(4, 8).arrayBuffer());
    if (!['ftyp', 'moov', 'mdat', 'free', 'wide', 'skip'].includes(String.fromCharCode(...cab))) return null;
    const f = MB.createFile();
    let listo = null, fallo = null;
    f.onReady = i => { listo = i; };
    f.onError = e => { fallo = e; };
    let pos = 0, vueltas = 0;
    try {
      while (!listo && !fallo && pos < blob.size && vueltas++ < 4000) {
        const ab = await blob.slice(pos, Math.min(blob.size, pos + TROZO)).arrayBuffer();
        const sig = f.appendBuffer(MB.MP4BoxBuffer.fromArrayBuffer(ab, pos));
        pos = Number.isFinite(sig) && sig > pos ? sig : pos + ab.byteLength;
      }
      if (!listo) f.flush?.();
    } catch (e) { return null; }
    if (!listo) return null;
    const v = listo.videoTracks?.[0]; if (!v) return null;
    const trak = f.getTrackById(v.id), muestras = trak?.samples || [];
    if (!muestras.length) return null;
    const ts = v.timescale || trak.mdia.mdhd.timescale;
    const base = Math.min(...muestras.map(s => s.cts));
    const desc = descripcion(trak);
    const lista = muestras.map(s => ({ o: s.offset, n: s.size, t: Math.round((s.cts - base) * 1e6 / ts), d: Math.max(1, Math.round(s.duration * 1e6 / ts)), k: !!s.is_sync }));
    try { f.stop?.(); } catch {}
    return {
      codec: v.codec, desc: desc ? desc.buffer : null, w: v.video?.width || v.track_width, h: v.video?.height || v.track_height,
      rot: rotacion(v.matrix), dur: lista.reduce((m, s) => Math.max(m, s.t + s.d), 0) / 1e6, muestras: lista,
    };
  }

  async function soporta(info) {
    if (!info || typeof VideoDecoder === 'undefined') return false;
    try { return !!(await VideoDecoder.isConfigSupported(config(info))).supported; } catch { return false; }
  }
  const config = info => ({ codec: info.codec, codedWidth: info.w, codedHeight: info.h, ...(info.desc ? { description: info.desc } : {}), optimizeForLatency: true });

  class Lector {
    constructor(blob, info) {
      this.blob = blob; this.info = info; this.cfg = config(info);
      // Orden de presentación (por tiempo) → índice en orden de decodificación
      this.porTiempo = info.muestras.map((s, i) => i).sort((a, b) => info.muestras[a].t - info.muestras[b].t);
      this.cola = []; this.actual = null; this.dec = null; this.sig = 0; this.desdeClave = -1; this.maxSalida = -1; this.error = null; this.esperando = null;
    }
    async iniciar() {
      if (!(await soporta(this.info))) return false;
      this.dec = new VideoDecoder({
        output: fr => { this.cola.push(fr); this.maxSalida = Math.max(this.maxSalida, fr.timestamp); const w = this.esperando; this.esperando = null; w?.(); },
        error: e => { this.error = e; const w = this.esperando; this.esperando = null; w?.(); },
      });
      this.dec.configure(this.cfg);
      return true;
    }
    // Índice (orden de decodificación) del cuadro que se ve en t (segundos del archivo)
    indiceEn(t) {
      const us = t * 1e6 + 500, l = this.porTiempo, M = this.info.muestras;
      let a = 0, z = l.length - 1;
      if (us < M[l[0]].t) return l[0];
      while (a < z) { const m = (a + z + 1) >> 1; if (M[l[m]].t <= us) a = m; else z = m - 1; }
      return l[a];
    }
    reiniciar(clave) {
      for (const f of this.cola) f.close(); this.cola = [];
      try { this.dec.reset(); } catch {}
      this.dec.configure(this.cfg);
      this.sig = clave; this.desdeClave = clave; this.maxSalida = -1;
    }
    async alimentar() {
      const M = this.info.muestras, s = M[this.sig++];
      const datos = await this.blob.slice(s.o, s.o + s.n).arrayBuffer();
      this.dec.decode(new EncodedVideoChunk({ type: s.k ? 'key' : 'delta', timestamp: s.t, duration: s.d, data: datos }));
    }
    esperarSalida(ms = 30) { return new Promise(ok => { this.esperando = ok; setTimeout(() => { if (this.esperando === ok) { this.esperando = null; ok(); } }, ms); }); }
    // Cuadro (VideoFrame) del tiempo t. Es del lector: vale hasta la próxima llamada (no cerrarlo).
    async cuadro(t) {
      if (this.error) throw this.error;
      const M = this.info.muestras, j = this.indiceEn(t), meta = M[j].t;
      if (this.actual?.timestamp === meta) return this.actual;
      // ¿Ya salió? (al exportar en orden, suele estar en la cola)
      const tomar = () => {
        let mejor = null;
        this.cola.sort((a, b) => a.timestamp - b.timestamp);
        while (this.cola.length && this.cola[0].timestamp <= meta) { const f = this.cola.shift(); if (mejor) mejor.close(); mejor = f; }
        if (mejor && mejor.timestamp === meta) { this.actual?.close(); this.actual = mejor; return true; }
        if (mejor) mejor.close();
        return false;
      };
      if (tomar()) return this.actual;
      // ¿Se puede seguir de corrido, o hay que volver al cuadro clave anterior?
      let clave = j; while (clave > 0 && !M[clave].k) clave--;
      const enCamino = this.desdeClave >= 0 && this.desdeClave <= j && clave <= this.sig && this.maxSalida < meta;
      if (!enCamino) this.reiniciar(clave);
      let extra = 0;
      while (true) {
        if (this.error) throw this.error;
        if (tomar()) return this.actual;
        if (this.maxSalida > meta) {   // pasó de largo (no debería): se vuelve a empezar desde la clave
          this.reiniciar(clave);
          continue;
        }
        if (this.sig < M.length && (this.sig <= j || extra < 48)) {
          if (this.sig > j) extra++;
          await this.alimentar();
          if (this.dec.decodeQueueSize > 2) await this.esperarSalida(20);
          else await Promise.resolve();
        } else if (this.dec.decodeQueueSize > 0 || this.sig > this.desdeClave) {
          // Final del archivo (o el decodificador retiene cuadros): se vacía y la próxima vez arranca de una clave
          await this.dec.flush();
          if (tomar()) { this.desdeClave = -1; return this.actual; }
          this.desdeClave = -1;
          // El cuadro exacto no salió (archivo raro): se usa el más cercano anterior
          if (this.actual) return this.actual;
          throw new Error('No se pudo leer ese cuadro del video.');
        } else await this.esperarSalida(30);
      }
    }
    cerrar() {
      for (const f of this.cola) f.close(); this.cola = [];
      this.actual?.close(); this.actual = null;
      try { this.dec?.close(); } catch {}
      this.dec = null;
    }
  }
  return { analizar, soporta, Lector };
})();
if (typeof self !== 'undefined') self.CsVideo = CsVideo;
