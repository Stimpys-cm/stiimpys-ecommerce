// ─────────────────────────────────────────────────────────────
//  js/panel/reelsmotor.js — v60: motor de escenas del Estudio de Reels
//
//   · Formatos: Reels, Stories y TikTok (1080×1920) y Feed vertical
//     (1080×1350), cada uno con su zona segura.
//   · Estilos de producción: Clásico (el diseño de la v59, intacto),
//     Vintage Editorial, Streetwear Drop, Premium Minimal, New Arrivals y
//     Price Drop. Cada uno define paleta (café, negro, crema, beige),
//     tipografía, acomodo, transiciones, movimiento y efectos.
//   · Línea de tiempo: inicio, una escena por prenda (duración, entrada,
//     salida, transición, movimiento, fotos, campos y textos propios) y
//     cierre. Los cortes pueden caer en el ritmo de la música.
//   · Fotos inteligentes: detecta el fondo vacío alrededor de la prenda,
//     decide entre llenar el cuadro o mostrarla completa sin deformarla, y
//     respeta la escala y posición que elijas. A la foto de la prenda no se
//     le aplica ningún filtro de color: grano, viñeta y luces van fuera de
//     la foto.
//   · Composición: el texto y la foto nunca se enciman; si sobra espacio
//     se equilibra; nombres largos y precios altos se ajustan solos.
//   · Todo se dibuja con la misma función para la vista previa y para el
//     MP4 (lo que ves es exactamente lo que se exporta).
// ─────────────────────────────────────────────────────────────

// ── Catálogos ────────────────────────────────────────────────
const RL_FORMATOS = {
  reels:   { nombre: 'Instagram Reels', corto: 'Reels', w: 1080, h: 1920, red: 'instagram',
    zona: { arriba: 270, abajo: 1480, izq: 72, der: 1008, derRiel: 930, rielDesde: 1000 }, perfil: { arriba: 240, abajo: 1680 }, publicar: true },
  stories: { nombre: 'Instagram Stories', corto: 'Stories', w: 1080, h: 1920, red: 'instagram',
    zona: { arriba: 250, abajo: 1580, izq: 64, der: 1016, derRiel: 1016, rielDesde: 1920 }, perfil: null, publicar: false },
  tiktok:  { nombre: 'TikTok', corto: 'TikTok', w: 1080, h: 1920, red: 'tiktok',
    zona: { arriba: 200, abajo: 1440, izq: 64, der: 1016, derRiel: 900, rielDesde: 760 }, perfil: { arriba: 240, abajo: 1680 }, publicar: false },
  feed:    { nombre: 'Feed vertical', corto: 'Feed 4:5', w: 1080, h: 1350, red: 'instagram',
    zona: { arriba: 72, abajo: 1278, izq: 106, der: 974, derRiel: 974, rielDesde: 1350 }, perfil: { izq: 34, der: 1046 }, publicar: true },
};
const RL_CALIDADES = {
  estandar: { nombre: 'Estándar', mbps: 6, desc: 'Archivo ligero' },
  alta:     { nombre: 'Alta', mbps: 10, desc: 'Recomendada' },
  maxima:   { nombre: 'Máxima', mbps: 16, desc: 'Fotos lo más nítidas posible' },
};
const RL_PALETAS = {
  cafe:  { nombre: 'Café', fondo: '#2a1d15', fondo2: '#3d2a1e', tinta: '#f3eadb', suave: 'rgba(243,234,219,.74)', acento: '#c99a66', pastilla: '#f3eadb', pastillaTxt: '#2a1d15', borde: 'rgba(243,234,219,.16)', sombra: 'rgba(0,0,0,.55)', velo: 'rgba(42,29,21,.74)', logo: 'blanco', oscuro: true },
  negro: { nombre: 'Negro', fondo: '#0f0e0d', fondo2: '#1c1a18', tinta: '#f5f1ea', suave: 'rgba(245,241,234,.72)', acento: '#d8b27a', pastilla: '#f5f1ea', pastillaTxt: '#0f0e0d', borde: 'rgba(245,241,234,.14)', sombra: 'rgba(0,0,0,.6)', velo: 'rgba(15,14,13,.72)', logo: 'blanco', oscuro: true },
  crema: { nombre: 'Crema', fondo: '#f1e9dc', fondo2: '#e8dcc8', tinta: '#1d1712', suave: 'rgba(29,23,18,.64)', acento: '#8a6239', pastilla: '#1d1712', pastillaTxt: '#f1e9dc', borde: 'rgba(29,23,18,.10)', sombra: 'rgba(70,50,20,.25)', velo: 'rgba(241,233,220,.86)', logo: 'negro', oscuro: false },
  beige: { nombre: 'Beige', fondo: '#d8c6aa', fondo2: '#cbb594', tinta: '#1f1810', suave: 'rgba(31,24,16,.66)', acento: '#5e3f22', pastilla: '#1f1810', pastillaTxt: '#e9dcc6', borde: 'rgba(31,24,16,.12)', sombra: 'rgba(60,40,15,.28)', velo: 'rgba(216,198,170,.84)', logo: 'negro', oscuro: false },
};
const RL_FONDOS = { liso: 'Liso', degradado: 'Degradado', papel: 'Papel', difuminado: 'Foto difuminada' };
const RL_TIPOS = {
  editorial: { nombre: 'Editorial', titulo: t => `500 ${t}px ${RL_SERIF}`, precio: t => `italic 500 ${t}px ${RL_SERIF}`, texto: t => `500 ${t}px ${RL_SANS}`, etiqueta: t => `700 ${t}px ${RL_SANS}`, mayus: false, escala: 1 },
  moderna:   { nombre: 'Moderna', titulo: t => `400 ${t}px "Bebas Neue", ${RL_SANS}`, precio: t => `400 ${t}px "Bebas Neue", ${RL_SANS}`, texto: t => `600 ${t}px ${RL_SANS}`, etiqueta: t => `800 ${t}px ${RL_SANS}`, mayus: true, escala: 1.45 },
  minimal:   { nombre: 'Minimal', titulo: t => `300 ${t}px ${RL_SANS}`, precio: t => `500 ${t}px ${RL_SANS}`, texto: t => `400 ${t}px ${RL_SANS}`, etiqueta: t => `600 ${t}px ${RL_SANS}`, mayus: false, escala: .86 },
  clasica:   { nombre: 'Clásica', titulo: t => `italic 500 ${t}px ${RL_SERIF}`, precio: t => `600 ${t}px ${RL_SERIF}`, texto: t => `500 ${t}px ${RL_SANS}`, etiqueta: t => `700 ${t}px ${RL_SANS}`, mayus: false, escala: 1 },
};
// Transiciones: dur en segundos (a velocidad 1)
const RL_TRANSICIONES = {
  suave:      { nombre: 'Fundido suave', dur: .42 },
  corte:      { nombre: 'Corte con impulso', dur: .24, sfx: 'golpe' },
  desenfoque: { nombre: 'Desenfoque', dur: .55 },
  flash:      { nombre: 'Flash fotográfico', dur: .36, sfx: 'obturador' },
  pelicula:   { nombre: 'Película', dur: .6, sfx: 'proyector' },
  barrido:    { nombre: 'Barrido de cámara', dur: .4, sfx: 'barrido' },
};
const RL_ENTRADAS = { aparecer: 'Aparecer', deslizar: 'Deslizar', revelar: 'Revelar', escala: 'Acercar', desenfoque: 'Enfocar', maquina: 'Máquina de escribir' };
const RL_SALIDAS = { ninguna: 'Ninguna (la transición)', desvanecer: 'Desvanecer', deslizar: 'Subir y salir', desenfoque: 'Desenfocar' };
const RL_MOVIMIENTOS = { zoomIn: 'Zoom lento hacia dentro', zoomOut: 'Zoom lento hacia fuera', panIzq: 'Cámara a la izquierda', panDer: 'Cámara a la derecha', subir: 'Cámara hacia arriba', parallax: 'Parallax', fijo: 'Sin movimiento' };

