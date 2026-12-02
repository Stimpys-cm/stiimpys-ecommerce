// ─────────────────────────────────────────────────────────────
//  js/estudio/marca.js — v62: kit de marca del Creative Studio
//
//  Colores, letras, escala de texto, sellos de estado, frases de
//  urgencia y datos de contacto que usan las plantillas del Modo Diseño.
//  Así un diseño no puede verse "genérico" aunque se edite rápido.
//
//  Todo aquí son reglas programadas, sin servicios externos:
//    · el sello de estado sale del campo "estado" del inventario;
//    · cada frase de urgencia tiene una condición real y, si no se
//      cumple, no se ofrece (sin contadores ni descuentos inventados);
//    · el color de la prenda es el promedio de la zona central de la foto
//      con la saturación limitada. La foto nunca se modifica.
// ─────────────────────────────────────────────────────────────
const CsMarca = (() => {
  const COLORES = {
    negro: '#0E0E0E', carbon: '#2B2B2B', gris: '#6E6B66', blancoRoto: '#F3EFE7',
    crema: '#E6DAC4', arena: '#C9B595', tierra: '#8B5A3C', oliva: '#5F5A3A',
  };
  const NOMBRE_COLOR = { negro: 'Negro', carbon: 'Carbón', gris: 'Gris', blancoRoto: 'Blanco roto', crema: 'Crema', arena: 'Arena', tierra: 'Tierra', oliva: 'Oliva', prenda: 'Color de la prenda' };
  const FUENTES = {
    titulo: '"Playfair Display", Georgia, "Times New Roman", serif',
    cuerpo: '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
    cifra: 'Poppins, "DM Sans", system-ui, sans-serif',
  };
  // Escala fija (4:5 de 1080 px). El usuario elige chico / normal / grande,
  // no un número libre, para que la jerarquía no se rompa.
  const ESTILOS = {
    titulo:   { nombre: 'Título',   fuente: 'titulo', peso: 600, tam: 88, alto: 1.04 },
    nombre:   { nombre: 'Nombre',   fuente: 'titulo', peso: 600, tam: 54, alto: 1.1 },
    precio:   { nombre: 'Precio',   fuente: 'cifra',  peso: 600, tam: 64, alto: 1.05 },
    dato:     { nombre: 'Dato',     fuente: 'cuerpo', peso: 500, tam: 30, alto: 1.3 },
    frase:    { nombre: 'Frase',    fuente: 'cuerpo', peso: 600, tam: 34, alto: 1.25 },
    etiqueta: { nombre: 'Etiqueta', fuente: 'cuerpo', peso: 600, tam: 24, alto: 1.2, espaciado: 0.2, mayus: true },
    pie:      { nombre: 'Pie',      fuente: 'cuerpo', peso: 500, tam: 24, alto: 1.2, espaciado: 0.08 },
  };
  const TAMANOS = { chico: 0.85, normal: 1, grande: 1.18 };

  // ── Sellos de estado (ligados al campo del inventario) ─────
  const SELLOS = {
    'Nueva con etiqueta': 'Nuevo con etiqueta', 'Nueva': 'Nuevo', '10/10': 'Excelente', '9/10': 'Excelente',
    '8/10': 'Muy bueno', '7/10': 'Bueno', '6/10': 'Vintage con detalle', '5/10': 'Vintage con detalle', 'Con mucho desgaste': 'Vintage con detalle',
  };
  const selloEstado = estado => { const e = String(estado || '').trim(); return e ? (SELLOS[e] || e) : ''; };

  // ── Datos de contacto (kit guardado en este dispositivo) ───
  const KIT_BASE = { web: 'stiimpys.store', instagram: 'stiimpys' };
  function kit() {
    let k = {};
    try { k = JSON.parse(localStorage.getItem('cs-kit')) || {}; } catch {}
    const ig = (typeof IG !== 'undefined' && IG?.estado?.perfil?.username) || '';
    const limpio = (v, re, d) => { v = String(v || '').trim().replace(/^@/, '').replace(/^https?:\/\//, '').replace(/\/+$/, ''); return re.test(v) ? v : d; };
    return {
      web: limpio(k.web, /^[a-z0-9.-]{3,60}$/i, KIT_BASE.web),
      instagram: limpio(k.instagram || ig, /^[a-z0-9._]{1,30}$/i, KIT_BASE.instagram),
    };
  }
  function guardarKit(cambios) { const k = { ...kit(), ...cambios }; try { localStorage.setItem('cs-kit', JSON.stringify(k)); } catch {} return kit(); }
  const contacto = (k = kit()) => `@${k.instagram} · ${k.web}`;
  // Links con origen para que Ventas → "De dónde vienen tus ventas" lo cuente
  const urlTienda = (medio = 'diseno', k = kit()) => `https://${k.web}/tienda.html?utm_source=qr&utm_medium=${encodeURIComponent(medio)}`;
  const urlPrenda = (id, medio = 'diseno', k = kit()) => `https://${k.web}/prenda.html?id=${encodeURIComponent(id)}&utm_source=qr&utm_medium=${encodeURIComponent(medio)}`;

  // ── Números y fechas ──────────────────────────────────────
  const dinero = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-MX');
  const precio = p => Number(p?.precio_venta) > 0 ? dinero(p.precio_venta) : '';
  const hayRebaja = p => Number(p?.precioAnterior) > Number(p?.precio_venta) && Number(p?.precio_venta) > 0;
  function fechaDrop(f) {
    const d = new Date(f); if (isNaN(d)) return '';
    const dia = d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '');
    const hora = d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?([ap])\.?\s?m\.?/i, (_, x) => ' ' + x.toUpperCase() + 'M');
    return dia.charAt(0).toUpperCase() + dia.slice(1) + ' · ' + hora;
  }
  const MEDIDAS = [['largo', 'Largo'], ['ancho', 'Ancho'], ['hombros', 'Hombros'], ['manga', 'Manga'], ['cintura', 'Cintura'], ['cadera', 'Cadera'], ['tiro', 'Tiro'], ['entrepierna', 'Entrepierna']];
  const medidas = (p, max = 3) => MEDIDAS.filter(([k]) => Number(p?.medidas?.[k]) > 0).slice(0, max).map(([k, t]) => `${t} ${Number(p.medidas[k])} cm`).join(' · ');

  // ── Drops y frases de urgencia verdaderas ─────────────────
  const drops = () => { try { return typeof getDrops === 'function' ? getDrops() || [] : []; } catch { return []; } };
  const dropProximo = () => drops().filter(d => !d.publicado && new Date(d.fecha) > Date.now()).sort((a, b) => new Date(a.fecha) - new Date(b.fecha))[0] || null;
  const inventario = () => { try { return typeof getDB === 'function' ? getDB() || [] : []; } catch { return []; } };
  function frases(p) {
    const l = [];
    if (!p) return l;
    l.push({ id: 'unica', texto: 'Pieza única · 1 de 1', motivo: 'Cada prenda del bazar es única.' });
    if (!p.vendido && !p.apartada) l.push({ id: 'apartala', texto: 'Apártala antes que alguien más', motivo: 'La prenda está disponible.' });
    if (!p.vendido && !p.apartada) l.push({ id: 'dm', texto: 'Apártala por DM', motivo: 'La prenda está disponible.' });
    if (p.apartada && !p.vendido) l.push({ id: 'apartada', texto: 'Ya la apartaron', motivo: 'La prenda está apartada.' });
    if (p.vendido) l.push({ id: 'vendida', texto: 'Vendida', motivo: 'La prenda ya se vendió.' });
    if (hayRebaja(p)) l.push({ id: 'rebaja', texto: `Bajó de precio: antes ${dinero(p.precioAnterior)}`, motivo: 'El precio anterior está guardado en el inventario.' });
    const d = drops().find(x => !x.publicado && new Date(x.fecha) > Date.now() && (x.prendas || []).map(String).includes(String(p.id)));
    if (d) l.push({ id: 'drop', texto: `Drop: ${fechaDrop(d.fecha)}`, motivo: 'Hay un drop programado con fecha.' });
    const dd = drops().find(x => (x.prendas || []).map(String).includes(String(p.id)));
    if (dd) {
      const quedan = inventario().filter(x => dd.prendas.map(String).includes(String(x.id)) && !x.vendido && !x.apartada).length;
      if (quedan > 0 && quedan <= 3) l.push({ id: 'ultimas', texto: 'Últimas piezas de la colección', motivo: `Quedan ${quedan} disponibles en "${dd.nombre}".` });
    }
    return l;
  }

  // ── Color de la prenda (reglas programadas) ───────────────
  // Promedio de la zona central de la foto, sin los bordes (que suelen ser
  // fondo), con saturación y brillo limitados para que nunca salga neón.
  function colorPrenda(img) {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24;
      const x = c.getContext('2d', { willReadFrequently: true });
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      x.drawImage(img, w * 0.3, h * 0.25, w * 0.4, h * 0.5, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      return acentoSeguro(rgbHex(r / n, g / n, b / n));
    } catch { return COLORES.tierra; }   // foto sin permiso de lectura: acento de la marca
  }
  const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  function hexRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return [0, 0, 0]; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgbHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function hslRgb(h, s, l) {
    if (!s) return [l * 255, l * 255, l * 255];
    const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
  }
  // Ningún acento pasa de 45 % de saturación ni sale casi negro o casi blanco
  function acentoSeguro(hex) {
    const [h, s, l] = rgbHsl(...hexRgb(hex));
    return rgbHex(...hslRgb(h, Math.min(s, 0.45), Math.max(0.3, Math.min(0.62, l))));
  }
  // Luminancia relativa (WCAG) para elegir texto claro u oscuro encima
  function luminancia(hex) {
    const c = hexRgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  const contraste = (a, b) => { const x = luminancia(a), y = luminancia(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const textoSobre = fondo => contraste(fondo, COLORES.negro) >= contraste(fondo, COLORES.blancoRoto) ? COLORES.negro : COLORES.blancoRoto;
  // Un color del diseño: token del kit, "prenda" o #rrggbb
  const color = (v, acento) => v === 'prenda' ? (acento || COLORES.tierra) : COLORES[v] || (/^#[0-9a-f]{6}$/i.test(v || '') ? v : COLORES.negro);

  // ── Letras ────────────────────────────────────────────────
  function fuente(estilo, px, { italica = false, peso } = {}) {
    const e = ESTILOS[estilo] || ESTILOS.dato;
    return `${italica ? 'italic ' : ''}${peso || e.peso} ${Math.max(1, Math.round(px))}px ${FUENTES[e.fuente]}`;
  }
  async function fuentesListas() {
    if (!document.fonts?.load) return;
    const pedidos = [];
    for (const k of Object.keys(ESTILOS)) { pedidos.push(document.fonts.load(fuente(k, 40), 'Aa$1')); pedidos.push(document.fonts.load(fuente(k, 40, { italica: true }), 'Aa')); }
    await Promise.race([Promise.allSettled(pedidos), new Promise(r => setTimeout(r, 2500))]);
  }

  const LOGOS = { blanco: 'img/logo-blanco.png', negro: 'img/logo-negro.png' };

  return {
    COLORES, NOMBRE_COLOR, FUENTES, ESTILOS, TAMANOS, SELLOS, LOGOS, MEDIDAS,
    selloEstado, kit, guardarKit, contacto, urlTienda, urlPrenda, dinero, precio, hayRebaja, fechaDrop, medidas,
    drops, dropProximo, inventario, frases, colorPrenda, acentoSeguro, hexRgb, rgbHex, luminancia, contraste, textoSobre, color,
    fuente, fuentesListas,
  };
})();
