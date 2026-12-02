// ─────────────────────────────────────────────────────────────
//  js/estudio/estudiomotor.js — v61: Creative Studio · motor de composición
//
//  CsMotor.dibujar(ctx, P, t, R) pinta el cuadro del tiempo t: el fondo y, de
//  la pista de abajo a la de arriba, cada clip visible con su posición,
//  escala, rotación, opacidad y fundidos. Es la misma función para la vista
//  previa y para el video final (en el panel o en el worker), así lo que se ve
//  es lo que se exporta.
//
//  R es quien entrega las imágenes:  R.fuente(clip, t) → { img, w, h } | null
//  (una foto ya cargada, el cuadro de un video, etc.). El motor no carga nada.
// ─────────────────────────────────────────────────────────────
const CsMotor = (() => {
  const M = typeof CsModelo !== 'undefined' ? CsModelo : self.CsModelo;

  // v61 Fase 2: posición, escala, rotación y opacidad pueden venir de keyframes
  const tr = (c, t) => M.transformEn ? M.transformEn(c, t ?? c.inicio) : c.t;
  // Medidas de la imagen ya girada (videos de celular grabados en vertical traen rotación)
  const girada = f => (f.rot || 0) % 180 ? { w: f.h, h: f.w } : { w: f.w, h: f.h };
  function opacidadEn(c, t) {
    let a = tr(c, t).opacidad;
    const desde = t - c.inicio, hasta = c.inicio + c.dur - t;
    if (c.fundido.entrada > 0) a *= Math.min(1, Math.max(0, desde / c.fundido.entrada));
    if (c.fundido.salida > 0) a *= Math.min(1, Math.max(0, hasta / c.fundido.salida));
    return Math.max(0, Math.min(1, a));
  }
  // Tamaño en el lienzo de algo de fw × fh según su ajuste (sin contar la escala del clip)
  function caja(P, c, fw, fh) {
    if (!fw || !fh) return { w: 0, h: 0 };
    const s = c.t.ajuste === 'cubrir' ? Math.max(P.w / fw, P.h / fh) : c.t.ajuste === 'original' ? 1 : Math.min(P.w / fw, P.h / fh);
    return { w: fw * s, h: fh * s };
  }
  const fuenteCss = x => `${Math.round(x.peso)} ${x.tam}px "${x.fuente}", "DM Sans", sans-serif`;
  // Parte el texto en líneas que caben en el ancho (respeta los saltos de línea escritos)
  function lineasDe(ctx, x, anchoMax) {
    ctx.font = fuenteCss(x);
    const out = [];
    for (const parrafo of String(x.contenido || '').split('\n')) {
      const palabras = parrafo.split(/(\s+)/).filter(s => s.length);
      let linea = '';
      for (const p of palabras) {
        const prueba = linea + p;
        if (linea.trim() && ctx.measureText(prueba.trimEnd()).width > anchoMax) { out.push(linea.trimEnd()); linea = p.trimStart(); }
        else linea = prueba;
      }
      out.push(linea.trimEnd());
    }
    return out;
  }
  // Medidas del bloque de texto (sin escala ni rotación), centrado en 0,0
  function medirTexto(ctx, P, c) {
    const x = c.texto, anchoMax = x.ancho * P.w;
    const lineas = lineasDe(ctx, x, anchoMax);
    const alto = x.tam * x.interlineado;
    const anchos = lineas.map(l => ctx.measureText(l).width);
    const w = Math.max(1, ...anchos), h = Math.max(alto, lineas.length * alto);
    const pad = x.fondo ? x.tam * 0.32 : 0;
    return { lineas, anchos, w, h, alto, pad, cajaW: w + pad * 2, cajaH: h + pad * 2 };
  }
  function dibujarTexto(ctx, P, c) {
    const x = c.texto, m = medirTexto(ctx, P, c);
    if (x.fondo) {
      ctx.fillStyle = x.fondo;
      const r = Math.min(m.cajaH / 2, x.tam * 0.25), X = -m.cajaW / 2, Y = -m.cajaH / 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(X, Y, m.cajaW, m.cajaH, r); else ctx.rect(X, Y, m.cajaW, m.cajaH);
      ctx.fill();
    }
    ctx.font = fuenteCss(x);
    ctx.fillStyle = x.color; ctx.textBaseline = 'middle';
    ctx.textAlign = x.alinear;
    if (x.sombra && !x.fondo) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = x.tam * 0.12; ctx.shadowOffsetY = x.tam * 0.04; }
    const xi = x.alinear === 'left' ? -m.w / 2 : x.alinear === 'right' ? m.w / 2 : 0;
    m.lineas.forEach((l, i) => ctx.fillText(l, xi, -m.h / 2 + m.alto * (i + 0.5)));
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  }
  // Rectángulo que ocupa un clip (sin rotación), para seleccionar y mover en el monitor
  function limites(ctx, P, c, R, t) {
    let w = P.w, h = P.h;
    const T = tr(c, t);
    if (c.tipo === 'texto') { const m = medirTexto(ctx, P, c); w = m.cajaW || m.w; h = m.cajaH || m.h; }
    else if (c.tipo !== 'color') { const f = R?.fuente(c, t ?? c.inicio); if (f) { const g = girada(f); ({ w, h } = caja(P, c, g.w, g.h)); } }
    w *= T.escala; h *= T.escala;
    return { cx: P.w / 2 + T.x, cy: P.h / 2 + T.y, w, h, rot: T.rot };
  }
  function dibujarClip(ctx, P, c, t, R) {
    const a = opacidadEn(c, t); if (a <= 0.001) return;
    const T = tr(c, t);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(P.w / 2 + T.x, P.h / 2 + T.y);
    if (T.rot) ctx.rotate(T.rot * Math.PI / 180);
    if (T.escala !== 1) ctx.scale(T.escala, T.escala);
    if (c.tipo === 'color') { ctx.fillStyle = c.color; ctx.fillRect(-P.w / 2, -P.h / 2, P.w, P.h); }
    else if (c.tipo === 'texto') dibujarTexto(ctx, P, c);
    else {
      const f = R.fuente(c, t);
      if (f && f.img) {
        const g = girada(f), { w, h } = caja(P, c, g.w, g.h);
        if (f.rot) { ctx.rotate(f.rot * Math.PI / 180); if (f.rot % 180) ctx.drawImage(f.img, -h / 2, -w / 2, h, w); else ctx.drawImage(f.img, -w / 2, -h / 2, w, h); }
        else ctx.drawImage(f.img, -w / 2, -h / 2, w, h);
      }
    }
    ctx.restore();
  }
  // El cuadro completo. "escala" = tamaño del lienzo / tamaño del proyecto (vista previa chica)
  function dibujar(ctx, P, t, R, { escala = 1 } = {}) {
    ctx.save();
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = P.fondo; ctx.fillRect(0, 0, P.w, P.h);
    for (const c of M.visiblesEn(P, t)) dibujarClip(ctx, P, c, t, R);
    ctx.restore();
  }
  // Qué archivos hacen falta para dibujar el rango (para precargarlos)
  function mediosUsados(P, desde = 0, hasta = Infinity) {
    const ids = new Set();
    for (const c of P.clips) {
      const k = M.pista(P, c.pista);
      if (!c.medio || k?.oculta || k?.tipo !== 'visual') continue;
      if (c.inicio < hasta && c.inicio + c.dur > desde) ids.add(c.medio);
    }
    return [...ids];
  }
  return { dibujar, dibujarClip, opacidadEn, caja, medirTexto, limites, mediosUsados, fuenteCss };
})();
if (typeof self !== 'undefined') self.CsMotor = CsMotor;