const RL_PRODUCCION = {
  clasico: { nombre: 'Clásico', desc: 'El diseño de la v59', layout: null, paleta: null, fondo: null, tipografia: 'editorial',
    transiciones: ['suave'], movimientos: ['zoomIn'], entrada: 'aparecer', salida: 'ninguna', efectos: { grano: 0, vineta: 0, luz: 0, polvo: 0 }, seg: 2.6, precio: 'normal', fotos: 'secuencia' },
  editorial: { nombre: 'Vintage Editorial', desc: 'Campaña analógica: grano, película y zoom lento', layout: 'editorial', paleta: 'cafe', fondo: 'papel', tipografia: 'editorial',
    transiciones: ['pelicula', 'desenfoque', 'suave'], movimientos: ['zoomIn', 'panDer', 'zoomOut', 'panIzq'], entrada: 'revelar', salida: 'ninguna', efectos: { grano: .55, vineta: .5, luz: .45, polvo: .35 }, seg: 3.2, precio: 'normal', fotos: 'secuencia', velocidad: .9 },
  drop: { nombre: 'Streetwear Drop', desc: 'Cortes rápidos, letra grande y contador', layout: 'impacto', paleta: 'negro', fondo: 'degradado', tipografia: 'moderna',
    transiciones: ['barrido', 'flash', 'corte'], movimientos: ['zoomIn', 'panIzq', 'parallax', 'panDer'], entrada: 'deslizar', salida: 'ninguna', efectos: { grano: .25, vineta: .35, luz: 0, polvo: 0 }, seg: 2, precio: 'pop', fotos: 'secuencia', velocidad: 1.25, contador: true },
  minimal: { nombre: 'Premium Minimal', desc: 'Fondo limpio, la prenda al centro', layout: 'minimal', paleta: 'crema', fondo: 'liso', tipografia: 'minimal',
    transiciones: ['suave', 'desenfoque'], movimientos: ['zoomIn', 'fijo', 'zoomOut'], entrada: 'aparecer', salida: 'ninguna', efectos: { grano: 0, vineta: 0, luz: 0, polvo: 0 }, seg: 3, precio: 'normal', fotos: 'una', velocidad: .85 },
  arrivals: { nombre: 'New Arrivals', desc: 'Nuevos ingresos uno por uno, con ficha', layout: 'llegadas', paleta: 'beige', fondo: 'difuminado', tipografia: 'clasica',
    transiciones: ['desenfoque', 'suave', 'flash'], movimientos: ['zoomIn', 'panIzq', 'zoomOut', 'panDer'], entrada: 'escala', salida: 'ninguna', efectos: { grano: .2, vineta: .25, luz: .15, polvo: 0 }, seg: 3, precio: 'normal', fotos: 'collage' },
  precio: { nombre: 'Price Drop', desc: 'Precio anterior tachado y precio nuevo', layout: 'precio', paleta: 'negro', fondo: 'degradado', tipografia: 'moderna',
    transiciones: ['flash', 'corte', 'barrido'], movimientos: ['zoomIn', 'zoomOut'], entrada: 'escala', salida: 'ninguna', efectos: { grano: .15, vineta: .3, luz: 0, polvo: 0 }, seg: 2.8, precio: 'tachar', fotos: 'secuencia' },
};

// ── Formato activo (cambia RL.W/H/ZONA/PERFIL) ───────────────
function rlUsarFormato(id) {
  const F = RL_FORMATOS[id] || RL_FORMATOS.reels;
  RL.W = F.w; RL.H = F.h; RL.ZONA = F.zona; RL.PERFIL = F.perfil || { arriba: 0, abajo: F.h };
  return F;
}

// ── Escenas: se concilian con las prendas elegidas ───────────
// Cada prenda elegida tiene al menos una escena; las escenas de prendas que ya no están se quitan.
function rlEscenas() {
  const R = IG.reel, sel = [...rlSeleccion()];
  let esc = (R.escenas || []).filter(e => sel.includes(e.prendaId));
  for (const id of sel) if (!esc.some(e => e.prendaId === id)) esc.push(RlProyecto.escenaNueva(id));
  // Si el orden de "sel" cambió (se eligió desde la cuadrícula), las prendas siguen ese orden
  const orden = [...new Set(esc.map(e => e.prendaId))];
  if (orden.join() !== sel.join()) esc = sel.flatMap(id => esc.filter(e => e.prendaId === id));
  R.escenas = esc;
  return esc;
}
// Reordenar/duplicar/borrar escenas mantiene "sel" en el mismo orden
function rlSincronizarSel() {
  const R = IG.reel;
  R.sel = new Set(R.escenas.map(e => e.prendaId));
}

// ── Estilo resuelto ──────────────────────────────────────────
function rlEstiloResuelto(R) {
  const S = RL_PRODUCCION[R.produccion] || RL_PRODUCCION.clasico;
  const F = RL_FORMATOS[R.formato] || RL_FORMATOS.reels;
  const v59 = (R.produccion || 'clasico') === 'clasico' && (R.formato || 'reels') !== 'tiktok' && F.h === 1920 && R.paleta === 'auto' && R.tipografia === 'auto' && R.fondo === 'auto' && R.posTexto === 'auto';
  // El dibujo de la v59 cabe en Reels y Stories; TikTok tapa más abajo y a la derecha.
  // Clásico en otro formato (o con ajustes cambiados): mismo diseño, motor general
  const clasicoP = RL_PLANTILLAS[R.plantilla] || RL_PLANTILLAS.galeria;
  const paletaC = R.plantilla === 'claro' ? 'crema' : 'negro';
  const paleta = R.paleta !== 'auto' ? R.paleta : (S.paleta || paletaC);
  const P = { ...RL_PALETAS[paleta] };
  if (!S.paleta && R.paleta === 'auto') Object.assign(P, { fondo: clasicoP.fondo, tinta: clasicoP.tinta, suave: clasicoP.suave, acento: clasicoP.acento, pastilla: clasicoP.pastilla, pastillaTxt: clasicoP.pastillaTxt, borde: clasicoP.borde, sombra: clasicoP.sombra, velo: clasicoP.velo, logo: clasicoP.logo });
  const efectosOn = R.efectos === 'no' ? 0 : R.efectos === 'si' ? 1 : -1;
  const ef = { ...S.efectos };
  if (efectosOn === 0) for (const k in ef) ef[k] = 0;
  if (efectosOn === 1 && !Object.values(ef).some(Boolean)) Object.assign(ef, { grano: .35, vineta: .35, luz: .2, polvo: .15 });
  return {
    S, F, v59, P,
    layout: S.layout || (R.plantilla === 'completa' ? 'completa' : 'tarjeta'),
    tipo: RL_TIPOS[R.tipografia !== 'auto' ? R.tipografia : S.tipografia] || RL_TIPOS.editorial,
    fondo: R.fondo !== 'auto' ? R.fondo : (S.fondo || (R.plantilla === 'claro' ? 'liso' : 'difuminado')),
    efectos: ef,
  };
}

// ── Línea de tiempo ──────────────────────────────────────────
// segs: [{ tipo: 'intro'|'prenda'|'cierre', t0, dur, i (índice del item), tr: { tipo, dur } | null }]
function rlLineaTiempo(R, items, beats, E) {
  const segs = [];
  const S = E.S, vel = Math.max(.5, Math.min(2, R.velocidad || 1));
  if (R.intro?.activa !== false) segs.push({ tipo: 'intro', dur: Number(R.intro?.dur) || RL.INTRO });
  items.forEach((it, i) => segs.push({ tipo: 'prenda', i, dur: Number(it.esc.dur) || R.seg }));
  if (R.cierre?.activa !== false) segs.push({ tipo: 'cierre', dur: Number(R.cierre?.dur) || RL.OUTRO });
  // Duración total pedida: se reparte en proporción
  const bruto = segs.reduce((a, s) => a + s.dur, 0);
  if (R.durTotal > 0 && bruto > 0 && Math.abs(R.durTotal - bruto) > .05) {
    const f = R.durTotal / bruto;
    segs.forEach(s => { s.dur = Math.max(.8, s.dur * f); });
  }
  // Cortes al ritmo: cada frontera se mueve al golpe más cercano (sin dejar escenas de menos de 0.8 s)
  if (beats?.length > 1 && R.audio?.ritmo) {
    const periodo = (beats[beats.length - 1] - beats[0]) / (beats.length - 1);
    let t = 0;
    for (let k = 0; k < segs.length - 1; k++) {
      const meta = t + segs[k].dur;
      let mejor = null;
      for (const b of beats) if (Math.abs(b - meta) <= periodo * .6 && b - t >= .8 && (mejor === null || Math.abs(b - meta) < Math.abs(mejor - meta))) mejor = b;
      if (mejor !== null) { const dif = mejor - meta; segs[k].dur += dif; segs[k + 1].dur = Math.max(.8, segs[k + 1].dur - dif); }
      t += segs[k].dur;
    }
  }
  let t = 0;
  segs.forEach((s, k) => {
    s.dur = Math.round(s.dur * 1000) / 1000;
    s.t0 = Math.round(t * 1000) / 1000; t += s.dur;
    if (k === 0) { s.tr = null; return; }
    const esc = s.tipo === 'prenda' ? items[s.i].esc : null;
    let tipo = esc && esc.transicion !== 'auto' ? esc.transicion : R.transicion !== 'auto' ? R.transicion : S.transiciones[(k - 1) % S.transiciones.length];
    if (!RL_TRANSICIONES[tipo]) tipo = 'suave';
    const base = E.v59 && tipo === 'suave' ? RL.TR : RL_TRANSICIONES[tipo].dur / vel;
    s.tr = { tipo, dur: Math.min(base, segs[k - 1].dur * .45, s.dur * .45) };
  });
  return { segs, total: Math.round(t * 1000) / 1000, beats: beats || [] };
}
function rlSegEn(L, t) {
  const s = L.segs;
  for (let k = s.length - 1; k >= 0; k--) if (t >= s[k].t0 - 1e-9) return k;
  return 0;
}
// Efectos de sonido en los cortes (para la mezcla)
function rlSfxDeLinea(L) {
  return L.segs.filter(s => s.tr && RL_TRANSICIONES[s.tr.tipo]?.sfx).map(s => ({ t: s.t0 + (s.tr.tipo === 'barrido' ? s.tr.dur * .5 : s.tr.tipo === 'flash' ? s.tr.dur * .5 : 0), tipo: RL_TRANSICIONES[s.tr.tipo].sfx }));
}

