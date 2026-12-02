// ─────────────────────────────────────────────────────────────
//  js/estudio/estudiomodelo.js — v61: STMPYS Creative Studio · modelo
//
//  El proyecto del editor multipista (v2). Solo datos y reglas: no toca la
//  pantalla, así que corre igual en el panel, en el worker de exportación y en
//  las pruebas de Node.
//
//  Proyecto v2:
//    { v: 2, tipo: 'estudio', id, nombre, formato, w, h, fps, fondo,
//      pistas: [{ id, tipo: 'visual'|'audio', nombre, oculta, bloqueada, muda, volumen }],
//      clips:  [{ id, pista, tipo: 'imagen'|'video'|'texto'|'color'|'audio', medio,
//                 inicio, dur, entrada, nombre, t{…}, texto{…}, color, audio{…}, fundido{…} }],
//      medios: [{ id, tipo: 'imagen'|'video'|'audio', nombre, origen, url, localId, pistaId,
//                 prendaId, dur, w, h, bytes, mime, conAudio }],
//      marcas: { entrada, salida }, creado, actualizado }
//
//  Reglas de la línea de tiempo:
//    · Las pistas van en orden de pantalla: la primera es la de más arriba
//      (se dibuja encima de las demás).
//    · Dos clips de la misma pista nunca se enciman: al mover, pegar o duplicar
//      se busca el hueco libre más cercano.
//    · Los clips de imagen, video, texto y color van en pistas visuales; los de
//      audio, en pistas de audio.
//    · Los tiempos se guardan en segundos con 3 decimales.
// ─────────────────────────────────────────────────────────────
const CsModelo = (() => {
  const V = 2;
  const FORMATOS = {
    reels:      { w: 1080, h: 1920, nombre: 'Vertical 9:16', uso: 'Reels, Stories y TikTok' },
    feed:       { w: 1080, h: 1350, nombre: 'Feed 4:5', uso: 'Publicación del perfil' },
    cuadrado:   { w: 1080, h: 1080, nombre: 'Cuadrado 1:1', uso: 'Feed y anuncios' },
    horizontal: { w: 1920, h: 1080, nombre: 'Horizontal 16:9', uso: 'YouTube y pantallas' },
  };
  const FPS = [24, 25, 30, 50, 60];
  // Tipografías que trae el sitio (css/fuentes, licencia OFL). El worker las carga de aquí.
  const FUENTES = {
    'DM Sans':          { pesos: [300, 400, 500, 600, 700, 800], archivos: ['dm-sans-latin-wght-normal', 'dm-sans-latin-ext-wght-normal'], rango: '100 1000' },
    'Playfair Display': { pesos: [400, 500, 600, 700, 800], archivos: ['playfair-display-latin-wght-normal', 'playfair-display-latin-ext-wght-normal'], rango: '400 900' },
    'Bebas Neue':       { pesos: [400], archivos: ['bebas-neue-latin-400-normal', 'bebas-neue-latin-ext-400-normal'], rango: '400' },
    'Poppins':          { pesos: [400, 600, 700, 800], archivos: null, rango: null },
  };
  const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
  const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
  // Archivos de letra (para cargarlos en el worker con FontFace)
  function archivosDeFuentes() {
    const out = [];
    for (const [familia, f] of Object.entries(FUENTES)) {
      if (f.archivos) f.archivos.forEach((a, i) => out.push({ familia, url: `/css/fuentes/${a}.woff2`, peso: f.rango, rango: i ? LATIN_EXT : LATIN }));
      else for (const p of f.pesos) {
        out.push({ familia, url: `/css/fuentes/poppins-latin-${p}-normal.woff2`, peso: String(p), rango: LATIN });
        out.push({ familia, url: `/css/fuentes/poppins-latin-ext-${p}-normal.woff2`, peso: String(p), rango: LATIN_EXT });
      }
    }
    return out;
  }
  const MIN_DUR = 0.1;           // un clip nunca dura menos que esto
  const MAX_DUR = 600;           // 10 minutos por proyecto
  const MAX_CLIPS = 400, MAX_PISTAS = 16, MAX_MEDIOS = 300;

  // ── Utilidades ────────────────────────────────────────────
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const r3 = x => Math.round(x * 1000) / 1000;
  const lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const num = (v, a, b, d) => { const x = Number(v); return Number.isFinite(x) ? lim(x, a, b) : d; };
  const txt = (v, n = 200) => v == null ? '' : String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
  const de = (v, ops, d) => ops.includes(v) ? v : d;
  const color = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d;
  const idOk = (v, p) => typeof v === 'string' && /^[a-z][a-z0-9]{3,40}$/i.test(v) ? v : uid(p);
  const copia = x => JSON.parse(JSON.stringify(x));

  // ── Partes del proyecto ───────────────────────────────────
  function pistaNueva(tipo, nombre) {
    return { id: uid('k'), tipo: tipo === 'audio' ? 'audio' : 'visual', nombre: nombre || (tipo === 'audio' ? 'Audio' : 'Video'), oculta: false, bloqueada: false, muda: false, volumen: 1 };
  }
  const T_BASE = { x: 0, y: 0, escala: 1, rot: 0, opacidad: 1, ajuste: 'contener' };
  const TEXTO_BASE = { contenido: 'Tu texto', fuente: 'DM Sans', tam: 96, peso: 700, color: '#ffffff', alinear: 'center', fondo: '', interlineado: 1.15, ancho: 0.86, sombra: true };
  const AUDIO_BASE = { volumen: 1, fadeIn: 0, fadeOut: 0, mudo: false };
  function clipNuevo(tipo, extra = {}) {
    const c = {
      id: uid('c'), pista: null, tipo, medio: null, inicio: 0, dur: tipo === 'texto' ? 3 : tipo === 'imagen' || tipo === 'color' ? 3 : 5, entrada: 0, nombre: '',
      t: { ...T_BASE, ajuste: tipo === 'video' ? 'cubrir' : 'contener' },
      fundido: { entrada: 0, salida: 0 },
      audio: { ...AUDIO_BASE },
    };
    if (tipo === 'texto') c.texto = { ...TEXTO_BASE };
    if (tipo === 'color') c.color = '#111111';
    return Object.assign(c, extra, { t: { ...c.t, ...(extra.t || {}) }, audio: { ...c.audio, ...(extra.audio || {}) }, fundido: { ...c.fundido, ...(extra.fundido || {}) }, ...(c.texto || extra.texto ? { texto: { ...(c.texto || TEXTO_BASE), ...(extra.texto || {}) } } : {}) });
  }
  function nuevoProyecto({ nombre = '', formato = 'reels', fps = 30 } = {}) {
    const F = FORMATOS[formato] || FORMATOS.reels;
    const ahora = new Date().toISOString();
    return {
      v: V, tipo: 'estudio', id: uid('s'), nombre: txt(nombre, 80), formato: FORMATOS[formato] ? formato : 'reels', w: F.w, h: F.h, fps: FPS.includes(fps) ? fps : 30,
      fondo: '#000000', maestro: 1,
      pistas: [pistaNueva('visual', 'Texto'), pistaNueva('visual', 'Video 1'), pistaNueva('audio', 'Audio 1')],
      clips: [], medios: [], marcas: { entrada: null, salida: null }, creado: ahora, actualizado: ahora,
    };
  }

  // ── Normalizar (todo lo que venga de afuera pasa por aquí) ─
  function normMedio(m) {
    if (!m || typeof m !== 'object') return null;
    const tipo = de(m.tipo, ['imagen', 'video', 'audio'], null); if (!tipo) return null;
    const url = typeof m.url === 'string' && /^(https:\/\/res\.cloudinary\.com\/|\/audio\/)/.test(m.url) && m.url.length < 600 ? m.url : '';
    // Tiene que saberse de dónde sale: Cloudinary, este equipo o la biblioteca de música
    if (!url && !(typeof m.localId === 'string' && m.localId) && !(typeof m.pistaId === 'string' && m.pistaId)) return null;
    return {
      id: idOk(m.id, 'm'), tipo, nombre: txt(m.nombre, 120) || 'Archivo', origen: de(m.origen, ['inventario', 'local', 'biblioteca', 'nube'], 'local'),
      url, localId: typeof m.localId === 'string' ? txt(m.localId, 60) : '', pistaId: typeof m.pistaId === 'string' ? txt(m.pistaId, 60) : '',
      prendaId: m.prendaId == null ? null : (Number.isFinite(Number(m.prendaId)) ? Number(m.prendaId) : txt(m.prendaId, 40)),
      dur: m.dur == null ? null : num(m.dur, 0, 36000, null), w: num(m.w, 0, 20000, 0), h: num(m.h, 0, 20000, 0),
      bytes: num(m.bytes, 0, 5e9, 0), mime: txt(m.mime, 60), conAudio: m.conAudio === true, carpeta: txt(m.carpeta, 40),
    };
  }
  function normClip(c, pistas, medios) {
    if (!c || typeof c !== 'object') return null;
    const tipo = de(c.tipo, ['imagen', 'video', 'texto', 'color', 'audio'], null); if (!tipo) return null;
    const pista = pistas.find(k => k.id === c.pista); if (!pista) return null;
    if ((tipo === 'audio') !== (pista.tipo === 'audio')) return null;
    const medio = tipo === 'texto' || tipo === 'color' ? null : medios.find(m => m.id === c.medio);
    if (tipo !== 'texto' && tipo !== 'color' && !medio) return null;
    const t = c.t || {}, a = c.audio || {}, f = c.fundido || {};
    const out = {
      id: idOk(c.id, 'c'), pista: pista.id, tipo, medio: medio ? medio.id : null,
      inicio: r3(num(c.inicio, 0, MAX_DUR, 0)), dur: r3(num(c.dur, MIN_DUR, MAX_DUR, 3)), entrada: r3(num(c.entrada, 0, 36000, 0)), nombre: txt(c.nombre, 80),
      t: { x: num(t.x, -20000, 20000, 0), y: num(t.y, -20000, 20000, 0), escala: num(t.escala, 0.05, 20, 1), rot: num(t.rot, -3600, 3600, 0), opacidad: num(t.opacidad, 0, 1, 1), ajuste: de(t.ajuste, ['contener', 'cubrir', 'original'], 'contener') },
      fundido: { entrada: num(f.entrada, 0, 10, 0), salida: num(f.salida, 0, 10, 0) },
      audio: { volumen: num(a.volumen, 0, 2, 1), fadeIn: num(a.fadeIn, 0, 30, 0), fadeOut: num(a.fadeOut, 0, 30, 0), mudo: a.mudo === true },
    };
    if (tipo === 'texto') {
      const x = c.texto || {};
      out.texto = { contenido: txt(x.contenido, 600) || ' ', fuente: FUENTES[x.fuente] ? x.fuente : 'DM Sans', tam: num(x.tam, 8, 600, 96), peso: num(x.peso, 100, 900, 700),
        color: color(x.color, '#ffffff'), alinear: de(x.alinear, ['left', 'center', 'right'], 'center'), fondo: x.fondo ? color(x.fondo, '') : '',
        interlineado: num(x.interlineado, 0.7, 3, 1.15), ancho: num(x.ancho, 0.1, 1, 0.86), sombra: x.sombra !== false };
    }
    if (tipo === 'color') out.color = color(c.color, '#111111');
    const kf = normKf(c.kf); if (kf) out.kf = kf;
    // Video y audio no pueden pasarse del archivo
    if (medio?.dur && (tipo === 'video' || tipo === 'audio')) {
      out.entrada = r3(lim(out.entrada, 0, Math.max(0, medio.dur - MIN_DUR)));
      out.dur = r3(lim(out.dur, MIN_DUR, Math.max(MIN_DUR, medio.dur - out.entrada)));
    }
    return out;
  }
  function normalizar(p) {
    if (!p || typeof p !== 'object') throw new Error('Ese proyecto está vacío.');
    if (Number(p.v) !== V || p.tipo !== 'estudio') throw new Error('Ese proyecto no es del Creative Studio.');
    const formato = FORMATOS[p.formato] ? p.formato : 'reels', F = FORMATOS[formato];
    const pistas = (Array.isArray(p.pistas) ? p.pistas : []).slice(0, MAX_PISTAS).map(k => k && typeof k === 'object' ? {
      id: idOk(k.id, 'k'), tipo: k.tipo === 'audio' ? 'audio' : 'visual', nombre: txt(k.nombre, 40) || 'Pista',
      oculta: k.oculta === true, bloqueada: k.bloqueada === true, muda: k.muda === true, volumen: num(k.volumen, 0, 2, 1),
    } : null).filter(Boolean);
    if (!pistas.some(k => k.tipo === 'visual')) pistas.unshift(pistaNueva('visual', 'Video 1'));
    if (!pistas.some(k => k.tipo === 'audio')) pistas.push(pistaNueva('audio', 'Audio 1'));
    const vistos = new Set();
    const medios = (Array.isArray(p.medios) ? p.medios : []).slice(0, MAX_MEDIOS).map(normMedio).filter(m => m && !vistos.has(m.id) && vistos.add(m.id));
    const ids = new Set();
    const clips = (Array.isArray(p.clips) ? p.clips : []).slice(0, MAX_CLIPS).map(c => normClip(c, pistas, medios)).filter(c => c && !ids.has(c.id) && ids.add(c.id));
    const P = {
      v: V, tipo: 'estudio', id: idOk(p.id, 's'), nombre: txt(p.nombre, 80), formato, w: F.w, h: F.h, fps: FPS.includes(Number(p.fps)) ? Number(p.fps) : 30,
      fondo: color(p.fondo, '#000000'), maestro: num(p.maestro, 0, 2, 1), pistas, clips: [], medios,
      marcas: { entrada: p.marcas?.entrada == null ? null : r3(num(p.marcas.entrada, 0, MAX_DUR, 0)), salida: p.marcas?.salida == null ? null : r3(num(p.marcas.salida, 0, MAX_DUR, 0)) },
      creado: txt(p.creado, 40) || new Date().toISOString(), actualizado: txt(p.actualizado, 40) || new Date().toISOString(),
    };
    // Si algo venía encimado (proyecto editado a mano), se acomoda sin perder clips
    for (const c of clips.sort((a, b) => a.inicio - b.inicio)) { P.clips.push(c); c.inicio = huecoMasCercano(P, c.pista, c.inicio, c.dur, c.id); }
    return P;
  }

  // ── Keyframes (v61 · Fase 2) ──────────────────────────────
  // c.kf = { prop: [{ t, v, curva, b }] }  · t en segundos desde el inicio del clip (anclado al contenido).
  // La curva de un keyframe es la del tramo que va de él al siguiente.
  const KF_PROPS = { x: [-20000, 20000], y: [-20000, 20000], escala: [0.05, 20], rot: [-3600, 3600], opacidad: [0, 1], volumen: [0, 2] };
  const CURVAS = {
    lineal: { nombre: 'Lineal', b: [0, 0, 1, 1] },
    suave: { nombre: 'Suave (entra y sale)', b: [0.42, 0, 0.58, 1] },
    entrada: { nombre: 'Arranque suave', b: [0.42, 0, 1, 1] },
    salida: { nombre: 'Frenado suave', b: [0, 0, 0.58, 1] },
    rebote: { nombre: 'Con rebote', b: [0.34, 1.56, 0.64, 1] },
    bezier: { nombre: 'Bézier personalizada', b: null },
    mantener: { nombre: 'Mantener (salto)', b: null },
  };
  const MAX_KF = 120;
  // Curva Bézier cúbica (como CSS cubic-bezier): para un avance s en [0,1] da el valor
  function bezier(b, s) {
    const [x1, y1, x2, y2] = b;
    const X = u => 3 * x1 * u * (1 - u) ** 2 + 3 * x2 * u * u * (1 - u) + u ** 3;
    const Y = u => 3 * y1 * u * (1 - u) ** 2 + 3 * y2 * u * u * (1 - u) + u ** 3;
    let a = 0, z = 1, u = s;
    for (let i = 0; i < 40; i++) { const x = X(u); if (Math.abs(x - s) < 1e-6) break; if (x < s) a = u; else z = u; u = (a + z) / 2; }
    return Y(u);
  }
  function avance(k, s) {
    if (k.curva === 'mantener') return 0;
    if (k.curva === 'lineal' || !k.curva) return s;
    const b = k.curva === 'bezier' ? k.b : CURVAS[k.curva]?.b;
    return b ? bezier(b, s) : s;
  }
  const baseDe = (c, prop) => prop === 'volumen' ? c.audio.volumen : c.t[prop];
  const animada = (c, prop) => !!c.kf?.[prop]?.length;
  // Valor de una propiedad en el tiempo local tl (segundos desde el inicio del clip)
  function valorEn(c, prop, tl) {
    const l = c.kf?.[prop];
    if (!l?.length) return baseDe(c, prop);
    if (tl <= l[0].t) return l[0].v;
    const u = l[l.length - 1]; if (tl >= u.t) return u.v;
    let i = 0; while (i < l.length - 2 && tl >= l[i + 1].t) i++;
    const a = l[i], b = l[i + 1], s = (tl - a.t) / Math.max(1e-9, b.t - a.t);
    return a.v + (b.v - a.v) * avance(a, s);
  }
  // Transformación del clip en el tiempo t de la línea (con keyframes)
  function transformEn(c, t) {
    if (!c.kf) return c.t;
    const tl = t - c.inicio;
    return { ...c.t, x: valorEn(c, 'x', tl), y: valorEn(c, 'y', tl), escala: valorEn(c, 'escala', tl), rot: valorEn(c, 'rot', tl), opacidad: valorEn(c, 'opacidad', tl) };
  }
  const mismoT = (a, b) => Math.abs(a - b) < 0.0005;
  function normKf(kf) {
    if (!kf || typeof kf !== 'object') return null;
    const out = {};
    for (const [prop, [a, z]] of Object.entries(KF_PROPS)) {
      const l = Array.isArray(kf[prop]) ? kf[prop] : [];
      const lista = [];
      for (const k of l.slice(0, MAX_KF)) {
        if (!k || typeof k !== 'object') continue;
        const t = r3(num(k.t, -MAX_DUR, MAX_DUR, NaN)); if (!Number.isFinite(t)) continue;
        const v = num(k.v, a, z, NaN); if (!Number.isFinite(v)) continue;
        const curva = de(k.curva, Object.keys(CURVAS), 'lineal');
        const x = { t, v, curva };
        if (curva === 'bezier') {
          const b = Array.isArray(k.b) ? k.b : [];
          x.b = [num(b[0], 0, 1, 0.42), num(b[1], -1, 2, 0), num(b[2], 0, 1, 0.58), num(b[3], -1, 2, 1)];
        }
        const i = lista.findIndex(y => mismoT(y.t, t)); if (i >= 0) lista[i] = x; else lista.push(x);
      }
      if (lista.length) out[prop] = lista.sort((p, q) => p.t - q.t);
    }
    return Object.keys(out).length ? out : null;
  }
  // Pone (o cambia) un keyframe; si no se da valor, usa el que tiene en ese momento
  function ponerKf(P, id, prop, tl, v, curva) {
    const c = clip(P, id); if (!c || !KF_PROPS[prop]) return null;
    editable(P, c);
    tl = r3(lim(tl, 0, c.dur));
    const [a, z] = KF_PROPS[prop];
    const valor = num(v ?? valorEn(c, prop, tl), a, z, baseDe(c, prop));
    c.kf ||= {}; const l = c.kf[prop] ||= [];
    const k = l.find(x => mismoT(x.t, tl));
    if (k) { k.v = valor; if (curva) k.curva = curva; }
    else {
      if (l.length >= MAX_KF) throw error(`Máximo ${MAX_KF} keyframes por propiedad.`);
      const ant = [...l].reverse().find(x => x.t < tl);
      l.push({ t: tl, v: valor, curva: curva || ant?.curva || 'suave', ...(ant?.curva === 'bezier' && !curva ? { b: [...ant.b] } : {}) });
      l.sort((p, q) => p.t - q.t);
    }
    return c;
  }
  function quitarKf(P, id, prop, tl) {
    const c = clip(P, id); if (!c?.kf?.[prop]) return null;
    editable(P, c);
    const v = valorEn(c, prop, tl);
    c.kf[prop] = c.kf[prop].filter(x => !mismoT(x.t, tl));
    if (!c.kf[prop].length) {
      delete c.kf[prop];
      if (prop === 'volumen') c.audio.volumen = v; else c.t[prop] = v;   // sin saltos al quitar el último
      if (!Object.keys(c.kf).length) delete c.kf;
    }
    return c;
  }
  // Quita toda la animación de una propiedad (se queda con el valor de ese momento)
  function quitarAnimacion(P, id, prop, tl = 0) {
    const c = clip(P, id); if (!c?.kf?.[prop]) return null;
    editable(P, c);
    const v = valorEn(c, prop, tl);
    delete c.kf[prop]; if (prop === 'volumen') c.audio.volumen = v; else c.t[prop] = v;
    if (!Object.keys(c.kf).length) delete c.kf;
    return c;
  }
  // Curva de los keyframes que hay en tl (en todas las propiedades, o en una)
  function curvaKf(P, id, tl, curva, b, prop) {
    const c = clip(P, id); if (!c?.kf || !CURVAS[curva]) return null;
    editable(P, c);
    for (const [p, l] of Object.entries(c.kf)) {
      if (prop && p !== prop) continue;
      for (const k of l) if (mismoT(k.t, tl)) { k.curva = curva; if (curva === 'bezier') k.b = (b || k.b || CURVAS.suave.b).map((x, i) => i % 2 ? lim(x, -1, 2) : lim(x, 0, 1)); else delete k.b; }
    }
    return c;
  }
  // Mueve todos los keyframes de un momento a otro (arrastrar el rombo)
  function moverKfs(P, id, desde, hasta) {
    const c = clip(P, id); if (!c?.kf) return null;
    editable(P, c);
    hasta = r3(lim(hasta, 0, c.dur));
    for (const l of Object.values(c.kf)) {
      const k = l.find(x => mismoT(x.t, desde)); if (!k) continue;
      const otro = l.findIndex(x => x !== k && mismoT(x.t, hasta)); if (otro >= 0) l.splice(otro, 1);
      k.t = hasta; l.sort((p, q) => p.t - q.t);
    }
    return c;
  }
  const kfTiempos = c => c.kf ? [...new Set(Object.values(c.kf).flat().map(k => k.t))].sort((a, b) => a - b) : [];
  // Partir la animación en d (al dividir): cada mitad lleva un keyframe en el borde con el valor de ese momento
  function partirKf(c, b, d) {
    if (!c.kf) return;
    const ka = {}, kb = {};
    for (const [prop, l] of Object.entries(c.kf)) {
      const v = valorEn(c, prop, d), cur = [...l].reverse().find(x => x.t <= d)?.curva || 'lineal';
      const izq = l.filter(x => x.t < d - 0.0005), der = l.filter(x => x.t > d + 0.0005).map(x => ({ ...x, t: r3(x.t - d) }));
      ka[prop] = [...izq, ...(der.length || izq.length ? [{ t: r3(d), v, curva: cur }] : [])];
      kb[prop] = [...(der.length || izq.length ? [{ t: 0, v, curva: cur }] : []), ...der];
    }
    c.kf = normKf(ka) || undefined; b.kf = normKf(kb) || undefined;
    if (!c.kf) delete c.kf; if (!b.kf) delete b.kf;
  }
  const correrKf = (c, d) => { if (c.kf) for (const l of Object.values(c.kf)) for (const k of l) k.t = r3(k.t - d); };

  // ── Slip y slide (v61 · Fase 2) ───────────────────────────
  // Slip: el clip queda en su lugar y con su duración, pero muestra otra parte del archivo
  function deslizarContenido(P, id, d) {
    const c = clip(P, id); if (!c || (c.tipo !== 'video' && c.tipo !== 'audio')) return null;
    editable(P, c);
    const m = medio(P, c.medio), largo = m?.dur || c.entrada + c.dur;
    c.entrada = r3(lim(c.entrada + d, 0, Math.max(0, largo - c.dur)));
    return c;
  }
  // Slide: el clip se mueve entre sus vecinos pegados; el de antes se alarga o acorta y el de después también
  function deslizarClip(P, id, d) {
    const c = clip(P, id); if (!c) return null;
    editable(P, c);
    const otros = clipsDe(P, c.pista, c.id);
    const ant = otros.filter(o => fin(o) <= c.inicio + 1e-6).pop(), sig = otros.find(o => o.inicio >= fin(c) - 1e-6);
    const pegAnt = ant && Math.abs(fin(ant) - c.inicio) < 0.002, pegSig = sig && Math.abs(sig.inicio - fin(c)) < 0.002;
    const largo = o => { const m = o.medio && medio(P, o.medio); return (o.tipo === 'video' || o.tipo === 'audio') && m?.dur ? m.dur : Infinity; };
    let min = pegAnt ? -(ant.dur - MIN_DUR) : -(c.inicio - (ant ? fin(ant) : 0));
    let max = pegSig ? sig.dur - MIN_DUR : (sig ? sig.inicio - fin(c) : MAX_DUR);
    if (pegAnt) max = Math.min(max, largo(ant) - ant.entrada - ant.dur);        // el de antes no puede pasar de su archivo
    if (pegSig && (sig.tipo === 'video' || sig.tipo === 'audio')) min = Math.max(min, -sig.entrada);   // ni el de después empezar antes del suyo
    d = r3(lim(d, min, Math.max(min, max)));
    if (!d) return c;
    c.inicio = r3(c.inicio + d);
    if (pegAnt) ant.dur = r3(ant.dur + d);
    if (pegSig) { sig.inicio = r3(sig.inicio + d); sig.dur = r3(sig.dur - d); if (sig.tipo === 'video' || sig.tipo === 'audio') sig.entrada = r3(sig.entrada + d); correrKf(sig, d); }
    return c;
  }

  // ── Consultas ─────────────────────────────────────────────
  const pista = (P, id) => P.pistas.find(k => k.id === id) || null;
  const clip = (P, id) => P.clips.find(c => c.id === id) || null;
  const medio = (P, id) => P.medios.find(m => m.id === id) || null;
  const fin = c => r3(c.inicio + c.dur);
  const clipsDe = (P, pistaId, excluir) => P.clips.filter(c => c.pista === pistaId && c.id !== excluir).sort((a, b) => a.inicio - b.inicio);
  function duracion(P) { return P.clips.reduce((m, c) => Math.max(m, fin(c)), 0); }
  // Clips que se ven en el tiempo t, de abajo hacia arriba (orden de dibujo)
  function visiblesEn(P, t) {
    const out = [];
    for (let i = P.pistas.length - 1; i >= 0; i--) {
      const k = P.pistas[i]; if (k.tipo !== 'visual' || k.oculta) continue;
      for (const c of P.clips) if (c.pista === k.id && t >= c.inicio && t < c.inicio + c.dur) out.push(c);
    }
    return out;
  }
  // Tiempo dentro del archivo (video o audio) para un tiempo de la línea
  const tiempoMedio = (c, t) => c.entrada + (t - c.inicio);
  const compatible = (c, k) => !!k && (c.tipo === 'audio') === (k.tipo === 'audio');

  // El inicio más cercano a "deseado" donde cabe un clip de "dur" sin encimarse
  function huecoMasCercano(P, pistaId, deseado, dur, excluir) {
    const otros = clipsDe(P, pistaId, excluir);
    const cabe = s => s >= 0 && otros.every(o => s + dur <= o.inicio + 1e-6 || s >= fin(o) - 1e-6);
    deseado = Math.max(0, r3(deseado));
    if (cabe(deseado)) return deseado;
    const candidatos = [0];
    for (const o of otros) { candidatos.push(fin(o)); candidatos.push(r3(o.inicio - dur)); }
    let mejor = null;
    for (const s of candidatos) if (cabe(s) && (mejor == null || Math.abs(s - deseado) < Math.abs(mejor - deseado))) mejor = s;
    return mejor == null ? (otros.length ? fin(otros[otros.length - 1]) : 0) : r3(mejor);
  }

  // ── Imán (snap) ───────────────────────────────────────────
  function puntosIman(P, excluirIds = [], extra = []) {
    const s = new Set([0, ...extra.filter(x => x != null).map(r3)]);
    for (const c of P.clips) if (!excluirIds.includes(c.id)) { s.add(r3(c.inicio)); s.add(fin(c)); }
    if (P.marcas.entrada != null) s.add(P.marcas.entrada);
    if (P.marcas.salida != null) s.add(P.marcas.salida);
    return [...s].sort((a, b) => a - b);
  }
  // Devuelve el punto más cercano dentro del umbral (segundos), o null
  function iman(t, puntos, umbral) {
    let mejor = null, d = umbral;
    for (const p of puntos) { const x = Math.abs(p - t); if (x <= d) { d = x; mejor = p; } }
    return mejor;
  }

  // ── Operaciones (cambian P; quien llama guarda el historial antes) ─
  function error(m) { const e = new Error(m); e.usuario = true; return e; }
  function editable(P, c) {
    const k = pista(P, c.pista);
    if (k?.bloqueada) throw error(`La pista "${k.nombre}" está bloqueada.`);
    return k;
  }
  function agregarMedio(P, m) {
    const n = normMedio(m); if (!n) throw error('Ese archivo no se puede usar.');
    const ya = P.medios.find(x => (n.localId && x.localId === n.localId) || (n.url && x.url === n.url && x.prendaId === n.prendaId) || (n.pistaId && x.pistaId === n.pistaId));
    if (ya) return ya;
    if (P.medios.length >= MAX_MEDIOS) throw error(`Máximo ${MAX_MEDIOS} archivos por proyecto.`);
    P.medios.push(n); return n;
  }
  function agregarPista(P, tipo, { nombre, posicion } = {}) {
    if (P.pistas.length >= MAX_PISTAS) throw error(`Máximo ${MAX_PISTAS} pistas.`);
    const n = P.pistas.filter(k => k.tipo === (tipo === 'audio' ? 'audio' : 'visual')).length + 1;
    const k = pistaNueva(tipo, nombre || (tipo === 'audio' ? `Audio ${n}` : `Video ${n}`));
    // Las visuales nuevas van arriba de las visuales; las de audio, al final
    const i = posicion != null ? lim(posicion, 0, P.pistas.length) : tipo === 'audio' ? P.pistas.length : 0;
    P.pistas.splice(i, 0, k); return k;
  }
  function quitarPista(P, id) {
    const k = pista(P, id); if (!k) return;
    if (P.pistas.filter(x => x.tipo === k.tipo).length <= 1) throw error(k.tipo === 'audio' ? 'Debe quedar al menos una pista de audio.' : 'Debe quedar al menos una pista de video.');
    P.clips = P.clips.filter(c => c.pista !== id);
    P.pistas = P.pistas.filter(x => x.id !== id);
  }
  function moverPista(P, id, d) {
    const i = P.pistas.findIndex(k => k.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= P.pistas.length) return false;
    const [k] = P.pistas.splice(i, 1); P.pistas.splice(j, 0, k); return true;
  }
  function ajustarPista(P, id, cambios) {
    const k = pista(P, id); if (!k) return;
    if ('nombre' in cambios) k.nombre = txt(cambios.nombre, 40) || k.nombre;
    for (const b of ['oculta', 'bloqueada', 'muda']) if (b in cambios) k[b] = !!cambios[b];
    if ('volumen' in cambios) k.volumen = num(cambios.volumen, 0, 2, k.volumen);
  }
  // Pista donde cabe un clip: la pedida, o la primera compatible y desbloqueada
  function pistaPara(P, c, preferida) {
    const k = pista(P, preferida);
    if (k && compatible(c, k) && !k.bloqueada) return k;
    return P.pistas.find(x => compatible(c, x) && !x.bloqueada) || agregarPista(P, c.tipo === 'audio' ? 'audio' : 'visual');
  }
  function agregarClip(P, datos, { pista: pistaId, inicio } = {}) {
    if (P.clips.length >= MAX_CLIPS) throw error(`Máximo ${MAX_CLIPS} clips por proyecto.`);
    const c = clipNuevo(datos.tipo, datos);
    c.id = uid('c');
    const m = c.medio ? medio(P, c.medio) : null;
    if (c.tipo !== 'texto' && c.tipo !== 'color' && !m) throw error('Falta el archivo de ese clip.');
    if (m?.dur && (c.tipo === 'video' || c.tipo === 'audio')) c.dur = r3(lim(datos.dur || m.dur - c.entrada, MIN_DUR, m.dur - c.entrada));
    const k = pistaPara(P, c, pistaId);
    c.pista = k.id;
    c.inicio = huecoMasCercano(P, k.id, inicio == null ? duracionDePista(P, k.id) : inicio, c.dur, c.id);
    P.clips.push(c); return c;
  }
  const duracionDePista = (P, id) => clipsDe(P, id).reduce((m, c) => Math.max(m, fin(c)), 0);
  function moverClip(P, id, { pista: pistaId, inicio }) {
    const c = clip(P, id); if (!c) return null;
    editable(P, c);
    const destino = pistaId ? pista(P, pistaId) : pista(P, c.pista);
    if (!compatible(c, destino)) throw error(c.tipo === 'audio' ? 'El audio va en una pista de audio.' : 'Ese clip va en una pista de video.');
    if (destino.bloqueada) throw error(`La pista "${destino.nombre}" está bloqueada.`);
    c.pista = destino.id;
    c.inicio = huecoMasCercano(P, destino.id, inicio == null ? c.inicio : inicio, c.dur, c.id);
    return c;
  }
  // Recortar desde un extremo: "ini" mueve el inicio (y lo que se ve del archivo), "fin" la duración
  function recortar(P, id, lado, t) {
    const c = clip(P, id); if (!c) return null;
    editable(P, c);
    const m = c.medio ? medio(P, c.medio) : null, largo = (c.tipo === 'video' || c.tipo === 'audio') && m?.dur ? m.dur : Infinity;
    const vecinos = clipsDe(P, c.pista, c.id);
    if (lado === 'ini') {
      const antes = vecinos.filter(o => fin(o) <= c.inicio + 1e-6).pop();
      const minIni = Math.max(antes ? fin(antes) : 0, c.inicio - c.entrada);   // no antes del inicio del archivo
      const nuevo = r3(lim(t, minIni, fin(c) - MIN_DUR));
      const d = r3(nuevo - c.inicio);
      c.entrada = r3(Math.max(0, c.entrada + d)); c.inicio = nuevo; c.dur = r3(c.dur - d);
      correrKf(c, d);   // la animación sigue pegada al contenido
    } else {
      const despues = vecinos.find(o => o.inicio >= fin(c) - 1e-6);
      const maxFin = Math.min(despues ? despues.inicio : MAX_DUR, c.inicio + (largo - c.entrada));
      c.dur = r3(lim(t, c.inicio + MIN_DUR, maxFin) - c.inicio);
    }
    return c;
  }
  function cambiarDuracion(P, id, dur) {
    const c = clip(P, id); if (!c) return null;
    return recortar(P, id, 'fin', c.inicio + num(dur, MIN_DUR, MAX_DUR, c.dur));
  }
  // Dividir en el tiempo t: el clip queda hasta t y uno nuevo sigue desde t
  function dividir(P, id, t) {
    const c = clip(P, id); if (!c) return null;
    editable(P, c);
    t = r3(t);
    if (t <= c.inicio + MIN_DUR - 1e-6 || t >= fin(c) - MIN_DUR + 1e-6) return null;
    if (P.clips.length >= MAX_CLIPS) throw error(`Máximo ${MAX_CLIPS} clips por proyecto.`);
    const b = copia(c);
    b.id = uid('c'); b.inicio = t; b.dur = r3(fin(c) - t);
    if (c.tipo === 'video' || c.tipo === 'audio') b.entrada = r3(c.entrada + (t - c.inicio));
    partirKf(c, b, r3(t - c.inicio));
    c.dur = r3(t - c.inicio);
    // El fundido de salida pasa a la segunda parte; el de entrada se queda en la primera
    b.fundido.entrada = 0; c.fundido.salida = 0; b.audio.fadeIn = 0; c.audio.fadeOut = 0;
    P.clips.push(b); return b;
  }
  // Dividir con el cabezal: los clips elegidos, o todos los que cruza (en pistas sin candado)
  function dividirEn(P, t, ids = []) {
    const lista = (ids.length ? ids.map(id => clip(P, id)).filter(Boolean) : P.clips.filter(c => t > c.inicio && t < fin(c) && !pista(P, c.pista)?.bloqueada));
    const nuevos = [];
    for (const c of lista) { if (pista(P, c.pista)?.bloqueada) continue; const b = dividir(P, c.id, t); if (b) nuevos.push(b); }
    return nuevos;
  }
  function duplicar(P, id) {
    const c = clip(P, id); if (!c) return null;
    editable(P, c);
    if (P.clips.length >= MAX_CLIPS) throw error(`Máximo ${MAX_CLIPS} clips por proyecto.`);
    const b = copia(c); b.id = uid('c');
    b.inicio = huecoMasCercano(P, c.pista, fin(c), c.dur, b.id);
    P.clips.push(b); return b;
  }
  // Borrar; con "cerrar" los clips siguientes de la misma pista se recorren (ripple)
  function borrar(P, ids, { cerrar = false } = {}) {
    const fuera = P.clips.filter(c => ids.includes(c.id));
    for (const c of fuera) editable(P, c);
    P.clips = P.clips.filter(c => !ids.includes(c.id));
    if (cerrar) for (const c of fuera.sort((a, b) => b.inicio - a.inicio))
      for (const o of P.clips) if (o.pista === c.pista && o.inicio >= fin(c) - 1e-6) o.inicio = r3(o.inicio - c.dur);
    return fuera.length;
  }
  // Cambiar propiedades de un clip (posición, escala, texto, volumen…)
  function ajustarClip(P, id, cambios) {
    const c = clip(P, id); if (!c) return null;
    editable(P, c);
    const mezcla = { ...copia(c), ...cambios, t: { ...c.t, ...(cambios.t || {}) }, audio: { ...c.audio, ...(cambios.audio || {}) }, fundido: { ...c.fundido, ...(cambios.fundido || {}) },
      ...(c.texto ? { texto: { ...c.texto, ...(cambios.texto || {}) } } : {}) };
    const n = normClip(mezcla, P.pistas, P.medios); if (!n) return c;
    // Inicio y duración se cambian con moverClip / recortar, que cuidan a los vecinos
    const { inicio, dur, pista: _p, ...resto } = n;
    Object.assign(c, resto);
    if ('dur' in cambios) recortar(P, id, 'fin', c.inicio + Number(cambios.dur));
    if ('inicio' in cambios) moverClip(P, id, { inicio: Number(cambios.inicio) });
    return c;
  }
  function quitarMedio(P, id) {
    if (P.clips.some(c => c.medio === id)) throw error('Ese archivo se usa en la línea de tiempo. Quita primero sus clips.');
    P.medios = P.medios.filter(m => m.id !== id);
  }
  // Reemplazar el archivo de un medio sin perder lo editado (los clips siguen apuntando al mismo medio)
  function reemplazarMedio(P, id, nuevo) {
    const m = medio(P, id); if (!m) return null;
    const n = normMedio({ ...nuevo, id: m.id, tipo: m.tipo }); if (!n) throw error('Ese archivo no se puede usar.');
    Object.assign(m, n);
    for (const c of P.clips) if (c.medio === id) { const x = normClip(c, P.pistas, P.medios); if (x) Object.assign(c, x); }
    return m;
  }
  function cambiarFormato(P, formato) {
    const F = FORMATOS[formato]; if (!F) return;
    P.formato = formato; P.w = F.w; P.h = F.h;
  }
  function marcar(P, cual, t) { P.marcas[cual] = t == null ? null : r3(Math.max(0, t)); if (P.marcas.entrada != null && P.marcas.salida != null && P.marcas.salida <= P.marcas.entrada) P.marcas[cual === 'entrada' ? 'salida' : 'entrada'] = null; }
  // Rango a exportar: todo, o entre las marcas
  function rango(P, usarMarcas) {
    const total = duracion(P);
    if (!usarMarcas) return { desde: 0, hasta: total };
    const desde = P.marcas.entrada ?? 0, hasta = Math.min(total, P.marcas.salida ?? total);
    return { desde, hasta: Math.max(desde, hasta) };
  }

  // ── Historial (deshacer / rehacer) ────────────────────────
  // Guarda una foto (JSON) del proyecto ANTES de cada cambio. 200 pasos.
  class Historial {
    constructor(max = 200) { this.max = max; this.atras = []; this.adelante = []; }
    guardar(P, etiqueta = '') {
      const foto = JSON.stringify(P);
      if (this.atras.length && this.atras[this.atras.length - 1].foto === foto) return;
      this.atras.push({ foto, etiqueta }); if (this.atras.length > this.max) this.atras.shift();
      this.adelante = [];
    }
    get puedeDeshacer() { return this.atras.length > 0; }
    get puedeRehacer() { return this.adelante.length > 0; }
    deshacer(P) { const x = this.atras.pop(); if (!x) return null; this.adelante.push({ foto: JSON.stringify(P), etiqueta: x.etiqueta }); return { P: JSON.parse(x.foto), etiqueta: x.etiqueta }; }
    rehacer(P) { const x = this.adelante.pop(); if (!x) return null; this.atras.push({ foto: JSON.stringify(P), etiqueta: x.etiqueta }); return { P: JSON.parse(x.foto), etiqueta: x.etiqueta }; }
    limpiar() { this.atras = []; this.adelante = []; }
  }

  // ── Tiempo legible ────────────────────────────────────────
  function reloj(t, fps = 30) {
    t = Math.max(0, t || 0);
    const m = Math.floor(t / 60), s = Math.floor(t % 60), f = Math.floor((t - Math.floor(t)) * fps + 1e-6);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  }
  const cuadro = (t, fps) => Math.round(t * fps) / fps;

  return {
    V, FORMATOS, FPS, FUENTES, MIN_DUR, MAX_DUR, MAX_CLIPS, MAX_PISTAS, archivosDeFuentes,
    uid, r3, lim, txt, copia, reloj, cuadro,
    nuevoProyecto, normalizar, normMedio, clipNuevo, pistaNueva,
    pista, clip, medio, fin, clipsDe, duracion, visiblesEn, tiempoMedio, compatible, huecoMasCercano,
    puntosIman, iman,
    agregarMedio, quitarMedio, reemplazarMedio, agregarPista, quitarPista, moverPista, ajustarPista,
    agregarClip, moverClip, recortar, cambiarDuracion, dividir, dividirEn, duplicar, borrar, ajustarClip,
    cambiarFormato, marcar, rango, Historial,
    KF_PROPS, CURVAS, bezier, valorEn, transformEn, animada, kfTiempos, ponerKf, quitarKf, quitarAnimacion, curvaKf, moverKfs, deslizarContenido, deslizarClip,
  };
})();
if (typeof self !== 'undefined') self.CsModelo = CsModelo;
