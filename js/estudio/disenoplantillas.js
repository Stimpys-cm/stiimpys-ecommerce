// ─────────────────────────────────────────────────────────────
//  js/estudio/disenoplantillas.js — v62: Modo Diseño · plantillas de venta
//
//  Ocho plantillas digitales, cada una con un objetivo de venta y un
//  orden de lectura fijo: prenda → dato que decide la compra → acción.
//  Cada una trae su acomodo para 4:5, 9:16 y 1:1 (y medidas libres):
//  no se estira, se vuelve a acomodar según la proporción.
//
//  En 9:16 lo importante queda fuera de las zonas que tapa Instagram
//  (arriba el perfil, abajo la barra de respuesta).
//
//  Las frases de urgencia solo se ofrecen si son verdad (CsMarca.frases):
//  "Precio especial" pide un precio anterior guardado, "Apartada" una
//  prenda apartada y "Drop" un drop programado con fecha.
// ─────────────────────────────────────────────────────────────
const CsPlantillas = (() => {
  const D = CsDiseno, K = CsMarca;

  const PALETAS = {
    oscura: { nombre: 'Oscura', fondo: 'negro', tinta: 'blancoRoto', suave: 'arena', acento: 'crema', boton: 'blancoRoto', botonTinta: 'negro', logo: 'blanco', sello: 'blancoRoto', selloFondo: 'negro', badge: 'negro', badgeTinta: 'blancoRoto' },
    crema:  { nombre: 'Crema',  fondo: 'blancoRoto', tinta: 'negro', suave: 'gris', acento: 'tierra', boton: 'negro', botonTinta: 'blancoRoto', logo: 'negro', sello: 'negro', selloFondo: 'blancoRoto', badge: 'blancoRoto', badgeTinta: 'negro' },
    acento: { nombre: 'Color de la prenda', fondo: 'carbon', tinta: 'blancoRoto', suave: 'arena', acento: 'blancoRoto', boton: 'prenda', botonTinta: null, logo: 'blanco', sello: 'blancoRoto', selloFondo: 'carbon', badge: 'carbon', badgeTinta: 'blancoRoto' },
  };
  function paleta(variante, acento) {
    const p = { ...(PALETAS[variante] || PALETAS.oscura) };
    if (variante === 'acento') p.botonTinta = K.textoSobre(K.color('prenda', acento));   // el texto del botón siempre se lee
    return p;
  }

  // ── Medidas por proporción ────────────────────────────────
  function geo(W, H) {
    const r = H / W, s = Math.min(W, H) / 1080, m = Math.round(70 * s);
    const tipo = r >= 1.6 ? 'alto' : r > 1.15 ? 'medio' : 'cuadro';
    return { W, H, s, m, tipo, top: tipo === 'alto' ? Math.round(H * 0.12) : m, bottom: tipo === 'alto' ? Math.round(H * 0.83) : H - m };
  }
  const R = Math.round;
  const T = (rol, x, y, w, h, texto, estilo, o = {}) => ({ tipo: 'texto', rol, nombre: o.nombre || rol, x: R(x), y: R(y), w: R(w), h: R(h), texto, estilo, ...o });
  const foto = (rol, x, y, w, h, prenda, i, o = {}) => ({ tipo: 'foto', rol, nombre: o.nombre || 'Foto', x: R(x), y: R(y), w: R(w), h: R(h), prenda, i, ajuste: 'llenar', fx: 0.5, fy: 0.42, ...o });
  const logo = (x, y, w, h, pal) => ({ tipo: 'logo', rol: 'logo', nombre: 'Logo', x: R(x), y: R(y), w: R(w), h: R(h), variante: pal.logo });
  function pie(g, pal, ctaTexto, ctaW) {
    const { W, m, s, bottom } = g, h = R(66 * s);
    const capas = [];
    if (ctaTexto) capas.push({ tipo: 'badge', rol: 'cta', nombre: 'Llamado a la acción', x: R(W - m - ctaW), y: bottom - h, w: R(ctaW), h, texto: ctaTexto, letra: 'etiqueta', fondo: pal.boton, color: pal.botonTinta, radio: R(h / 2) });
    capas.push(T('pie', m, bottom - R(40 * s), W - 2 * m - (ctaTexto ? ctaW + 24 * s : 0), 36 * s, '{contacto}', 'pie', { color: pal.suave, valin: 'abajo', nombre: 'Contacto' }));
    return capas;
  }

  // ── Acomodo de una pieza (1 prenda) ───────────────────────
  // op: { fotos:[i…], etiqueta, nombre, datos, datosEstilo, precio, antes, frase, cta, ctaAncho, sello:{texto,estilo}, selloEstado }
  function pieza(g, pal, op) {
    const { W, H, s, m, tipo, top, bottom } = g;
    const capas = [];
    const fotos = op.fotos || [0];
    const gap = R(16 * s);
    let area;
    if (tipo === 'cuadro') area = { x: m, y: m, w: R(W * 0.5), h: H - 2 * m };
    else area = { x: m, y: top, w: W - 2 * m, h: R(H * (tipo === 'alto' ? 0.5 : 0.6)) };
    if (fotos.length > 1) {
      if (tipo === 'cuadro') { const h1 = R((area.h - gap) * 0.62); capas.push(foto('foto', area.x, area.y, area.w, h1, 0, fotos[0]), foto('foto2', area.x, area.y + h1 + gap, area.w, area.h - h1 - gap, 0, fotos[1], { nombre: 'Foto de detalle' })); }
      else { const w1 = R((area.w - gap) * 0.62); capas.push(foto('foto', area.x, area.y, w1, area.h, 0, fotos[0]), foto('foto2', area.x + w1 + gap, area.y, area.w - w1 - gap, area.h, 0, fotos[1], { nombre: 'Foto de detalle' })); }
    } else if (op.sinFoto) capas.push({ tipo: 'forma', rol: 'panel', nombre: 'Panel', ...area, figura: 'rect', relleno: pal.fondo === 'negro' ? 'carbon' : 'crema' });
    else capas.push(foto('foto', area.x, area.y, area.w, area.h, 0, fotos[0]));
    if (op.sello) { const d = R(190 * s); capas.push({ tipo: 'sello', rol: 'sello', nombre: 'Sello', x: area.x + area.w - d - R(24 * s), y: area.y + R(24 * s), w: d, h: d, texto: op.sello.texto, estilo: op.sello.estilo || 'circular', color: pal.sello, fondo: pal.selloFondo, opac: 0.94 }); }
    if (op.selloEstado) { const d = R(170 * s); capas.push({ tipo: 'sello', rol: 'estado', nombre: 'Sello de estado', x: area.x + area.w - d - R(20 * s), y: area.y + area.h - d - R(20 * s), w: d, h: d, texto: '{sello}', estilo: 'circular', color: pal.sello, fondo: pal.selloFondo, opac: 0.94 }); }
    const ctaW = op.ctaAncho ? op.ctaAncho * s : 380 * s;
    if (tipo === 'cuadro') {
      const x = area.x + area.w + R(48 * s), cw = W - m - x;
      let y = m + R(6 * s);
      capas.push(logo(x, y, 140 * s, 50 * s, pal)); y += R(90 * s);
      if (op.etiqueta) { capas.push(T('etiqueta', x, y, cw, 30 * s, op.etiqueta, 'etiqueta', { color: pal.suave, nombre: 'Etiqueta' })); y += R(46 * s); }
      if (op.nombre) { capas.push(T('nombre', x, y, cw, 190 * s, op.nombre, 'nombre', { color: pal.tinta, nombre: 'Nombre' })); y += R(200 * s); }
      if (op.datos) { const h = op.datosEstilo === 'precio' ? 120 : 84; capas.push(T('datos', x, y, cw, h * s, op.datos, op.datosEstilo || 'dato', { color: op.datosEstilo === 'precio' ? pal.acento : pal.suave, tam: op.datosEstilo === 'precio' ? 'chico' : 'normal', nombre: 'Datos' })); y += R((h + 12) * s); }
      if (op.precio) { capas.push(T('precio', x, y, cw, 76 * s, op.precio, 'precio', { color: pal.acento, nombre: 'Precio' })); y += R(84 * s); }
      if (op.antes) { capas.push(T('antes', x, y, cw, 40 * s, op.antes, 'dato', { color: pal.suave, tachado: true, nombre: 'Precio antes' })); y += R(50 * s); }
      if (op.frase) capas.push(T('frase', x, y, cw, 84 * s, op.frase, 'frase', { color: pal.tinta, nombre: 'Frase' }));
      const h = R(66 * s);
      if (op.cta) capas.push({ tipo: 'badge', rol: 'cta', nombre: 'Llamado a la acción', x, y: g.bottom - h - R(50 * s), w: cw, h, texto: op.cta, letra: 'etiqueta', fondo: pal.boton, color: pal.botonTinta, radio: R(h / 2) });
      capas.push(T('pie', x, g.bottom - R(36 * s), cw, 36 * s, '{contacto}', 'pie', { color: pal.suave, valin: 'abajo', nombre: 'Contacto' }));
      return capas;
    }
    let y = area.y + area.h + R(40 * s);
    if (op.etiqueta) capas.push(T('etiqueta', m, y, W - 2 * m - 180 * s, 30 * s, op.etiqueta, 'etiqueta', { color: pal.suave, nombre: 'Etiqueta' }));
    capas.push(logo(W - m - 150 * s, y - 14 * s, 150 * s, 56 * s, pal));
    y += R(52 * s);
    const conPrecio = !!op.precio, colW = W - 2 * m - (conPrecio ? 330 * s : 0);
    if (op.nombre) capas.push(T('nombre', m, y, colW, 124 * s, op.nombre, 'nombre', { color: pal.tinta, nombre: 'Nombre' }));
    if (conPrecio) capas.push(T('precio', W - m - 310 * s, y, 310 * s, 76 * s, op.precio, 'precio', { alin: 'der', color: pal.acento, nombre: 'Precio' }));
    if (op.antes) capas.push(T('antes', W - m - 310 * s, y + 80 * s, 310 * s, 40 * s, op.antes, 'dato', { alin: 'der', tachado: true, color: pal.suave, nombre: 'Precio antes' }));
    y += R((op.nombre ? 132 : 0) * s);
    if (op.datos) { const h = op.datosEstilo === 'precio' ? 70 : op.datos.includes('\n') ? 84 : 44; capas.push(T('datos', m, y, op.antes ? colW : W - 2 * m, h * s, op.datos, op.datosEstilo || 'dato', { color: op.datosEstilo === 'precio' ? pal.acento : pal.suave, tam: op.datosEstilo === 'precio' ? 'chico' : 'normal', nombre: 'Datos' })); y += R((h + 6) * s); }
    if (op.frase && y + 46 * s < bottom - 76 * s) capas.push(T('frase', m, y, W - 2 * m, 46 * s, op.frase, 'frase', { color: pal.tinta, nombre: 'Frase' }));
    capas.push(...pie(g, pal, op.cta, ctaW));
    return capas;
  }

  // ── Acomodo de varias prendas (rejilla) ───────────────────
  const FILAS = { medio: { 2: [2], 3: [1, 2], 4: [2, 2], 5: [2, 3], 6: [3, 3] }, cuadro: { 2: [2], 3: [3], 4: [2, 2], 5: [2, 3], 6: [3, 3] }, alto: { 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 3], 6: [2, 2, 2] } };
  function rejilla(g, pal, n, op) {
    const { W, s, m, tipo, top, bottom } = g;
    const capas = [];
    capas.push(T('titulo', m, top, W - 2 * m - 180 * s, 104 * s, op.titulo, 'titulo', { color: pal.tinta, italica: !!op.italica, nombre: 'Título' }));
    capas.push(logo(W - m - 150 * s, top + 22 * s, 150 * s, 56 * s, pal));
    capas.push(T('sub', m, top + 112 * s, W - 2 * m, 40 * s, op.sub, 'dato', { color: pal.suave, nombre: 'Subtítulo' }));
    const y0 = top + R(176 * s), y1 = bottom - R(100 * s), gap = R(16 * s);
    const filas = FILAS[tipo][n] || [n];
    const fh = (y1 - y0 - gap * (filas.length - 1)) / filas.length;
    let k = 0;
    filas.forEach((cols, f) => {
      const cw = (W - 2 * m - gap * (cols - 1)) / cols;
      for (let c = 0; c < cols; c++, k++) {
        const x = m + c * (cw + gap), y = y0 + f * (fh + gap);
        capas.push(foto('foto' + k, x, y, cw, fh, k, 0, { nombre: `Foto ${k + 1}` }));
        const bw = Math.min(cw - 28 * s, 210 * s), bh = 52 * s;
        if (op.precios !== false) capas.push({ tipo: 'badge', rol: 'precio' + k, nombre: `Precio ${k + 1}`, x: R(x + 14 * s), y: R(y + fh - bh - 14 * s), w: R(bw), h: R(bh), texto: '{precio}', prenda: k, letra: 'precio', fondo: pal.badge, color: pal.badgeTinta, radio: R(bh / 2), opac: 0.94 });
      }
    });
    capas.push(...pie(g, pal, op.cta, (op.ctaAncho || 420) * s));
    return capas;
  }

  // ── Las ocho plantillas ───────────────────────────────────
  const disponible = p => p && !p.vendido && !p.oculto && !p.apartada && (p.imagenes || []).some(Boolean);
  const PLANTILLAS = [
    { id: 'nuevo', nombre: 'Nuevo ingreso', objetivo: 'Avisar que llegó algo', orden: 'Foto grande, nombre, talla y precio', min: 1, max: 1, elegible: disponible,
      armar: (g, pal) => pieza(g, pal, { etiqueta: 'Nuevo ingreso', nombre: '{nombre}', datos: '{marca} · Talla {talla} · {sello}', precio: '{precio}', frase: 'Pieza única · 1 de 1', cta: 'Apártala por DM' }) },
    { id: 'rejilla', nombre: 'Nuevos ingresos', objetivo: 'Mostrar el lote de la semana', orden: '2 a 6 fotos, título, rango de precios', min: 2, max: 6, elegible: disponible,
      armar: (g, pal, n) => rejilla(g, pal, n, { titulo: 'Nuevos ingresos', sub: '{cuantas} piezas únicas · {rango}', cta: 'Todo en {web}' }) },
    { id: 'unica', nombre: 'Pieza única 1 de 1', objetivo: 'Deseo por exclusividad', orden: 'Foto, sello "1 de 1", estado', min: 1, max: 1, elegible: disponible,
      armar: (g, pal) => pieza(g, pal, { etiqueta: 'Pieza única · no hay otra igual', nombre: '{nombre}', datos: '{marca} · Talla {talla} · {sello}', precio: '{precio}', sello: { texto: '1 de 1' }, cta: 'Apártala antes que alguien más', ctaAncho: 560 }) },
    { id: 'detalle', nombre: 'Detalle de la pieza', objetivo: 'Confianza (estado real)', orden: 'Foto de detalle, sello de estado, medidas', min: 1, max: 1, elegible: disponible,
      armar: (g, pal, n, ctx) => pieza(g, pal, { fotos: ((ctx.prendas?.[0]?.imagenes || []).filter(Boolean).length > 1 ? [0, 1] : [0]), etiqueta: 'Detalle de la pieza', nombre: '{nombre}', datos: '{medidas}\nEstado: {estado} · Talla {talla}', selloEstado: true, precio: '{precio}', cta: 'Pregunta por DM' }) },
    { id: 'drop', nombre: 'Drop: fecha y hora', objetivo: 'Juntar gente para una hora', orden: 'Fecha y hora, foto de adelanto, "Drop"', min: 0, max: 1, requiereDrop: true, elegible: p => p && (p.imagenes || []).some(Boolean) && !p.vendido,
      armar: (g, pal, n) => pieza(g, pal, { sinFoto: n === 0, etiqueta: 'Próximo drop', nombre: '{dropNombre}', datos: '{drop}', datosEstilo: 'precio', frase: 'Piezas únicas. Llega temprano.', cta: 'Activa el recordatorio', ctaAncho: 460 }) },
    { id: 'dropya', nombre: 'Drop: ya está en línea', objetivo: 'Mover el tráfico al abrir', orden: 'Fotos, "Ya está en línea"', min: 1, max: 6, elegible: disponible,
      armar: (g, pal, n) => n === 1
        ? pieza(g, pal, { etiqueta: 'Drop abierto', nombre: 'Ya está en línea', datos: '{nombre} · Talla {talla}', precio: '{precio}', cta: 'Link en bio' })
        : rejilla(g, pal, n, { titulo: 'Ya está en línea', italica: true, sub: 'Drop abierto · {cuantas} piezas · {rango}', cta: 'Link en bio', ctaAncho: 300 }) },
    { id: 'apartada', nombre: 'Apartada', objetivo: 'Prueba social, urgencia', orden: 'Foto con sello "Apartada"', min: 1, max: 1, elegible: p => p && p.apartada && !p.vendido && (p.imagenes || []).some(Boolean),
      armar: (g, pal) => pieza(g, pal, { etiqueta: 'Ya la apartaron', nombre: '{nombre}', datos: '{marca} · Talla {talla}', sello: { texto: 'Apartada', estilo: 'recta' }, frase: 'Lo bueno se va rápido.', cta: 'Mira lo que sigue disponible', ctaAncho: 540 }) },
    { id: 'precio', nombre: 'Precio especial', objetivo: 'Mover piezas paradas', orden: 'Foto, precio antes y ahora', min: 1, max: 1, elegible: p => disponible(p) && K.hayRebaja(p),
      armar: (g, pal) => pieza(g, pal, { etiqueta: 'Precio especial', nombre: '{nombre}', datos: '{marca} · Talla {talla} · Te ahorras {ahorro}', precio: '{precio}', antes: '{antes}', cta: 'Apártala por DM' }) },
  ];
  // El sello "Apartada" va en recto y más ancho
  const ajustarSello = (capas, g) => { for (const c of capas) if (c.rol === 'sello' && c.estilo === 'recta') { const w = R(330 * g.s), h = R(110 * g.s); c.x = c.x + c.w - w; c.w = w; c.h = h; } return capas; };

  const porId = id => PLANTILLAS.find(p => p.id === id) || null;
  function elegibles(pl, inv = K.inventario(), drop = null) {
    let l = inv.filter(pl.elegible);
    if (pl.requiereDrop && drop) { const ids = (drop.prendas || []).map(String); l = l.filter(p => ids.includes(String(p.id))); }
    return l.sort((a, b) => String(b.creadoEn || '').localeCompare(String(a.creadoEn || '')));
  }
  // ¿Se puede usar ahora? (si no, por qué)
  function estado(pl, inv = K.inventario()) {
    if (pl.requiereDrop) {
      const d = K.dropProximo();
      return d ? { ok: true, drop: d } : { ok: false, motivo: 'No hay un drop programado con fecha. Créalo en Inventario → Drops y vuelve aquí.' };
    }
    const n = inv.filter(pl.elegible).length;
    if (n >= pl.min) return { ok: true };
    if (pl.id === 'precio') return { ok: false, motivo: 'Ninguna prenda disponible tiene un precio anterior más alto guardado. Cuando bajes un precio en el inventario, aparece aquí.' };
    if (pl.id === 'apartada') return { ok: false, motivo: 'Ahora no hay prendas apartadas.' };
    return { ok: false, motivo: pl.min > 1 ? `Necesitas al menos ${pl.min} prendas disponibles con foto.` : 'No hay prendas disponibles con foto.' };
  }

  function armarLienzo(pl, W, H, { variante = 'oscura', prendas = [], acento, drop } = {}) {
    const g = geo(W, H), pal = paleta(variante, acento);
    const n = Math.max(pl.min, Math.min(pl.max, prendas.filter(Boolean).length));
    const capas = ajustarSello(pl.armar(g, pal, n, { prendas, drop }), g);
    return D.lienzo({ w: W, h: H, fondo: pal.fondo, capas }, '');
  }
  // Documento nuevo con todos los formatos pedidos
  function crear(id, { prendas = [], variante = 'oscura', formatos = D.ORDEN, libre = null, acento, drop = null } = {}) {
    const pl = porId(id); if (!pl) throw new Error('Plantilla desconocida.');
    const lista = prendas.filter(Boolean).slice(0, pl.max);
    if (lista.length < pl.min) throw Object.assign(new Error(pl.min > 1 ? `Elige al menos ${pl.min} prendas.` : 'Elige una prenda.'), { usuario: true });
    if (pl.requiereDrop && !drop) throw Object.assign(new Error('Esta plantilla necesita un drop programado.'), { usuario: true });
    const d = D.nuevo({ formato: formatos[0] || '4:5' });
    d.plantilla = pl.id; d.variante = variante; d.prendas = lista.map(p => String(p.id)); d.dropId = drop?.id ? String(drop.id) : '';
    d.nombre = `${pl.nombre}${lista[0] ? ' · ' + (lista.length > 1 ? `${lista.length} prendas` : lista[0].nombre) : drop ? ' · ' + drop.nombre : ''}`.slice(0, 80);
    d.lienzos = {};
    for (const f of formatos) {
      const t = f === 'libre' && libre ? libre : D.FORMATOS[f];
      if (t) d.lienzos[f] = armarLienzo(pl, t.w, t.h, { variante, prendas: lista, acento, drop });
    }
    d.formato = Object.keys(d.lienzos)[0];
    return D.normalizar(d);
  }
  // Vuelve a acomodar un formato (o agrega uno nuevo) sin perder los textos que ya cambiaste
  function rearmar(d, formato, { w, h, prendas, acento, drop } = {}) {
    const pl = porId(d.plantilla);
    const t = D.FORMATOS[formato] || { w, h };
    if (!t.w || !t.h) throw new Error('Falta la medida.');
    const nuevo = pl ? armarLienzo(pl, t.w, t.h, { variante: d.variante, prendas, acento, drop }) : D.lienzo({ w: t.w, h: t.h, fondo: D.actual(d).fondo }, formato);
    const fuente = d.lienzos[formato] || D.actual(d);
    if (fuente) for (const c of nuevo.capas) {
      const o = c.rol && fuente.capas.find(x => x.rol === c.rol && x.tipo === c.tipo);
      if (o) { for (const k of ['texto', 'color', 'tam', 'italica', 'mayus', 'variante', 'fondo', 'i', 'prenda', 'url', 'leyenda', 'destino', 'oculta']) if (k in o) c[k] = D.copia(o[k]); }
    }
    // Diseño sin plantilla: se copian sus capas escaladas parejo (sin estirar) y centradas
    if (!pl && fuente) {
      const e = Math.min(t.w / fuente.w, t.h / fuente.h), ox = (t.w - fuente.w * e) / 2, oy = (t.h - fuente.h * e) / 2;
      nuevo.capas = D.copia(fuente.capas).map(c => ({ ...c, x: R(ox + c.x * e), y: R(oy + c.y * e), w: Math.max(1, R(c.w * e)), h: Math.max(1, R(c.h * e)) }));
    }
    d.lienzos[formato] = nuevo;
    return nuevo;
  }

  return { PALETAS, PLANTILLAS, paleta, geo, porId, elegibles, estado, crear, rearmar, armarLienzo, disponible };
})();