// ── Fotos inteligentes ───────────────────────────────────────
// Busca el fondo liso alrededor de la prenda (orillas parejas) y devuelve la caja que la contiene.
// No cambia la foto: solo decide qué parte se encuadra.
function rlAnalizar(img) {
  const caja = { x: 0, y: 0, w: img.width, h: img.height, recortada: false, fondo: null };
  try {
    const K = 72, esc = K / Math.max(img.width, img.height), w = Math.max(8, Math.round(img.width * esc)), h = Math.max(8, Math.round(img.height * esc));
    const c = rlLienzo(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, px = (i, j) => { const o = (j * w + i) * 4; return [d[o], d[o + 1], d[o + 2]]; };
    const borde = [];
    for (let i = 0; i < w; i++) { borde.push(px(i, 0), px(i, h - 1)); }
    for (let j = 1; j < h - 1; j++) { borde.push(px(0, j), px(w - 1, j)); }
    const med = [0, 1, 2].map(k => borde.map(p => p[k]).sort((a, b) => a - b)[borde.length >> 1]);
    const dist = p => Math.abs(p[0] - med[0]) + Math.abs(p[1] - med[1]) + Math.abs(p[2] - med[2]);
    const parejos = borde.filter(p => dist(p) < 40).length / borde.length;
    caja.fondo = med;
    if (parejos < .82) return caja;               // fondo con cosas: se usa la foto completa
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (dist(px(i, j)) > 52) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    if (x1 < 0) return caja;
    const m = 1;   // margen para no rozar la prenda
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    const bw = (x1 - x0 + 1) / w, bh = (y1 - y0 + 1) / h;
    if (bw * bh > .9 || bw < .2 || bh < .2) return caja;
    return { x: x0 / esc, y: y0 / esc, w: Math.min(img.width - x0 / esc, (x1 - x0 + 1) / esc), h: Math.min(img.height - y0 / esc, (y1 - y0 + 1) / esc), recortada: true, fondo: med };
  } catch { return caja; }
}
// Llenar el cuadro (cubrir) solo si se pierde poca prenda; si no, se muestra completa (contener)
function rlEncaje(aspFoto, aspCaja, tolerancia = .12) {
  const perdida = 1 - Math.min(aspCaja / aspFoto, aspFoto / aspCaja);
  return perdida <= tolerancia ? 'cubrir' : 'contener';
}

// ── Movimiento y entradas ────────────────────────────────────
function rlMov(tipo, q, amp) {
  const e = rlSuave(Math.min(1.15, Math.max(0, q)));
  switch (tipo) {
    case 'zoomIn':   return { z: 1 + .085 * amp * e, x: 0, y: -8 * amp * e, fx: 0 };
    case 'zoomOut':  return { z: 1 + .085 * amp * (1 - e), x: 0, y: 0, fx: 0 };
    case 'panIzq':   return { z: 1 + .05 * amp, x: (1 - 2 * e) * 34 * amp, y: 0, fx: 0 };
    case 'panDer':   return { z: 1 + .05 * amp, x: (2 * e - 1) * 34 * amp, y: 0, fx: 0 };
    case 'subir':    return { z: 1 + .05 * amp, x: 0, y: (1 - 2 * e) * 26 * amp, fx: 0 };
    case 'parallax': return { z: 1 + .04 * amp, x: (1 - 2 * e) * 22 * amp, y: 0, fx: (2 * e - 1) * 46 * amp };
    default:         return { z: 1, x: 0, y: 0, fx: 0 };
  }
}
// 0 → 1 para la entrada de un elemento que empieza en "desde"
const rlEnt = (A, tl, desde) => rlSale((tl - desde / A.vel) / (.48 / A.vel));
// Salida (1 → 0) en el último tramo de la escena
function rlSal(A, it, tl, dur) {
  const tipo = it.salida;
  if (tipo === 'ninguna') return 1;
  const d = .34 / A.vel;
  return 1 - rlLim((tl - (dur - d)) / d);
}

// ── Utilidades de dibujo ─────────────────────────────────────
function rlCapa(n) {
  RL.capas ||= {};
  const k = n + ':' + RL.W + 'x' + RL.H;
  if (!RL.capas[k]) { const c = rlLienzo(RL.W, RL.H), x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; RL.capas[k] = { c, x }; }
  return RL.capas[k];
}
function rlSoltarCapas() { RL.capas = {}; RL.ruidos = null; RL.vinetas = {}; RL.papeles = {}; }
// ¿El navegador desenfoca de verdad con ctx.filter? (Safari viejo tiene la propiedad pero no hace nada)
function rlFiltroOK() {
  if (RL.filtroOK != null) return RL.filtroOK;
  try {
    const a = rlLienzo(16, 16), x = a.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#000'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#fff'; x.fillRect(7, 0, 2, 16);
    const b = rlLienzo(16, 16), y = b.getContext('2d', { willReadFrequently: true });
    if (typeof y.filter !== 'string') return (RL.filtroOK = false);
    y.filter = 'blur(3px)'; y.drawImage(a, 0, 0);
    RL.filtroOK = y.getImageData(3, 8, 1, 1).data[0] > 10;
  } catch { RL.filtroOK = false; }
  return RL.filtroOK;
}
// Dibuja una capa desenfocada (con filtro o, si no hay, achicando y agrandando)
function rlConDesenfoque(ctx, fuente, px, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha;
  if (px < .6) { ctx.drawImage(fuente, 0, 0, RL.W, RL.H); ctx.restore(); return; }
  if (rlFiltroOK()) { ctx.filter = `blur(${px.toFixed(1)}px)`; ctx.drawImage(fuente, 0, 0, RL.W, RL.H); ctx.filter = 'none'; }
  else {
    const f = Math.max(2, Math.min(24, px / 1.6)), w = Math.max(2, Math.round(RL.W / f)), h = Math.max(2, Math.round(RL.H / f));
    RL.chica ||= rlLienzo(8, 8);
    const c = RL.chica; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, w, h); x.drawImage(fuente, 0, 0, w, h);
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c, 0, 0, RL.W, RL.H);
  }
  ctx.restore();
}
// Ruido de película (3 cuadros que se alternan) y textura de papel, hechos una sola vez
function rlRuido(k) {
  if (!RL.ruidos) {
    RL.ruidos = [0, 1, 2].map(s => {
      const c = rlLienzo(256, 256), x = c.getContext('2d'), im = x.createImageData(256, 256), r = rlAzar(s * 7919 + 3);
      for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      x.putImageData(im, 0, 0); return c;
    });
  }
  return RL.ruidos[k % 3];
}
function rlAzar(sem) { let s = (sem >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function rlPapel(P) {
  RL.papeles ||= {};
  const k = P.fondo + RL.W + 'x' + RL.H;
  if (RL.papeles[k]) return RL.papeles[k];
  const c = rlLienzo(RL.W / 2, RL.H / 2), x = c.getContext('2d'), r = rlAzar(11);
  x.fillStyle = P.fondo; x.fillRect(0, 0, c.width, c.height);
  const g = x.createRadialGradient(c.width * .5, c.height * .42, 0, c.width * .5, c.height * .42, c.height * .75);
  g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(0,0,0,.10)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.globalAlpha = P.oscuro ? .05 : .07;
  for (let i = 0; i < 2600; i++) { x.fillStyle = r() > .5 ? '#fff' : '#000'; x.fillRect(r() * c.width, r() * c.height, 1 + r() * 2, 1); }
  x.globalAlpha = P.oscuro ? .04 : .05; x.strokeStyle = P.oscuro ? '#fff' : '#5b4630'; x.lineWidth = 1;
  for (let i = 0; i < 140; i++) { const y = r() * c.height, xx = r() * c.width; x.beginPath(); x.moveTo(xx, y); x.lineTo(xx + 20 + r() * 60, y + (r() - .5) * 4); x.stroke(); }
  return (RL.papeles[k] = c);
}
function rlVineta() {
  RL.vinetas ||= {};
  const k = RL.W + 'x' + RL.H;
  if (RL.vinetas[k]) return RL.vinetas[k];
  const c = rlLienzo(RL.W / 4, RL.H / 4), x = c.getContext('2d');
  const g = x.createRadialGradient(c.width / 2, c.height / 2, c.height * .28, c.width / 2, c.height / 2, c.height * .72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return (RL.vinetas[k] = c);
}

// ── Fondo de una escena ──────────────────────────────────────
function rlgFondo(ctx, A, it, desplaza = 0) {
  const P = A.P;
  if (A.fondo === 'difuminado' && it?.fondo) return rlFondo(ctx, it, P, 1.12 + Math.abs(desplaza) / 1400);
  if (A.fondo === 'papel') { ctx.drawImage(rlPapel(P), -20 + desplaza * .5, -20, RL.W + 40, RL.H + 40); return; }
  if (A.fondo === 'degradado') {
    const g = ctx.createLinearGradient(0, 0, 0, RL.H);
    g.addColorStop(0, P.fondo2); g.addColorStop(.55, P.fondo); g.addColorStop(1, P.fondo);
    ctx.fillStyle = g; ctx.fillRect(0, 0, RL.W, RL.H); return;
  }
  ctx.fillStyle = P.fondo; ctx.fillRect(0, 0, RL.W, RL.H);
}

// ── Composición de una escena ────────────────────────────────
const RL_LAYOUT = {
  editorial: { al: 'left', ancho: .94, tol: .12, marco: 'impreso', cab: true },
  impacto:   { al: 'left', ancho: 1, tol: .22, marco: 'recto', cab: true },
  minimal:   { al: 'center', ancho: .78, tol: .08, marco: 'suave', cab: false },
  llegadas:  { al: 'center', ancho: .86, tol: .12, marco: 'tarjeta', cab: true },
  precio:    { al: 'center', ancho: .86, tol: .14, marco: 'tarjeta', cab: true },
  tarjeta:   { al: 'center', ancho: .86, tol: .12, marco: 'tarjeta', cab: true },
  completa:  { al: 'left', ancho: 1, tol: 1, marco: 'completa', cab: true },
};
function rlDisponibilidad(p) { return p.apartada ? 'Apartada' : 'Disponible'; }
function rlDetalles(it) {
  const p = it.p, c = it.campos;
  return [c.talla && rlTalla(p) && 'Talla ' + rlTalla(p), c.estado && p.estado].filter(Boolean).join('  ·  ');
}
// Bloque de texto medido (líneas con su fuente, color y alto). No dibuja.
function rlgBloque(ctx, A, it, maxW, al) {
  const T = A.T, P = A.P, L = [], c = it.campos, p = it.p, e = RL_ESTILOS[A.estilo] || RL_ESTILOS.nuevos;
  const mx = s => T.mayus ? String(s).toUpperCase() : String(s);
  const lay = A.layout, k = T.escala;
  const add = (tipo, s, f, color, tam, antes, esp = 0) => { if (s) L.push({ tipo, s, f, c: color, tam, alto: Math.round(tam * 1.12), antes, esp, al }); };
  const marca = c.marca ? (p.marca || '') : '';
  const extra = it.extra;
  if (lay === 'llegadas') add('etiqueta', String(e.etiqueta === 'NUEVO' ? 'NUEVO INGRESO' : e.etiqueta).toUpperCase(), T.etiqueta(24), P.acento, 24, 0, 6);
  if (lay === 'impacto' && A.contador) add('etiqueta', `PIEZA ${rlDos(it.idx + 1)}/${rlDos(A.items.length)}${c.disponibilidad ? '  ·  ' + rlDisponibilidad(p).toUpperCase() : ''}`, T.etiqueta(26), P.acento, 26, 0, 5);
  if (marca && lay !== 'impacto') add('marca', rlRecortar(ctx, marca.toUpperCase(), maxW, T.etiqueta(lay === 'minimal' ? 22 : 26), lay === 'minimal' ? 8 : 5), T.etiqueta(lay === 'minimal' ? 22 : 26), lay === 'minimal' ? P.suave : P.acento, lay === 'minimal' ? 22 : 26, L.length ? 18 : 0, lay === 'minimal' ? 8 : 5);
  if (c.nombre && p.nombre) {
    const mx1 = { editorial: 74, impacto: 128, minimal: 56, llegadas: 64, precio: 58, tarjeta: 60, completa: 80 }[lay] || 64;
    const base = Math.round(mx1 * (lay === 'impacto' ? 1 : k));
    const nom = rlAjustar(ctx, mx(p.nombre), maxW, T.titulo, { max: base, min: Math.round(base * .74), max2: Math.round(base * .84), min2: Math.round(base * .62) });
    nom.lineas.forEach((l, j) => add('nombre', l, T.titulo(nom.tam), P.tinta, nom.tam, j === 0 ? (L.length ? 14 : 0) : 0));
    if (nom.lineas.length) L[L.length - 1].alto = Math.round(nom.tam * (lay === 'impacto' ? .98 : 1.1));
    L.filter(x => x.tipo === 'nombre').forEach(x => { x.alto = Math.round(nom.tam * (lay === 'impacto' ? .96 : 1.1)); });
  }
  if (marca && lay === 'impacto') add('marca', rlRecortar(ctx, marca.toUpperCase(), maxW, T.texto(30), 3), T.texto(30), P.suave, 30, 10, 3);
  const det = rlDetalles(it);
  if (det) add('detalle', rlRecortar(ctx, det, maxW, T.texto(lay === 'minimal' ? 26 : 30), 1), T.texto(lay === 'minimal' ? 26 : 30), P.suave, lay === 'minimal' ? 26 : 30, 14, 1);
  if (c.disponibilidad && lay !== 'impacto') add('disp', rlDisponibilidad(p).toUpperCase(), T.etiqueta(22), p.apartada ? '#c0573e' : P.acento, 22, 12, 4);
  if (extra) add('extra', rlRecortar(ctx, extra, maxW, T.texto(28)), T.texto(28), P.tinta, 28, 12, 0);
  if (c.precio && Number(p.precio_venta) > 0) {
    let tam = { editorial: 78, impacto: 104, minimal: 46, llegadas: 70, precio: 112, tarjeta: 72, completa: 86 }[lay] || 72;
    if (T.mayus && lay !== 'impacto' && lay !== 'precio') tam = Math.round(tam * 1.15);
    const conAnt = c.anterior && Number(p.precioAnterior) > Number(p.precio_venta);
    while (tam > 34 && rlAnchoPrecio(ctx, A, p, tam, conAnt) > maxW) tam -= 4;
    L.push({ tipo: 'precio', s: '$' + igNum(p.precio_venta), tam, alto: Math.round(tam * (lay === 'precio' && conAnt ? 1.75 : 1.02)), antes: lay === 'minimal' ? 18 : 24, al, conAnt });
  }
  // + margen abajo: los rasgos que bajan de la línea (g, p, $) no tocan la orilla de la zona
  const alto = L.reduce((a, l) => a + l.antes + l.alto, 0) + 12;
  return { lineas: L, alto };
}
function rlAnchoPrecio(ctx, A, p, tam, conAnt) {
  const T = A.T, precio = '$' + igNum(p.precio_venta);
  const wP = rlAncho(ctx, precio, T.precio(tam));
  if (!conAnt) return wP;
  if (A.layout === 'precio') return Math.max(wP, rlAncho(ctx, '$' + igNum(p.precioAnterior), T.precio(Math.round(tam * .5))) + 40 + 140);
  const ant = rlAncho(ctx, '$' + igNum(p.precioAnterior), T.texto(Math.round(tam * .44)));
  const pct = Math.round((1 - Number(p.precio_venta) / Number(p.precioAnterior)) * 100);
  return wP + 24 + ant + (pct >= 5 ? 20 + rlAncho(ctx, `-${pct}%`, T.etiqueta(Math.round(tam * .34)), 1) + 32 : 0);
}
function rlgComponer(A, it) {
  const firma = A.firmaComp + '|' + it.firma;
  RL.comps ||= new Map();
  if (RL.comps.has(firma)) return RL.comps.get(firma);
  const Z = RL.ZONA, W = RL.W, lay = RL_LAYOUT[A.layout] || RL_LAYOUT.tarjeta, ctx = rlMedidor();
  const pos = it.posTexto !== 'auto' ? it.posTexto : (A.posTexto !== 'auto' ? A.posTexto : 'abajo');
  const cab = lay.cab ? 58 : 0, gap = A.layout === 'impacto' ? 34 : 44;
  // Ancho del texto: abajo esquiva la columna de botones; centrado queda simétrico
  const derTxt = pos === 'abajo' ? Z.derRiel : Z.der;
  const xI = lay.al === 'center' ? Math.max(Z.izq, W - derTxt) : Z.izq;
  const maxW = derTxt - xI;
  const bloque = rlgBloque(ctx, A, it, maxW, lay.al);
  const out = { pos, cab, bloque, xT: lay.al === 'center' ? (xI + derTxt) / 2 : xI, maxW, al: lay.al, foto: null, insertos: [], encaje: 'cubrir' };
  const img = it.fotos[0], an = it.analisis?.[0];
  if (A.layout === 'completa') {
    out.foto = { x: 0, y: 0, w: W, h: RL.H, completa: true };
    out.yT = pos === 'abajo' ? Z.abajo - bloque.alto : Z.arriba + cab;
    rlComponerInsertos(A, it, out);
    RL.comps.set(firma, out); return out;
  }
  // Área de la foto
  let y0 = Z.arriba + cab, y1 = Z.abajo;
  if (pos === 'abajo') y1 = Z.abajo - bloque.alto - gap; else y0 = Z.arriba + cab + bloque.alto + gap;
  let x0 = Z.izq, x1 = Z.der;
  if (y1 > Z.rielDesde) { x1 = Z.derRiel; x0 = Math.max(Z.izq, W - Z.derRiel); }
  const anchoMax = (x1 - x0) * lay.ancho;
  x0 = (x0 + x1) / 2 - anchoMax / 2; x1 = x0 + anchoMax;
  if (!img || y1 - y0 < 160) {   // sin foto: solo texto, centrado en la zona
    out.foto = null;
    out.yT = Z.arriba + cab + Math.max(0, (Z.abajo - Z.arriba - cab - bloque.alto) / 2);
    RL.comps.set(firma, out); return out;
  }
  const holgura = lay.marco === 'recto' ? 0 : 18;   // espacio para el zoom de la tarjeta
  const area = { x: x0 + holgura, y: y0 + holgura, w: x1 - x0 - holgura * 2, h: y1 - y0 - holgura * 2 };
  const asp = (an?.w || img.width) / (an?.h || img.height), aspA = area.w / area.h;
  const encaje = rlEncaje(asp, aspA, lay.tol);
  let r;
  if (encaje === 'cubrir') r = { ...area };
  else {
    const s = Math.min(area.w / asp, area.h) ;
    const h = Math.min(area.h, s), w = h * asp > area.w ? area.w : h * asp, hh = w / asp;
    r = { x: area.x + (area.w - w) / 2, y: pos === 'abajo' ? area.y + area.h - hh : area.y, w, h: hh };
  }
  // Equilibrar: si sobra alto, el grupo foto + texto se centra en la zona
  const libre = (area.h - r.h);
  if (libre > 8) {
    const mueve = libre / 2;
    if (pos === 'abajo') { r.y = area.y + mueve; out.yT = r.y + r.h + holgura + gap; }
    else { out.yT = Z.arriba + cab + mueve; r.y = out.yT + bloque.alto + gap + holgura; }
  } else out.yT = pos === 'abajo' ? Z.abajo - bloque.alto : Z.arriba + cab;
  out.foto = r; out.encaje = encaje; out.holgura = holgura;
  rlComponerInsertos(A, it, out);
  RL.comps.set(firma, out);
  return out;
}
// Fotos extra en modo collage: tarjetas más chicas sobre la esquina de la foto principal (dentro de la zona)
function rlComponerInsertos(A, it, out) {
  if (it.modoFotos !== 'collage' || it.fotos.length < 2 || !out.foto) return;
  const Z = RL.ZONA, r = out.foto.completa ? { x: Z.izq, y: Z.arriba + 80, w: Z.der - Z.izq, h: (out.yT - 40) - (Z.arriba + 80) } : out.foto;
  const lim = { x0: Z.izq, x1: Z.der, y0: Z.arriba + out.cab, y1: out.pos === 'abajo' ? out.yT - 24 : Z.abajo };
  it.fotos.slice(1, 3).forEach((img, k) => {
    const an = it.analisis?.[k + 1], asp = (an?.w || img.width) / (an?.h || img.height);
    let w = r.w * .4, h = w / Math.max(.55, Math.min(1.6, asp));
    if (h > r.h * .55) { h = r.h * .55; w = h * Math.max(.55, Math.min(1.6, asp)); }
    let x = k === 0 ? r.x + r.w - w * .78 : r.x - w * .22, y = k === 0 ? r.y + r.h - h * .8 : r.y + r.h * .06;
    const der = (y + h > Z.rielDesde) ? Z.derRiel : lim.x1;
    x = Math.max(lim.x0 + 6, Math.min(der - w - 6, x)); y = Math.max(lim.y0 + 6, Math.min(lim.y1 - h - 6, y));
    out.insertos.push({ x, y, w, h, k: k + 1, desde: .32 + k * .22 });
  });
}

// ── Dibujar la foto en su cuadro (sin deformar, sin filtros) ─
function rlgFoto(ctx, img, an, r, encaje, mov, aj, opciones = {}) {
  const s0 = an || { x: 0, y: 0, w: img.width, h: img.height };
  const esc = aj?.escala || 1, ax = aj?.x || 0, ay = aj?.y || 0;
  if (encaje === 'cubrir' || opciones.completa) {
    const s = Math.max(r.w / s0.w, r.h / s0.h) * mov.z * esc;
    const iw = s0.w * s, ih = s0.h * s;
    const holgX = Math.max(0, (iw - r.w) / 2), holgY = Math.max(0, (ih - r.h) / 2);
    const dx = Math.max(-holgX, Math.min(holgX, mov.x * (mov.z > 1 ? 1 : 0) + ax * holgX)), dy = Math.max(-holgY, Math.min(holgY, mov.y + ay * holgY));
    ctx.drawImage(img, s0.x, s0.y, s0.w, s0.h, r.x + (r.w - iw) / 2 + dx, r.y + (r.h - ih) / 2 + dy, iw, ih);
  } else {
    const s = Math.min(r.w / s0.w, r.h / s0.h) * esc, iw = s0.w * s, ih = s0.h * s;
    ctx.drawImage(img, s0.x, s0.y, s0.w, s0.h, r.x + (r.w - iw) / 2 + ax * r.w * .25, r.y + (r.h - ih) / 2 + ay * r.h * .25, iw, ih);
  }
}
function rlgMarco(ctx, A, r, marco, pintar) {
  const P = A.P;
  if (marco === 'impreso') {
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(r.x + 12, r.y + 14, r.w, r.h);
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); ctx.fillStyle = P.fondo2 || P.fondo; ctx.fillRect(r.x, r.y, r.w, r.h); pintar(); ctx.restore();
    ctx.strokeStyle = P.oscuro ? 'rgba(243,234,219,.55)' : 'rgba(29,23,18,.35)'; ctx.lineWidth = 2; ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    return;
  }
  const rad = marco === 'recto' ? 0 : marco === 'suave' ? 8 : 26;
  if (marco !== 'recto') {
    ctx.save(); ctx.shadowColor = P.sombra; ctx.shadowBlur = marco === 'suave' ? 40 : 56; ctx.shadowOffsetY = 18;
    ctx.fillStyle = P.fondo; rlRedondo(ctx, r.x, r.y, r.w, r.h, rad); ctx.fill(); ctx.restore();
  }
  ctx.save(); rlRedondo(ctx, r.x, r.y, r.w, r.h, rad); ctx.clip(); ctx.fillStyle = P.fondo2 || P.fondo; ctx.fillRect(r.x, r.y, r.w, r.h); pintar(); ctx.restore();
  if (marco === 'tarjeta') { ctx.strokeStyle = P.borde; ctx.lineWidth = 2; rlRedondo(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, rad - 1); ctx.stroke(); }
}

// ── Escena de prenda (motor general) ─────────────────────────
function rlgEscena(ctx, A, seg, tl, fA, cA, desliz) {
  const it = A.items[seg.i], S = seg.dur, P = A.P, lay = RL_LAYOUT[A.layout] || RL_LAYOUT.tarjeta;
  const comp = rlgComponer(A, it), q = tl / S;
  const mov = rlMov(it.movimiento, q, A.amp);
  const dx = desliz * 150;
  if (fA > 0) {
    ctx.globalAlpha = fA;
    if (A.layout === 'completa' && it.fotos[0]) {
      rlFotos(ctx, it, tl, S, (img, u) => {
        const an = it.analisis[it.fotos.indexOf(img)];
        const asp = (an?.w || img.width) / (an?.h || img.height);
        if (asp > .92) { rlFondo(ctx, it, P, 1.12); rlgFoto(ctx, img, an, { x: 0, y: RL.ZONA.arriba + 20, w: RL.W, h: Math.max(200, comp.yT - RL.ZONA.arriba - 80) }, 'contener', mov, it.ajuste(0)); }
        else rlgFoto(ctx, img, an, { x: 0, y: 0, w: RL.W, h: RL.H }, 'cubrir', { ...mov, z: mov.z + .02 * u }, it.ajuste(0), { completa: true });
      });
      const g = ctx.createLinearGradient(0, comp.pos === 'abajo' ? comp.yT - 420 : 0, 0, comp.pos === 'abajo' ? RL.H : comp.yT + comp.bloque.alto + 300);
      if (comp.pos === 'abajo') { g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.45, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,.88)'); ctx.fillStyle = g; ctx.fillRect(0, comp.yT - 420, RL.W, RL.H); }
      else { g.addColorStop(0, 'rgba(0,0,0,.88)'); g.addColorStop(.6, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, RL.W, comp.yT + comp.bloque.alto + 300); }
    } else rlgFondo(ctx, A, it, mov.fx);
  }
  if (cA <= .002) return;
  const sal = rlSal(A, it, tl, S), salT = it.salida;
  const cS = cA * sal, sube = salT === 'deslizar' ? (1 - sal) * -50 : 0;
  if (salT === 'desenfoque' && sal < 1 && rlFiltroOK()) ctx.filter = `blur(${((1 - sal) * 14).toFixed(1)}px)`;
  // Foto principal
  if (comp.foto && !comp.foto.completa) {
    const a = rlEnt(A, tl, 0), ent = it.entrada;
    let r = { ...comp.foto };
    if (comp.encaje === 'contener' && lay.marco !== 'recto') { const z = 1 + (mov.z - 1) * .45; r = { x: r.x - r.w * (z - 1) / 2 + mov.x * .35, y: r.y - r.h * (z - 1) / 2, w: r.w * z, h: r.h * z }; }
    r.x += dx;
    ctx.save();
    ctx.globalAlpha = cS * (ent === 'revelar' ? 1 : a);
    if (ent === 'escala') { const z = .93 + .07 * a; ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(z, z); ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2)); }
    if (ent === 'deslizar') ctx.translate((1 - a) * 110, 0);
    if (ent === 'desenfoque' && a < 1 && rlFiltroOK()) ctx.filter = `blur(${((1 - a) * 16).toFixed(1)}px)`;
    if (ent === 'revelar') { ctx.beginPath(); ctx.rect(r.x - 30, r.y + r.h * (1 - a) - 30, r.w + 60, r.h * a + 60); ctx.clip(); }
    ctx.translate(0, sube);
    rlgMarco(ctx, A, r, lay.marco, () => {
      if (it.modoFotos === 'collage' || it.fotos.length < 2) rlgFoto(ctx, it.fotos[0], it.analisis[0], r, comp.encaje === 'contener' ? 'cubrir' : 'cubrir', mov, it.ajuste(0));
      else rlFotos(ctx, it, tl, S, (img, u) => { const j = it.fotos.indexOf(img); rlgFoto(ctx, img, it.analisis[j], r, 'cubrir', { ...mov, z: mov.z + .015 * u }, it.ajuste(j)); });
    });
    ctx.restore();
    if (A.fotosMed) A.fotosMed.push({ ...comp.foto, principal: true });
  }
  // Collage: fotos que aparecen de a poco
  for (const ins of comp.insertos) {
    const a = rlSale((tl - ins.desde * S) / (.5 / A.vel)); if (a <= 0) continue;
    const img = it.fotos[ins.k]; if (!img) continue;
    const r = { x: ins.x + dx + (1 - a) * 60, y: ins.y + (1 - a) * 30 + sube, w: ins.w, h: ins.h };
    ctx.save(); ctx.globalAlpha = cS * a;
    rlgMarco(ctx, A, r, 'tarjeta', () => rlgFoto(ctx, img, it.analisis[ins.k], r, 'cubrir', { z: 1.02, x: 0, y: 0 }, it.ajuste(ins.k)));
    ctx.restore();
    if (A.fotosMed) A.fotosMed.push({ ...ins, principal: false });
  }
  // Encabezado: número y etiqueta
  if (comp.cab) {
    const a = rlEnt(A, tl, .08); ctx.globalAlpha = cS * a;
    const Z = RL.ZONA, fC = A.T.etiqueta(24), y = Z.arriba + 30 + sube;
    const num = A.layout === 'editorial' ? `N° ${rlDos(it.idx + 1)}` : `${rlDos(it.idx + 1)} / ${rlDos(A.items.length)}`;
    const w = rlLinea(ctx, A, num, Z.izq + dx, y, { f: fC, c: A.layout === 'completa' ? '#fff' : P.acento, esp: 4 });
    const e = RL_ESTILOS[A.estilo] || RL_ESTILOS.nuevos;
    const der = A.layout === 'impacto' && A.contador ? 'DROP' : e.etiqueta;
    rlLinea(ctx, A, rlRecortar(ctx, der, Z.der - Z.izq - w - 40, fC, 4), Z.der + dx, y, { f: fC, c: A.layout === 'completa' ? 'rgba(255,255,255,.8)' : P.suave, al: 'right', esp: 4 });
    if (A.layout === 'editorial') { ctx.fillStyle = P.borde; ctx.fillRect(Z.izq + dx, y + 16, Z.der - Z.izq, 1.5); }
  }
  // Texto
  rlgTextos(ctx, A, it, comp, tl, cS, dx, sube);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
}
function rlgTextos(ctx, A, it, comp, tl, cA, dx, sube) {
  const P = A.P, ent = it.entrada, conCompleta = A.layout === 'completa';
  let y = comp.yT, k = 0;
  for (const l of comp.bloque.lineas) {
    y += l.antes;
    const base = y + l.alto * (l.tipo === 'precio' ? .86 : .8);
    const desde = .16 + k * .07; k++;
    const a = rlEnt(A, tl, desde);
    if (a <= 0 && !A.medidas) { y += l.alto; continue; }
    const x = comp.xT + dx;
    const color = conCompleta ? (l.tipo === 'nombre' || l.tipo === 'precio' || l.tipo === 'extra' ? '#fff' : l.tipo === 'marca' || l.tipo === 'etiqueta' ? P.acento : 'rgba(255,255,255,.82)') : l.c;
    ctx.save();
    ctx.globalAlpha = cA * Math.max(0, a);
    let yy = base + sube, xx = x;
    if (ent === 'aparecer' || ent === 'maquina' && l.tipo !== 'nombre') yy += (1 - a) * 26;
    if (ent === 'deslizar') xx += (1 - a) * (comp.al === 'center' ? 0 : -70), yy += comp.al === 'center' ? (1 - a) * 30 : 0;
    if (ent === 'escala') { const z = .9 + .1 * a; ctx.translate(xx, yy); ctx.scale(z, z); ctx.translate(-xx, -yy); }
    if (ent === 'desenfoque' && a < 1 && rlFiltroOK()) ctx.filter = `blur(${((1 - a) * 12).toFixed(1)}px)`;
    if (ent === 'revelar') { const w = comp.maxW + 40, x0 = comp.al === 'center' ? x - w / 2 : x - 10; ctx.beginPath(); ctx.rect(x0, yy - l.alto * 1.2, w * a, l.alto * 1.6); ctx.clip(); ctx.globalAlpha = cA; }
    if (l.tipo === 'precio') rlgPrecio(ctx, A, it, l, xx, yy, tl, desde, cA * Math.max(0, a), conCompleta);
    else {
      let s = l.s;
      if (ent === 'maquina' && l.tipo === 'nombre' && a < 1) { const n = Math.round(s.length * a); s = s.slice(0, n); }
      if (A.medidas && s !== l.s) s = l.s;
      rlLinea(ctx, A, s, xx, yy, { f: l.f, c: color, al: comp.al, esp: l.esp });
    }
    ctx.restore();
    y += l.alto;
  }
}
function rlgPrecio(ctx, A, it, l, x, y, tl, desde, alpha, blanco) {
  const p = it.p, T = A.T, P = A.P, tinta = blanco ? '#fff' : P.tinta, suave = blanco ? 'rgba(255,255,255,.62)' : P.suave;
  const modo = A.S.precio || 'normal';
  if (A.layout === 'precio' && l.conAnt) {
    // Price Drop: primero el precio anterior, luego se tacha, luego llega el nuevo y el porcentaje
    const antes = '$' + igNum(p.precioAnterior), fA = T.precio(Math.round(l.tam * .5)), tamA = Math.round(l.tam * .5);
    const yA = y - l.tam * .95, wA = rlAncho(ctx, antes, fA);
    const cx = l.al === 'center' ? x : x + wA / 2;
    rlLinea(ctx, A, antes, cx, yA, { f: fA, c: suave, al: 'center' });
    const tacha = rlSale((tl - (desde + .25) / A.vel) / (.35 / A.vel));
    ctx.fillStyle = A.P.acento === '#d8b27a' ? '#e0573f' : A.P.acento; ctx.fillRect(cx - wA / 2 - 6, yA - tamA * .32, (wA + 12) * tacha, Math.max(3, tamA * .08));
    const llega = rlSale((tl - (desde + .5) / A.vel) / (.4 / A.vel));
    ctx.save(); ctx.globalAlpha *= llega;
    const z = .8 + .2 * rlSale(llega);
    ctx.translate(cx, y); ctx.scale(z, z); ctx.translate(-cx, -y);
    const f = T.precio(l.tam), w = rlLinea(ctx, A, l.s, cx, y, { f, c: tinta, al: 'center' });
    ctx.restore();
    const pct = Math.round((1 - Number(p.precio_venta) / Number(p.precioAnterior)) * 100);
    if (pct >= 1) {
      const b = rlSale((tl - (desde + .8) / A.vel) / (.3 / A.vel)), fD = T.etiqueta(30), txt = `-${pct}%`, wD = rlAncho(ctx, txt, fD, 1) + 36, h = 56;
      ctx.save(); ctx.globalAlpha *= b; const bx = cx + w / 2 + 18, by = y - l.tam * .62;
      ctx.translate(bx + wD / 2, by + h / 2); ctx.scale(.7 + .3 * b, .7 + .3 * b); ctx.translate(-(bx + wD / 2), -(by + h / 2));
      ctx.fillStyle = A.P.pastilla; rlRedondo(ctx, bx, by, wD, h, h / 2); ctx.fill();
      rlLinea(ctx, A, txt, bx + wD / 2, by + h / 2 + 11, { f: fD, c: A.P.pastillaTxt, al: 'center', esp: 1 });
      ctx.restore();
    }
    return;
  }
  if (modo === 'pop') { const a = rlSale((tl - desde / A.vel) / (.35 / A.vel)), z = 1 + .12 * (1 - a); ctx.translate(x, y); ctx.scale(z, z); ctx.translate(-x, -y); }
  // Mismo acomodo que la v59: precio, anterior tachado y % en una línea
  const pr = { ...P, tinta, suave };
  const tamA = Math.round(l.tam * .44);
  const precio = l.s, ant = l.conAnt ? Number(p.precioAnterior) : 0, antes = ant ? '$' + igNum(ant) : '';
  const pct = ant ? Math.round((1 - Number(p.precio_venta) / ant) * 100) : 0;
  const fP = T.precio(l.tam), fA = T.texto(tamA), fD = T.etiqueta(Math.round(l.tam * .34));
  const wP = rlAncho(ctx, precio, fP), wA = antes ? rlAncho(ctx, antes, fA) : 0, wD = pct >= 5 ? rlAncho(ctx, `-${pct}%`, fD, 1) + 32 : 0;
  const total = wP + (wA ? 24 + wA : 0) + (wD ? 20 + wD : 0);
  let cx = l.al === 'center' ? x - total / 2 : x;
  rlLinea(ctx, A, precio, cx, y, { f: fP, c: pr.tinta }); cx += wP;
  if (wA) {
    cx += 24; rlLinea(ctx, A, antes, cx, y - 6, { f: fA, c: pr.suave });
    const t = rlSale((tl - (desde + .2) / A.vel) / (.3 / A.vel));
    ctx.fillStyle = pr.suave; ctx.fillRect(cx - 2, y - 6 - Math.round(l.tam * .15), (wA + 4) * t, 3); cx += wA;
  }
  if (wD) {
    cx += 20; const h = Math.round(l.tam * .56), top = y - Math.round(l.tam * .5);
    ctx.fillStyle = P.pastilla; rlRedondo(ctx, cx, top, wD, h, h / 2); ctx.fill();
    rlLinea(ctx, A, `-${pct}%`, cx + wD / 2, top + h / 2 + Math.round(l.tam * .12), { f: fD, c: P.pastillaTxt, al: 'center', esp: 1 });
  }
}

