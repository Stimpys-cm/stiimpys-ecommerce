// ─────────────────────────────────────────────────────────────
//  js/panel/reelsdirector.js — v60: Auto Director
//   Arma una propuesta completa con reglas propias (sin APIs ni servicios
//   de pago): estilo, prendas, orden, duración de cada escena, fotos,
//   campos, textos de inicio y cierre, música y ritmo. Todo queda como
//   ajustes normales del proyecto: se puede cambiar cualquier cosa después.
//   Solo usa datos reales del inventario (marca, talla, estado, precios).
// ─────────────────────────────────────────────────────────────
const RlDirector = (() => {
  const VINTAGE = /vintage|retro|90s|80s|70s|noventa|ochenta|levi|carhartt|harley|wrangler|lee\b|champion|starter|nascar|band|tour|varsity|college|denim|mezclilla|western/i;
  const pct = p => Number(p.precioAnterior) > Number(p.precio_venta) ? Math.round((1 - Number(p.precio_venta) / Number(p.precioAnterior)) * 100) : 0;
  const nFotos = p => (p.imagenes || []).filter(Boolean).length;

  function elegirEstilo(tipo, ps, r) {
    if (tipo === 'rebajas') return r() < .8 ? 'precio' : 'drop';
    if (tipo === 'drop') return r() < .8 ? 'drop' : 'editorial';
    const vintage = ps.filter(p => VINTAGE.test(`${p.nombre} ${p.marca} ${p.categoria || ''}`)).length;
    const opciones = vintage >= Math.ceil(ps.length / 2) ? ['editorial', 'arrivals', 'minimal'] : ['arrivals', 'minimal', 'editorial'];
    const x = r(); return x < .6 ? opciones[0] : x < .85 ? opciones[1] : opciones[2];
  }
  function elegirPrendas(tipo) {
    const base = rlPrendas();
    if (tipo === 'rebajas') return base.filter(p => pct(p) > 0).sort((a, b) => pct(b) - pct(a)).slice(0, 6);
    if (tipo === 'drop') return [...base].sort((a, b) => nFotos(b) - nFotos(a) || String(b.creadoEn || '').localeCompare(String(a.creadoEn || ''))).slice(0, 6);
    return base.slice(0, 6);
  }
  // Orden: abre con la pieza más fuerte (más fotos y precio alto, o el mayor descuento),
  // alterna precios para que no se sienta repetitivo y cierra con otra fuerte.
  function ordenar(ps, tipo) {
    const fuerza = p => tipo === 'rebajas' ? pct(p) * 10 + nFotos(p) : nFotos(p) * 3 + Math.log10(1 + Number(p.precio_venta) || 1) * 4 + (p.marca ? 2 : 0);
    const orden = [...ps].sort((a, b) => fuerza(b) - fuerza(a));
    if (orden.length < 3) return orden;
    const [primero, segundo, ...resto] = orden;
    const medio = resto.sort((a, b) => Number(a.precio_venta) - Number(b.precio_venta));
    const alternado = []; while (medio.length) { alternado.push(medio.shift()); if (medio.length) alternado.push(medio.pop()); }
    return [primero, ...alternado, segundo];
  }
  function marcas(ps) {
    const m = [...new Set(ps.map(p => String(p.marca || '').trim()).filter(Boolean))];
    if (!m.length) return '';
    return m.length === 1 ? m[0] : m.length === 2 ? `${m[0]} y ${m[1]}` : `${m[0]}, ${m[1]} y más`;
  }

  async function proponer(R, { semilla = Math.floor(Math.random() * 1e6), elegir = false } = {}) {
    const r = rlAzar(semilla + 17), tipo = R.estilo || 'nuevos', notas = [];
    let ps = elegir ? [] : rlElegidas();
    if (!ps.length) { ps = elegirPrendas(tipo); notas.push(`Elegí ${ps.length} prendas ${tipo === 'rebajas' ? 'con el mayor descuento real' : tipo === 'drop' ? 'con más fotos' : 'de las más recientes'}.`); }
    if (!ps.length) throw new Error(tipo === 'rebajas' ? 'No hay prendas con precio anterior mayor al actual.' : 'No hay prendas disponibles con foto.');
    const prod = elegirEstilo(tipo, ps, r), S = RL_PRODUCCION[prod];
    const esVintage = ps.filter(p => VINTAGE.test(`${p.nombre} ${p.marca} ${p.categoria || ''}`)).length >= Math.ceil(ps.length / 2);
    ps = ordenar(ps, tipo);
    Object.assign(R, { produccion: prod, seg: S.seg, velocidad: S.velocidad || 1, intensidad: prod === 'minimal' ? .4 : prod === 'drop' ? .75 : .6,
      transicion: 'auto', tipografia: 'auto', paleta: 'auto', fondo: 'auto', posTexto: 'auto', durTotal: 0, efectos: 'auto' });
    notas.push(`Estilo ${S.nombre}: ${S.desc.toLowerCase()}.`);
    R.sel = new Set(ps.map(p => p.id));
    const fotosEstilo = S.fotos === 'collage' ? 3 : S.fotos === 'una' ? 1 : 2;
    R.escenas = ps.map((p, i) => {
      const n = nFotos(p), largo = String(p.nombre || '').length > 30;
      let dur = S.seg + (largo ? .3 : 0) + (prod === 'precio' && pct(p) ? .4 : 0) + (S.fotos === 'collage' && n >= 3 ? .4 : 0);
      if (i === 0) dur += .3;   // la primera pieza se queda un poco más: es el gancho
      return RlProyecto.escenaNueva(p.id, {
        dur: Math.round(dur * 10) / 10,
        fotos: [...Array(Math.min(n, fotosEstilo)).keys()],
        modoFotos: n >= 2 && S.fotos === 'collage' ? 'collage' : n >= 2 && fotosEstilo > 1 ? 'secuencia' : 'una',
        campos: { nombre: true, marca: true, talla: true, estado: true, precio: true, anterior: true, disponibilidad: prod === 'drop' || prod === 'arrivals' },
      });
    });
    const sinFoto = ps.filter(p => !nFotos(p)).length;
    if (sinFoto) notas.push(`${sinFoto} prenda(s) no tienen foto: su escena va solo con texto.`);
    const n = ps.length, m = marcas(ps), maxPct = Math.max(0, ...ps.map(pct));
    const textos = {
      nuevos: { titulo: prod === 'editorial' && esVintage ? 'Archivo vintage' : 'Nuevos ingresos', sub: m ? `${m}. Piezas únicas.` : 'Piezas únicas, ya disponibles', cierre: 'Apártala antes que alguien más' },
      rebajas: { titulo: 'Bajaron de precio', sub: maxPct ? `Hasta -${maxPct}% en ${n} ${n === 1 ? 'pieza' : 'piezas'}` : 'Antes de que se vayan', cierre: 'Precios así no duran' },
      drop: { titulo: 'Drop', sub: `${n} ${n === 1 ? 'pieza' : 'piezas'} · una de cada una`, cierre: 'Cuando se va, se va' },
    }[tipo] || {};
    R.intro = { activa: true, dur: prod === 'drop' ? 1.6 : 2, titulo: textos.titulo, sub: textos.sub };
    R.cierre = { activa: true, dur: 2.6, titulo: textos.cierre, cta: RL.SITIO };
    // Música de la biblioteca según la energía del estilo
    try {
      const bib = await RlAudio.biblioteca();
      const quiere = prod === 'drop' || prod === 'precio' ? 'alta' : prod === 'minimal' ? 'baja' : 'suave';
      const receta = { alta: 'pulso', baja: 'calma', suave: 'lofi' }[quiere];
      const pi = bib.find(x => x.receta === receta) || bib.find(x => (x.estilos || []).includes(prod)) || bib[0];
      if (pi && !(R.audio?.fuente?.tipo === 'propio')) {
        R.audio = { ...R.audio, fuente: { tipo: 'pista', id: pi.id }, nombre: pi.titulo, volumen: .8, inicio: 0, duracion: 0, fadeIn: .4, fadeOut: 1.4,
          ritmo: true, sfx: prod !== 'minimal', sfxVol: .4, ambiente: prod === 'editorial' ? 'vinilo' : '', ambienteVol: .45 };
        notas.push(`Música: «${pi.titulo}» con cortes al ritmo${R.audio.sfx ? ' y efectos sutiles' : ''}.`);
      } else if (R.audio?.fuente?.tipo === 'propio') notas.push('Dejé tu audio propio y activé los cortes al ritmo.');
      if (R.audio) R.audio.ritmo = true;
    } catch {}
    R.director = { semilla, cuando: new Date().toISOString() };
    notas.push('Todo se puede cambiar en los pasos de abajo.');
    return notas;
  }
  return { proponer };
})();
