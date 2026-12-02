// ─────────────────────────────────────────────────────────────
//  js/estudio/disenomotor.js — v62: Modo Diseño · motor de dibujo
//
//  Dibuja un lienzo del diseño en un <canvas>: el mismo código pinta la
//  mesa de trabajo y el archivo exportado, así lo que ves es lo que sale.
//
//  · Fotos: se dibujan tal cual (llenar o completa, con punto de enfoque);
//    nunca se cambian colores, logos ni estampados de la prenda.
//  · Textos: estilos del kit; si no caben en su caja se achican solos.
//  · Sellos, etiquetas, QR (js/vendor/qrcode.js, ya incluido en el panel),
//    logos y formas.
//  · Exportar: PNG o JPG a 1× o 2×, y ZIP de varios formatos (escrito
//    aquí mismo, sin dependencias: los PNG/JPG ya van comprimidos).
//
//  Si una foto no carga, la exportación se detiene con el motivo: no se
//  entrega un archivo con huecos.
// ─────────────────────────────────────────────────────────────
const CsDisenoMotor = (() => {
  const D = CsDiseno, K = CsMarca;
  const MAX_AREA = 16e6;   // píxeles: lo que un iPhone deja dibujar en un canvas

  // ── Imágenes ──────────────────────────────────────────────
  const imgs = new Map();   // url → { img, w, h } | Promise
  const aviso = () => {};
  let alCargar = aviso;     // la interfaz se entera para volver a pintar
  const urlGrande = u => /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(u) && !/\/image\/upload\/c_/.test(u)
    ? u.replace('/image/upload/', '/image/upload/c_limit,w_2160,h_2160,q_auto:best,f_jpg/') : u;
  function cargar(url) {
    if (imgs.has(url)) return Promise.resolve(imgs.get(url));
    const p = new Promise((ok, mal) => {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
      const t = setTimeout(() => mal(new Error('La foto tardó demasiado en cargar.')), 30000);
      img.onload = () => { clearTimeout(t); const r = { img, w: img.naturalWidth, h: img.naturalHeight }; imgs.set(url, r); ok(r); alCargar(url); };
      img.onerror = () => { clearTimeout(t); imgs.delete(url); mal(new Error('Una foto no se pudo cargar.')); };
      img.src = url;
    });
    imgs.set(url, p); p.catch(() => imgs.delete(url));
    return p;
  }
  function lista(url) {
    if (!url) return null;
    const x = imgs.get(url);
    if (x && !(x instanceof Promise)) return x;
    if (!x) cargar(url).catch(() => {});
    return null;
  }
  // De dónde sale la foto de una capa
  function urlDeFoto(c, ctx) {
    if (c.url) return urlGrande(c.url);
    const p = (ctx.prendas || [])[c.prenda ?? 0];
    const fotos = (p?.imagenes || []).filter(Boolean);
    const u = fotos[c.i] || fotos[0] || '';
    return u ? urlGrande(u) : '';
  }
  const urlLogo = c => K.LOGOS[c.variante] || K.LOGOS.blanco;
  // Todo lo que hace falta para dibujar un lienzo; devuelve lo que falló
  async function preparar(L, ctx) {
    const urls = new Set();
    for (const c of L.capas) {
      if (c.oculta) continue;
      if (c.tipo === 'foto') { const u = urlDeFoto(c, ctx); if (u) urls.add(u); }
      if (c.tipo === 'logo') urls.add(urlLogo(c));
    }
    const fallas = [];
    await Promise.all([...urls].map(u => cargar(u).catch(e => fallas.push({ url: u, error: e.message }))));
    return fallas;
  }

  // ── Texto ─────────────────────────────────────────────────
  function anchoEsp(g, s, esp) { return g.measureText(s).width + Math.max(0, [...s].length - 1) * esp; }
  function textoEsp(g, s, x, y, esp, alin) {
    if (!esp) { g.textAlign = alin === 'centro' ? 'center' : alin === 'der' ? 'right' : 'left'; g.fillText(s, x, y); return; }
    const w = anchoEsp(g, s, esp);
    let px = alin === 'centro' ? x - w / 2 : alin === 'der' ? x - w : x;
    g.textAlign = 'left';
    for (const ch of s) { g.fillText(ch, px, y); px += g.measureText(ch).width + esp; }
  }
  function partir(g, texto, ancho, esp) {
    const out = [];
    for (const parrafo of texto.split('\n')) {
      const palabras = parrafo.split(/ +/);
      let linea = '';
      for (const pal of palabras) {
        const prueba = linea ? linea + ' ' + pal : pal;
        if (anchoEsp(g, prueba, esp) <= ancho || !linea) linea = prueba;
        else { out.push(linea); linea = pal; }
      }
      out.push(linea);
    }
    return out;
  }
  // Acomoda el texto en su caja: lo achica (hasta 40 %) si no cabe
  function medirTexto(g, c, texto, escalaLienzo) {
    const e = K.ESTILOS[c.estilo] || K.ESTILOS.dato;
    const base = e.tam * (K.TAMANOS[c.tam] || 1) * escalaLienzo;
    const s = (c.mayus || e.mayus) ? texto.toLocaleUpperCase('es-MX') : texto;
    let px = base, lineas = [], esp = 0;
    for (let k = 0; k < 30; k++) {
      g.font = K.fuente(c.estilo, px, { italica: c.italica });
      esp = (e.espaciado || 0) * px;
      lineas = partir(g, s, c.w, esp);
      const alto = lineas.length * px * e.alto;
      const ancho = Math.max(0, ...lineas.map(l => anchoEsp(g, l, esp)));
      if ((alto <= c.h + 0.5 && ancho <= c.w + 0.5) || px <= base * 0.4) break;
      px *= 0.94;
    }
    return { px, lineas, esp, alto: e.alto, ajustado: px < base - 0.01 };
  }
  function dibujarTexto(g, c, ctx, L) {
    const texto = D.resolver(c.texto, c.prenda, ctx);
    if (!texto) return;
    const m = medirTexto(g, c, texto, Math.min(L.w, L.h) / 1080);
    g.fillStyle = K.color(c.color, ctx.acento);
    g.textBaseline = 'alphabetic';
    const lh = m.px * m.alto, total = m.lineas.length * lh;
    let y = c.valin === 'centro' ? (c.h - total) / 2 : c.valin === 'abajo' ? c.h - total : 0;
    const x = c.alin === 'centro' ? c.w / 2 : c.alin === 'der' ? c.w : 0;
    for (const l of m.lineas) {
      const base = y + lh * 0.5 + m.px * 0.36;
      textoEsp(g, l, x, base, m.esp, c.alin);
      if (c.tachado) {
        const w = anchoEsp(g, l, m.esp), x0 = c.alin === 'centro' ? x - w / 2 : c.alin === 'der' ? x - w : x;
        g.fillRect(x0 - m.px * 0.04, base - m.px * 0.3, w + m.px * 0.08, Math.max(2, m.px * 0.06));
      }
      y += lh;
    }
  }

  // ── Formas ────────────────────────────────────────────────
  function rectRedondo(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  }
  function dibujarForma(g, c, ctx) {
    const rel = c.relleno ? K.color(c.relleno, ctx.acento) : '', bor = c.borde ? K.color(c.borde, ctx.acento) : '';
    if (c.figura === 'linea') { g.fillStyle = rel || bor || K.COLORES.arena; const t = Math.max(1, c.grosor || c.h); g.fillRect(0, (c.h - t) / 2, c.w, t); return; }
    if (c.figura === 'circulo') { g.beginPath(); g.ellipse(c.w / 2, c.h / 2, c.w / 2, c.h / 2, 0, 0, Math.PI * 2); }
    else rectRedondo(g, 0, 0, c.w, c.h, c.radio);
    if (rel && c.figura !== 'marco') { g.fillStyle = rel; g.fill(); }
    const gro = c.figura === 'marco' ? Math.max(1, c.grosor || 3) : c.grosor;
    if ((bor || c.figura === 'marco') && gro > 0) {
      g.strokeStyle = bor || rel || K.COLORES.arena; g.lineWidth = gro;
      if (c.figura === 'circulo') { g.beginPath(); g.ellipse(c.w / 2, c.h / 2, Math.max(0, c.w / 2 - gro / 2), Math.max(0, c.h / 2 - gro / 2), 0, 0, Math.PI * 2); }
      else rectRedondo(g, gro / 2, gro / 2, c.w - gro, c.h - gro, Math.max(0, c.radio - gro / 2));
      g.stroke();
    }
  }

  // ── Fotos ─────────────────────────────────────────────────
  function dibujarFoto(g, c, ctx, editor) {
    const u = urlDeFoto(c, ctx), r = lista(u);
    g.save();
    rectRedondo(g, 0, 0, c.w, c.h, c.radio); g.clip();
    if (!r) {
      if (editor) {
        g.fillStyle = '#26241f'; g.fillRect(0, 0, c.w, c.h);
        g.fillStyle = '#8f8a80'; g.font = K.fuente('dato', Math.max(14, Math.min(c.w, c.h) / 12)); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(u ? 'Cargando foto…' : 'Sin foto', c.w / 2, c.h / 2);
      }
      g.restore(); return !u ? 'sin' : 'cargando';
    }
    if (c.fondo) { g.fillStyle = K.color(c.fondo, ctx.acento); g.fillRect(0, 0, c.w, c.h); }
    const esc = (c.ajuste === 'completa' ? Math.min(c.w / r.w, c.h / r.h) : Math.max(c.w / r.w, c.h / r.h)) * (c.zoom || 1);
    const dw = r.w * esc, dh = r.h * esc;
    const dx = (c.w - dw) * (dw > c.w ? c.fx : 0.5), dy = (c.h - dh) * (dh > c.h ? c.fy : 0.5);
    g.drawImage(r.img, dx, dy, dw, dh);
    g.restore();
    return 'ok';
  }

  // ── Sellos y etiquetas ────────────────────────────────────
  function ajustarFuente(g, estilo, texto, maxW, maxPx, peso, esp = 0) {
    let px = maxPx;
    for (let k = 0; k < 40; k++) { g.font = K.fuente(estilo, px, { peso }); if (anchoEsp(g, texto, esp * px) <= maxW || px < 6) break; px *= 0.93; }
    return px;
  }
  function dibujarSello(g, c, ctx) {
    const texto = D.resolver(c.texto, c.prenda, ctx).toLocaleUpperCase('es-MX');
    if (!texto) return;
    const tinta = K.color(c.color, ctx.acento);
    g.fillStyle = tinta; g.strokeStyle = tinta; g.textBaseline = 'middle';
    if (c.estilo === 'recta') {
      if (c.fondo) { g.fillStyle = K.color(c.fondo, ctx.acento); g.fillRect(0, 0, c.w, c.h); g.fillStyle = tinta; }
      const t = Math.max(2, c.h * 0.045);
      g.lineWidth = t; g.strokeRect(t / 2, t / 2, c.w - t, c.h - t);
      g.lineWidth = Math.max(1, t / 2.5); g.strokeRect(t * 2.6, t * 2.6, c.w - t * 5.2, c.h - t * 5.2);
      const px = ajustarFuente(g, 'etiqueta', texto, c.w * 0.8, c.h * 0.36, 700, 0.16);
      textoEsp(g, texto, c.w / 2, c.h / 2 + px * 0.04, px * 0.16, 'centro');
      return;
    }
    // Circular tipo tinta: anillo doble, la marca en el arco y el estado al centro
    const d = Math.min(c.w, c.h), R = d / 2, cx = c.w / 2, cy = c.h / 2;
    if (c.fondo) { g.fillStyle = K.color(c.fondo, ctx.acento); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill(); g.fillStyle = tinta; }
    g.lineWidth = Math.max(2, d * 0.022); g.beginPath(); g.arc(cx, cy, R - g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
    g.lineWidth = Math.max(1, d * 0.008); g.beginPath(); g.arc(cx, cy, R * 0.72, 0, Math.PI * 2); g.stroke();
    const marca = 'STIIMPYS · STIIMPYS · STIIMPYS ·';
    const pxA = d * 0.075; g.font = K.fuente('etiqueta', pxA, { peso: 700 }); g.textAlign = 'center';
    const rA = R * 0.86, paso = (Math.PI * 2) / [...marca].length;
    [...marca].forEach((ch, i) => { const a = -Math.PI / 2 + i * paso; g.save(); g.translate(cx + Math.cos(a) * rA, cy + Math.sin(a) * rA); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
    const palabras = texto.split(' '), lineas = [];
    if (palabras.length > 1 && texto.length > 9) { const mitad = Math.ceil(palabras.length / 2); lineas.push(palabras.slice(0, mitad).join(' '), palabras.slice(mitad).join(' ')); }
    else lineas.push(texto);
    const px = Math.min(...lineas.map(l => ajustarFuente(g, 'etiqueta', l, R * 1.18, d * 0.15, 700, 0.06)));
    g.font = K.fuente('etiqueta', px, { peso: 700 });
    lineas.forEach((l, i) => textoEsp(g, l, cx, cy + (i - (lineas.length - 1) / 2) * px * 1.15, px * 0.06, 'centro'));
  }
  function dibujarBadge(g, c, ctx) {
    const texto = D.resolver(c.texto, c.prenda, ctx);
    if (!texto) return;
    const fondo = c.fondo ? K.color(c.fondo, ctx.acento) : '';
    if (fondo) { g.fillStyle = fondo; rectRedondo(g, 0, 0, c.w, c.h, c.radio); g.fill(); }
    const estilo = c.letra === 'precio' ? 'precio' : c.letra === 'etiqueta' ? 'etiqueta' : 'dato';
    const esp = estilo === 'etiqueta' ? 0.14 : 0;
    const s = estilo === 'etiqueta' ? texto.toLocaleUpperCase('es-MX') : texto;
    const px = ajustarFuente(g, estilo, s, c.w - c.h * 0.6, c.h * (estilo === 'precio' ? 0.56 : 0.4), null, esp);
    g.fillStyle = K.color(c.color, ctx.acento); g.textBaseline = 'middle';
    textoEsp(g, s, c.w / 2, c.h / 2 + px * 0.05, px * esp, 'centro');
    if (c.tachado) { const w = anchoEsp(g, s, px * esp); g.fillRect((c.w - w) / 2 - 2, c.h / 2 - px * 0.04, w + 4, Math.max(2, px * 0.07)); }
  }

  // ── QR ────────────────────────────────────────────────────
  function urlQR(c, ctx) {
    if (c.destino === 'url' && c.url) return c.url;
    const p = (ctx.prendas || [])[c.prenda ?? 0];
    if (c.destino === 'prenda' && p?.id != null) return K.urlPrenda(p.id, ctx.medio || 'diseno', ctx.kit);
    return K.urlTienda(ctx.medio || 'diseno', ctx.kit);
  }
  const qrCache = new Map();
  function modulos(texto) {
    if (qrCache.has(texto)) return qrCache.get(texto);
    if (typeof qrcode !== 'function') return null;
    const q = qrcode(0, 'M'); q.addData(texto); q.make();
    const n = q.getModuleCount(), m = [];
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) m.push(r * n + k);
    const out = { n, m }; qrCache.set(texto, out); return out;
  }
  function dibujarQR(g, c, ctx) {
    let tinta = K.color(c.color, ctx.acento), papel = K.color(c.fondo, ctx.acento);
    if (K.contraste(tinta, papel) < 4.5 || K.luminancia(tinta) > K.luminancia(papel)) { tinta = K.COLORES.negro; papel = K.COLORES.blancoRoto; }   // un QR claro sobre oscuro muchas cámaras no lo leen
    const lado = Math.min(c.w, c.h - (c.leyenda ? c.w * 0.16 : 0));
    const q = modulos(urlQR(c, ctx));
    const x0 = (c.w - lado) / 2;
    g.fillStyle = papel; rectRedondo(g, x0, 0, lado, c.leyenda ? c.h : lado, lado * 0.04); g.fill();
    if (!q) { g.fillStyle = tinta; g.font = K.fuente('dato', lado / 10); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('QR no disponible', c.w / 2, lado / 2); return 'sinqr'; }
    const borde = 4, cel = lado / (q.n + borde * 2);
    g.fillStyle = tinta;
    for (const i of q.m) { const r = Math.floor(i / q.n), k = i % q.n; g.fillRect(x0 + (k + borde) * cel, (r + borde) * cel, Math.ceil(cel), Math.ceil(cel)); }
    if (c.leyenda) {
      const px = ajustarFuente(g, 'etiqueta', c.leyenda.toLocaleUpperCase('es-MX'), lado * 0.86, Math.min(lado * 0.075, (c.h - lado) * 0.55), 700, 0.16);
      g.textBaseline = 'middle';
      textoEsp(g, c.leyenda.toLocaleUpperCase('es-MX'), c.w / 2, lado + (c.h - lado) / 2 - px * 0.15, px * 0.16, 'centro');
    }
    return 'ok';
  }
  function dibujarLogo(g, c, editor) {
    const r = lista(urlLogo(c));
    if (!r) return 'cargando';
    const e = Math.min(c.w / r.w, c.h / r.h), w = r.w * e, h = r.h * e;   // nunca se deforma
    g.drawImage(r.img, (c.w - w) / 2, (c.h - h) / 2, w, h);
    return 'ok';
  }

  // ── Lienzo completo ───────────────────────────────────────
  // Devuelve el estado de cada capa ('ok' | 'cargando' | 'sin' | 'sinqr')
  function dibujar(g, L, ctx, { escala = 1, editor = false } = {}) {
    const estados = {};
    g.save();
    g.setTransform(escala, 0, 0, escala, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = K.color(L.fondo, ctx.acento); g.fillRect(0, 0, L.w, L.h);
    for (const c of L.capas) {
      if (c.oculta || c.opac <= 0) continue;
      g.save();
      g.globalAlpha = c.opac;
      g.translate(c.x + c.w / 2, c.y + c.h / 2);
      if (c.rot) g.rotate(c.rot * Math.PI / 180);
      g.translate(-c.w / 2, -c.h / 2);
      let e = 'ok';
      try {
        if (c.tipo === 'foto') e = dibujarFoto(g, c, ctx, editor);
        else if (c.tipo === 'texto') dibujarTexto(g, c, ctx, L);
        else if (c.tipo === 'forma') dibujarForma(g, c, ctx);
        else if (c.tipo === 'sello') dibujarSello(g, c, ctx);
        else if (c.tipo === 'badge') dibujarBadge(g, c, ctx);
        else if (c.tipo === 'qr') e = dibujarQR(g, c, ctx);
        else if (c.tipo === 'logo') e = dibujarLogo(g, c, editor);
      } catch (err) { e = 'error'; console.warn('[diseño]', c.tipo, err); }
      estados[c.id] = e;
      g.restore();
    }
    g.restore();
    return estados;
  }

  // ── Exportar ──────────────────────────────────────────────
  const errorUsuario = m => Object.assign(new Error(m), { usuario: true });
  async function lienzoListo(L, ctx, escala = 1) {
    await K.fuentesListas();
    const fallas = await preparar(L, ctx);
    if (fallas.length) throw errorUsuario(`No se pudo cargar ${fallas.length === 1 ? 'una foto' : fallas.length + ' fotos'}. Revisa tu conexión e intenta de nuevo; no se exportó nada.`);
    const esc = Math.max(0.1, Math.min(escala, Math.sqrt(MAX_AREA / (L.w * L.h))));
    const cv = document.createElement('canvas');
    cv.width = Math.round(L.w * esc); cv.height = Math.round(L.h * esc);
    const estados = dibujar(cv.getContext('2d'), L, ctx, { escala: esc });
    const malas = L.capas.filter(c => !c.oculta && estados[c.id] && estados[c.id] !== 'ok');
    const sinFoto = malas.filter(c => estados[c.id] === 'sin');
    if (sinFoto.length) throw errorUsuario('Hay una foto vacía (la prenda no tiene esa foto). Cámbiala o borra esa capa antes de exportar.');
    if (malas.some(c => estados[c.id] === 'sinqr')) throw errorUsuario('El generador de QR no está cargado; recarga el panel.');
    if (malas.length) throw errorUsuario('Una capa no se pudo dibujar; no se exportó nada.');
    return { cv, escala: esc };
  }
  function aBlob(cv, tipo, calidad) {
    return new Promise((ok, mal) => {
      try {
        cv.toBlob(b => b && b.size > 0 ? ok(b) : mal(errorUsuario('El navegador no pudo crear la imagen (¿falta memoria?).')), tipo === 'jpg' ? 'image/jpeg' : 'image/png', calidad);
      } catch (e) { mal(errorUsuario('Una foto no permite exportar desde este navegador (permiso de la imagen). Usa fotos del inventario o súbela de nuevo.')); }
    });
  }
  async function exportar(L, ctx, { tipo = 'png', escala = 1, calidad = 0.92 } = {}) {
    const { cv, escala: esc } = await lienzoListo(L, ctx, escala);
    const blob = await aBlob(cv, tipo, calidad);
    return { blob, w: cv.width, h: cv.height, escala: esc };
  }
  async function miniatura(L, ctx, ancho = 240) {
    await preparar(L, ctx).catch(() => {});
    const cv = document.createElement('canvas'), e = ancho / L.w;
    cv.width = ancho; cv.height = Math.round(L.h * e);
    dibujar(cv.getContext('2d'), L, ctx, { escala: e, editor: true });
    try { return cv.toDataURL('image/jpeg', 0.8); } catch { return ''; }
  }

  // ── ZIP (sin compresión: PNG y JPG ya vienen comprimidos) ─
  const TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function zip(archivos) {
    const enc = new TextEncoder(), partes = [], central = [];
    let off = 0;
    const d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const a of archivos) {
      const datos = new Uint8Array(await a.blob.arrayBuffer()), nombre = enc.encode(a.nombre), crc = crc32(datos);
      const loc = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, hora, 2], [12, dia, 2], [14, crc, 4], [18, datos.length, 4], [22, datos.length, 4], [26, nombre.length, 2], [28, 0, 2]]
        .forEach(([o, v, n]) => n === 4 ? loc.setUint32(o, v, true) : loc.setUint16(o, v, true));
      partes.push(loc.buffer, nombre, datos);
      const cen = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, hora, 2], [14, dia, 2], [16, crc, 4], [20, datos.length, 4], [24, datos.length, 4], [28, nombre.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]]
        .forEach(([o, v, n]) => n === 4 ? cen.setUint32(o, v, true) : cen.setUint16(o, v, true));
      central.push(cen.buffer, nombre);
      off += 30 + nombre.length + datos.length;
    }
    const tamCentral = central.reduce((s, x) => s + (x.byteLength ?? x.length), 0);
    const fin = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, archivos.length, 2], [10, archivos.length, 2], [12, tamCentral, 4], [16, off, 4], [20, 0, 2]]
      .forEach(([o, v, n]) => n === 4 ? fin.setUint32(o, v, true) : fin.setUint16(o, v, true));
    return new Blob([...partes, ...central, fin.buffer], { type: 'application/zip' });
  }

  return {
    cargar, lista, preparar, urlDeFoto, urlQR, medirTexto, dibujar, exportar, lienzoListo, aBlob, miniatura, zip, crc32, rectRedondo,
    set alCargar(f) { alCargar = typeof f === 'function' ? f : aviso; },
  };
})();