// ── Inicio y cierre (motor general) ──────────────────────────
function rlgIntro(ctx, A, seg, t, fA, cA, desliz) {
  const P = A.P, T = A.T, Z = RL.ZONA, n = A.items.length, W = RL.W;
  if (fA > 0) { ctx.globalAlpha = fA; rlgFondo(ctx, A, A.items[0], (t / seg.dur) * 30); }
  cA *= rlSal(A, { salida: A.salidaIntro }, t, seg.dur);
  if (cA <= .002) return;
  const dx = desliz * 150, cx = W / 2 + dx, sube = d => (1 - d) * 30, ancho = Z.der - Z.izq - 40;
  let y = Z.arriba + 40;
  const logo = A.logo?.[P.logo];
  let a = rlEnt(A, t, 0);
  if (logo) { const w = Math.min(320, ancho * .45), h = w * logo.height / logo.width; ctx.globalAlpha = cA * a; ctx.drawImage(logo, cx - w / 2, y + (1 - a) * 12, w, h); y += h + 70; }
  const tit = rlAjustar(ctx, T.mayus ? A.textos.introTitulo.toUpperCase() : A.textos.introTitulo, ancho, T.titulo, { max: Math.round(112 * T.escala), min: Math.round(84 * T.escala), max2: Math.round(90 * T.escala), min2: Math.round(70 * T.escala) });
  const altoT = Math.round(tit.tam * (T.mayus ? .95 : 1.06));
  a = rlEnt(A, t, .12); ctx.globalAlpha = cA * a;
  tit.lineas.forEach((l, k) => rlLinea(ctx, A, l, cx, y + tit.tam * .8 + k * altoT + sube(a), { f: T.titulo(tit.tam), c: P.tinta, al: 'center' }));
  y += tit.lineas.length * altoT + 30;
  a = rlEnt(A, t, .32); ctx.globalAlpha = cA; ctx.fillStyle = P.acento; ctx.fillRect(cx - 60 * a, y, 120 * a, 3); y += 60;
  if (A.textos.introSub) { a = rlEnt(A, t, .42); ctx.globalAlpha = cA * a; rlLinea(ctx, A, rlRecortar(ctx, A.textos.introSub, ancho, T.texto(36)), cx, y + sube(a), { f: T.texto(36), c: P.suave, al: 'center' }); y += 56; }
  const desde = Math.min(...A.items.map(x => Number(x.p.precio_venta) || 0).filter(Boolean));
  const cuenta = A.contador ? `${rlDos(n)} ${n === 1 ? 'PIEZA' : 'PIEZAS'}  ·  UNA DE CADA UNA` : `${n} ${n === 1 ? 'PIEZA' : 'PIEZAS'}${isFinite(desde) && desde > 0 ? `  ·  DESDE $${igNum(desde)}` : ''}`;
  a = rlEnt(A, t, .5); ctx.globalAlpha = cA * a;
  rlLinea(ctx, A, rlRecortar(ctx, cuenta, ancho, T.etiqueta(25), 4), cx, y + sube(a), { f: T.etiqueta(25), c: P.acento, al: 'center', esp: 4 });
  y += 50;
  // Tira con las primeras prendas, del alto que quede en la zona
  const muestras = A.items.filter(x => x.fotos[0]).slice(0, 3), gap = 22;
  const disp = Z.abajo - y - 10, derL = Z.abajo > Z.rielDesde ? Z.derRiel : Z.der, anchoT = Math.min(derL - Z.izq, 2 * (derL - W / 2));
  if (muestras.length && disp > 150) {
    let th = Math.min(disp, 300), tw = th * .8;
    const total = muestras.length * tw + (muestras.length - 1) * gap;
    if (total > anchoT) { tw = (anchoT - (muestras.length - 1) * gap) / muestras.length; th = tw / .8; }
    const x0 = cx - (muestras.length * tw + (muestras.length - 1) * gap) / 2, y0 = y + (disp - th) / 2;
    muestras.forEach((it, k) => {
      const b = rlEnt(A, t, .58 + k * .1); ctx.globalAlpha = cA * b;
      const r = { x: x0 + k * (tw + gap), y: y0 + (1 - b) * 40, w: tw, h: th };
      rlgMarco(ctx, A, r, A.layout === 'impacto' ? 'recto' : A.layout === 'editorial' ? 'impreso' : 'tarjeta', () => rlgFoto(ctx, it.fotos[0], it.analisis[0], r, 'cubrir', { z: 1.02, x: 0, y: 0 }, it.ajuste(0)));
      if (A.fotosMed) A.fotosMed.push({ ...r, principal: false });
    });
  }
  ctx.globalAlpha = 1;
}
function rlgCierre(ctx, A, seg, t, fA, cA, desliz) {
  const P = A.P, T = A.T, Z = RL.ZONA, W = RL.W, last = A.items[A.items.length - 1];
  if (fA > 0) { ctx.globalAlpha = fA; rlgFondo(ctx, A, last, -(t / seg.dur) * 30); }
  cA *= 1 - rlLim((t - (seg.dur - .32)) / .32);
  if (cA <= .002) return;
  const dx = desliz * 150, cx = W / 2 + dx, sube = d => (1 - d) * 30;
  const derL = Z.abajo > Z.rielDesde ? Z.derRiel : Z.der, ancho = Math.min(Z.der - Z.izq, 2 * (derL - W / 2)) - 40;
  // Se mide todo primero para centrarlo en la zona
  const logo = A.logo?.[P.logo];
  const hLogo = logo ? Math.min(280, ancho * .4) * logo.height / logo.width : 0;
  const tit = rlAjustar(ctx, T.mayus ? A.textos.cierreTitulo.toUpperCase() : A.textos.cierreTitulo, ancho, T.titulo, { max: Math.round(84 * T.escala), min: Math.round(64 * T.escala), max2: Math.round(76 * T.escala), min2: Math.round(56 * T.escala) });
  const altoT = Math.round(tit.tam * 1.1), bh = 100;
  const pagos = A.pagos ? String(A.pagos).replace(/\s+/g, ' ').trim() : '';
  const alto = (hLogo ? hLogo + 60 : 0) + tit.lineas.length * altoT + 50 + bh + 80 + (pagos ? 110 : 0);
  let y = Z.arriba + Math.max(20, (Z.abajo - Z.arriba - alto) / 2);
  let a = rlEnt(A, t, .04);
  if (logo) { const w = Math.min(280, ancho * .4); ctx.globalAlpha = cA * a; ctx.drawImage(logo, cx - w / 2, y, w, hLogo); y += hLogo + 60; }
  a = rlEnt(A, t, .14); ctx.globalAlpha = cA * a;
  tit.lineas.forEach((l, k) => rlLinea(ctx, A, l, cx, y + tit.tam * .82 + k * altoT + sube(a), { f: T.titulo(tit.tam), c: P.tinta, al: 'center' }));
  y += tit.lineas.length * altoT + 50;
  a = rlEnt(A, t, .32); ctx.globalAlpha = cA * a;
  const cta = A.textos.cierreCta || A.sitio, fS = T.etiqueta(42), wS = Math.min(rlAncho(ctx, cta, fS, 1), ancho - 92), bw = wS + 92, by = y + sube(a);
  ctx.fillStyle = P.pastilla; rlRedondo(ctx, cx - bw / 2, by, bw, bh, bh / 2); ctx.fill();
  rlLinea(ctx, A, rlRecortar(ctx, cta, ancho - 92, fS, 1), cx, by + 64, { f: fS, c: P.pastillaTxt, al: 'center', esp: 1 });
  y += bh + 70;
  a = rlEnt(A, t, .46); ctx.globalAlpha = cA * a;
  rlLinea(ctx, A, rlRecortar(ctx, `Link en bio  ·  ${A.usuario}`, ancho, T.texto(32)), cx, y + sube(a), { f: T.texto(32), c: P.suave, al: 'center' });
  if (pagos) {
    y += 50; a = rlEnt(A, t, .56); ctx.globalAlpha = cA * a;
    ctx.fillStyle = P.acento; ctx.fillRect(cx - 30, y + sube(a), 60, 2);
    const fP = rlAncho(ctx, pagos, T.texto(28)) <= ancho ? T.texto(28) : T.texto(23);
    rlLinea(ctx, A, rlRecortar(ctx, pagos, ancho, fP), cx, y + 56 + sube(a), { f: fP, c: P.tinta, al: 'center' });
  }
  ctx.globalAlpha = 1;
}

// ── Transiciones con capas ───────────────────────────────────
function rlTransicionCapas(ctx, A, prev, cur, tl, tr) {
  const u = rlLim(tl / tr.dur), W = RL.W, H = RL.H, I = .55 + .45 * A.intens;
  const L1 = rlCapa(1), L2 = rlCapa(2);
  const pinta = (L, seg, t) => { const x = L.x; x.globalAlpha = 1; x.filter = 'none'; x.fillStyle = A.P.fondo; x.fillRect(0, 0, W, H); rlSeg(x, A, seg, t, 1, 1, 0); x.globalAlpha = 1; };
  const med = A.medidas; A.medidas = null; const fm = A.fotosMed; A.fotosMed = null;
  pinta(L1, prev, prev.dur + tl); pinta(L2, cur, tl);
  A.medidas = med; A.fotosMed = fm;
  ctx.save();
  switch (tr.tipo) {
    case 'corte': {
      if (u < .5) ctx.drawImage(L1.c, 0, 0);
      else { const z = 1 + .06 * I * (1 - rlSale((u - .5) / .5)); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); ctx.drawImage(L2.c, 0, 0); }
      break;
    }
    case 'desenfoque': {
      const a = rlSuave(u);
      rlConDesenfoque(ctx, L1.c, 26 * I * a);
      rlConDesenfoque(ctx, L2.c, 26 * I * (1 - a), a);
      break;
    }
    case 'flash': {
      ctx.drawImage(u < .5 ? L1.c : L2.c, 0, 0);
      const f = u < .5 ? rlSale(u / .5) : 1 - rlSale((u - .5) / .5);
      ctx.globalAlpha = Math.min(1, f * (.7 + .3 * I)); ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, W, H);
      break;
    }
    case 'pelicula': {
      const salto = Math.sin(u * Math.PI) * 10 * I * (Math.floor(u * 12) % 2 ? 1 : -1);
      ctx.drawImage(L1.c, 0, salto);
      ctx.globalAlpha = rlSuave(u); ctx.drawImage(L2.c, 0, -salto * .5);
      // Quemado de película: luz cálida que cruza
      ctx.globalAlpha = Math.sin(u * Math.PI) * .8 * I; ctx.globalCompositeOperation = 'screen';
      const gx = W * (-.2 + 1.4 * u), g = ctx.createRadialGradient(gx, H * .45, 0, gx, H * .45, H * .55);
      g.addColorStop(0, 'rgba(255,190,110,.95)'); g.addColorStop(.4, 'rgba(230,110,50,.55)'); g.addColorStop(1, 'rgba(120,30,10,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'barrido': {
      const e = rlSuave(u), off = W * e, vel = Math.sin(u * Math.PI);
      const copias = vel > .3 ? 4 : 1;
      for (let k = 0; k < copias; k++) {
        const d = (k - (copias - 1) / 2) * 26 * vel * I;
        ctx.globalAlpha = 1 / copias + (copias > 1 ? .08 : 0);
        ctx.drawImage(L1.c, -off + d, 0); ctx.drawImage(L2.c, W - off + d, 0);
      }
      break;
    }
    default: { ctx.drawImage(L1.c, 0, 0); ctx.globalAlpha = rlSuave(u); ctx.drawImage(L2.c, 0, 0); }
  }
  ctx.restore();
  // Para revisar zonas también cuenta lo que entra
  if (A.medidas || A.fotosMed) { const x = rlMedidor(); rlSeg(x, A, cur, tl, 1, 1, 0); }
}

// ── Efectos de película (fuera de las fotos de las prendas) ──
function rlEfectos(ctx, A, t, fotos) {
  const ef = A.efectos, I = A.intens;
  if (!ef || !(ef.grano || ef.vineta || ef.luz || ef.polvo)) return;
  const W = RL.W, H = RL.H, cuadro = Math.round(t * 24);
  ctx.save();
  // La foto de la prenda queda fuera: así no se le cambia ni el color ni el detalle
  ctx.beginPath(); ctx.rect(0, 0, W, H);
  for (const r of fotos || []) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + r.h); ctx.lineTo(r.x + r.w, r.y + r.h); ctx.lineTo(r.x + r.w, r.y); ctx.closePath(); }
  ctx.clip('evenodd');
  if (ef.vineta) { ctx.globalAlpha = .55 * ef.vineta * (.5 + .5 * I); ctx.drawImage(rlVineta(), 0, 0, W, H); }
  if (ef.luz) {
    const fase = t * .35, x = W * (.5 + .45 * Math.sin(fase)), y = H * (.25 + .2 * Math.cos(fase * .7));
    const g = ctx.createRadialGradient(x, y, 0, x, y, H * .5);
    g.addColorStop(0, 'rgba(255,180,100,.55)'); g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .28 * ef.luz * (.5 + .5 * I);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }
  if (ef.grano) {
    const r = rlAzar(cuadro * 31 + 7), pat = ctx.createPattern(rlRuido(cuadro), 'repeat');
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .16 * ef.grano * (.5 + .5 * I);
    ctx.save(); ctx.translate(-r() * 256, -r() * 256); ctx.fillStyle = pat; ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }
  if (ef.polvo) {
    const r = rlAzar(Math.floor(cuadro / 2) * 131 + 1);
    ctx.globalAlpha = .5 * ef.polvo * (.5 + .5 * I); ctx.fillStyle = A.P.oscuro ? 'rgba(255,248,235,.8)' : 'rgba(40,28,18,.7)';
    for (let k = 0; k < 7; k++) { const s = 1 + r() * 3; ctx.fillRect(r() * W, r() * H, s, s * (r() > .8 ? 6 : 1)); }
    if (r() > .7) { ctx.globalAlpha *= .5; ctx.fillRect(r() * W, 0, 1.5, H); }
  }
  ctx.restore();
}

// ── Dibujar un segmento (inicio, prenda o cierre) ────────────
function rlSeg(ctx, A, seg, t, fA, cA, desliz) {
  if (A.v59) {
    const P = RL_PLANTILLAS[A.plantilla] || RL_PLANTILLAS.galeria;
    if (seg.tipo === 'intro') return rlIntro(ctx, A, P, t, fA, cA, desliz, seg);
    if (seg.tipo === 'cierre') return rlOutro(ctx, A, P, t, fA, cA, desliz, seg);
    return rlItem(ctx, A, P, seg.i, t, fA, cA, desliz, seg);
  }
  if (seg.tipo === 'intro') return rlgIntro(ctx, A, seg, t, fA, cA, desliz);
  if (seg.tipo === 'cierre') return rlgCierre(ctx, A, seg, t, fA, cA, desliz);
  const it = A.items[seg.i];
  if (!it.fotos.length) return rlgEscena(ctx, A, seg, t, fA, cA, desliz);   // sin foto: solo texto
  return rlgEscena(ctx, A, seg, t, fA, cA, desliz);
}
