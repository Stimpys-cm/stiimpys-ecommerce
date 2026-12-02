// Pruebas v62 · Creative Studio, Modo Diseño (Fase A).
// - Kit de marca: colores, sellos de estado ligados al inventario, acento de la prenda con
//   saturación limitada, contraste del texto, contacto y links con origen "qr".
// - Frases de urgencia: solo se ofrecen si son verdad (disponible, apartada, precio anterior
//   guardado, drop con fecha, últimas piezas).
// - Modelo: capas, campos ligados ({precio}, {talla}…), desligar, limpieza de datos de afuera
//   (URLs que no son de Cloudinary, colores, topes), alinear, repartir, ordenar, propagar textos.
// - Plantillas: las 8 en 4:5, 9:16 y 1:1 (y medida libre), todo dentro del lienzo, lo importante
//   fuera de las zonas que tapa Instagram en Stories, y cuándo no se pueden usar.
// - Motor: ZIP válido (CRC32), dibujo de cada tipo de capa con un lienzo de mentira.
// - Servidor: diseños tipo "diseno" separados, por bazar, con el límite de 150 KB.
// - Paquetes: el Modo Diseño se carga aparte y no llama a servicios de IA ni externos.
process.env.SESSION_SECRET = 'secreto-de-prueba-v62';
for (const k of ['MULTI_BAZAR', 'BAZAR_PRINCIPAL', 'IG_STIIMPYS_MODO', 'IG_STIIMPYS_USER_ID', 'IG_STIIMPYS_TOKEN']) delete process.env[k];
import fs from 'fs';
import vm from 'vm';
import zlib from 'zlib';
const raiz = f => new URL('../' + f, import.meta.url);
const leerF = f => fs.readFileSync(raiz(f), 'utf8');
const { fake, getDB } = await import('./.tmp/api/_lib/db.js');
const acciones = (await import('./.tmp/api/acciones.js')).default;
const { hashPassword } = await import('./.tmp/api/_lib/password.js');

const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const grupo = t => console.log('\n── ' + t);
const lanza = (fn, re) => { try { fn(); return false; } catch (e) { return !!e.usuario && (!re || re.test(e.message)); } };

const FOTO = n => `https://res.cloudinary.com/demo/image/upload/v1/bazar/${n}.jpg`;
let INV = [], DROPS = [];
const ahora = Date.now();
function inventario() {
  INV = [
    { id: 1, nombre: 'Chamarra Carhartt Detroit', marca: 'Carhartt', talla: 'L', estado: '9/10', precio_venta: 890, imagenes: [FOTO('a'), FOTO('b')], medidas: { largo: 70, ancho: 60, manga: 64, cintura: 0 }, creadoEn: '2026-11-20' },
    { id: 2, nombre: 'Playera Harley', marca: '', talla: '', estado: '8/10', precio_venta: 350, precioAnterior: 450, imagenes: [FOTO('c')], creadoEn: '2026-11-19' },
    { id: 3, nombre: 'Sudadera Nike', marca: 'Nike', talla: 'M', estado: 'Nueva con etiqueta', precio_venta: 500, apartada: true, imagenes: [FOTO('d')], creadoEn: '2026-11-18' },
    { id: 4, nombre: 'Jeans Levi\'s', marca: 'Levi\'s', talla: '32', estado: '7/10', precio_venta: 600, vendido: true, imagenes: [FOTO('e')], creadoEn: '2026-11-17' },
    { id: 5, nombre: 'Gorra', marca: 'New Era', talla: 'Única', estado: '10/10', precio_venta: 250, imagenes: [], creadoEn: '2026-11-16' },
    { id: 6, nombre: 'Camisa', marca: 'Polo', talla: 'S', estado: '6/10', precio_venta: 300, precioAnterior: 200, imagenes: [FOTO('f')], creadoEn: '2026-11-15' },
    { id: 7, nombre: 'Chaleco', marca: 'North Face', talla: 'M', estado: '9/10', precio_venta: 700, oculto: true, imagenes: [FOTO('g')], creadoEn: '2026-11-14' },
  ];
  DROPS = [{ id: 'dr1', nombre: 'Drop Invierno', fecha: new Date(ahora + 3 * 864e5).toISOString(), prendas: [7, 1], publicado: false },
    { id: 'dr0', nombre: 'Viejo', fecha: new Date(ahora - 864e5).toISOString(), prendas: [], publicado: true }];
}
inventario();
let guardado = {};
const ctx = { console, Math, JSON, Date, Number, String, Object, Array, Set, Map, Error, Infinity, Uint8Array, Uint32Array, DataView, ArrayBuffer, TextEncoder, Blob, Promise, isNaN, Proxy,
  localStorage: { getItem: k => guardado[k] ?? null, setItem: (k, v) => { guardado[k] = String(v); } },
  getDB: () => INV, getDrops: () => DROPS };
vm.createContext(ctx);
vm.runInContext(['js/estudio/marca.js', 'js/estudio/disenomodelo.js', 'js/estudio/disenomotor.js', 'js/estudio/disenoplantillas.js'].map(leerF).join(';\n') + ';this.K=CsMarca;this.D=CsDiseno;this.MO=CsDisenoMotor;this.PL=CsPlantillas;', ctx);
const { K, D, MO, PL } = ctx;

// ── 1. Kit de marca ───────────────────────────────────────────
grupo('Kit de marca');
ok(K.COLORES.negro === '#0E0E0E' && K.COLORES.blancoRoto === '#F3EFE7' && K.COLORES.crema === '#E6DAC4' && K.COLORES.tierra === '#8B5A3C', 'paleta del kit: negro, blanco roto, crema, tierra…');
ok(/Playfair/.test(K.FUENTES.titulo) && /DM Sans/.test(K.FUENTES.cuerpo) && /Poppins/.test(K.FUENTES.cifra), 'letras: Playfair (títulos), DM Sans (cuerpo), Poppins (cifras)');
ok(K.ESTILOS.titulo.tam === 88 && K.ESTILOS.nombre.tam === 54 && K.ESTILOS.precio.tam === 64 && K.ESTILOS.dato.tam === 30 && K.ESTILOS.pie.tam === 24, 'escala fija 4:5: título 88, nombre 54, precio 64, datos 30, pie 24');
ok(Object.keys(K.TAMANOS).join() === 'chico,normal,grande', 'tamaño: chico, normal o grande (no un número libre)');
ok(K.selloEstado('9/10') === 'Excelente' && K.selloEstado('8/10') === 'Muy bueno' && K.selloEstado('Nueva con etiqueta') === 'Nuevo con etiqueta' && K.selloEstado('5/10') === 'Vintage con detalle', 'sellos de estado salen del campo "estado" del inventario');
ok(K.selloEstado('Raro') === 'Raro' && K.selloEstado('') === '', 'un estado que no está en la lista se muestra tal cual; vacío no pone sello');
const acentos = ['#ff0000', '#00ff00', '#ffffff', '#000000', '#ff00ff'].map(K.acentoSeguro);
const sat = h => { const [r, g, b] = K.hexRgb(h).map(x => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; return mx === mn ? 0 : (mx - mn) / (l > 0.5 ? 2 - mx - mn : mx + mn); };
ok(acentos.every(h => sat(h) <= 0.46), 'el acento de la prenda nunca pasa de 45 % de saturación (nada de neón): ' + acentos.join(' '));
ok(acentos.every(h => K.luminancia(h) > 0.02 && K.luminancia(h) < 0.5), 'ni casi negro ni casi blanco');
ok(K.textoSobre('#0E0E0E') === K.COLORES.blancoRoto && K.textoSobre('#F3EFE7') === K.COLORES.negro, 'el texto encima de un color se elige por contraste');
ok(K.contacto() === '@stiimpys · stiimpys.store', 'contacto: @stiimpys · stiimpys.store');
K.guardarKit({ instagram: '@mi.bazar', web: 'https://mibazar.mx/' });
ok(K.kit().instagram === 'mi.bazar' && K.kit().web === 'mibazar.mx', 'el kit guarda @ y web limpios');
K.guardarKit({ instagram: '<script>', web: 'javascript:alert(1)' });
ok(K.kit().instagram === 'stiimpys' && K.kit().web === 'stiimpys.store', 'valores raros en el kit vuelven a los de la marca');
guardado = {};
ok(K.urlPrenda(5, 'post') === 'https://stiimpys.store/prenda.html?id=5&utm_source=qr&utm_medium=post', 'QR a la prenda con origen qr (se cuenta en Ventas)');
ok(K.urlTienda('historia').endsWith('tienda.html?utm_source=qr&utm_medium=historia'), 'QR a la tienda con origen qr');
ok(K.medidas(INV[0]) === 'Largo 70 cm · Ancho 60 cm · Manga 64 cm', 'medidas reales en cm (las vacías no salen)');

// ── 2. Urgencia verdadera ─────────────────────────────────────
grupo('Frases de urgencia: solo si son verdad');
const fr = p => K.frases(p).map(f => f.id);
ok(fr(INV[0]).includes('unica') && fr(INV[0]).includes('apartala'), 'disponible: "Pieza única" y "Apártala antes que alguien más"');
ok(!fr(INV[2]).includes('apartala') && fr(INV[2]).includes('apartada'), 'apartada: "Ya la apartaron", nunca "Apártala"');
ok(fr(INV[3]).includes('vendida') && !fr(INV[3]).includes('apartala'), 'vendida: no se ofrece apartarla');
ok(fr(INV[1]).includes('rebaja') && K.frases(INV[1]).find(f => f.id === 'rebaja').texto.includes('$450'), '"Bajó de precio" solo con el precio anterior guardado');
ok(!fr(INV[5]).includes('rebaja'), 'un "precio anterior" más bajo que el actual no cuenta como rebaja');
ok(!fr(INV[0]).includes('rebaja'), 'sin precio anterior no hay precio tachado');
ok(fr(INV[0]).includes('drop') && !fr(INV[1]).includes('drop'), 'la fecha del drop solo en prendas de un drop programado');
ok(fr(INV[0]).includes('ultimas'), '"Últimas piezas" cuando quedan 3 o menos en la colección');
ok(!K.frases(INV[0]).some(f => /hoy|quedan pocas|\d+ personas/i.test(f.texto)), 'sin "solo por hoy" ni contadores inventados');

// ── 3. Modelo ─────────────────────────────────────────────────
grupo('Modelo de diseño');
const d0 = D.nuevo();
ok(d0.tipo === 'diseno' && d0.formato === '4:5' && d0.lienzos['4:5'].w === 1080 && d0.lienzos['4:5'].h === 1350, 'diseño nuevo: 4:5 de 1080 × 1350');
ok(D.FORMATOS['9:16'].h === 1920 && D.FORMATOS['1:1'].h === 1080, 'formatos 9:16 (1080 × 1920) y 1:1 (1080 × 1080)');
ok(/^[a-z][a-z0-9]{4,39}$/i.test(d0.id), 'el id lo acepta el servidor');
const sucio = D.normalizar({ id: '$bad', formato: 'zz', prendas: Array(20).fill('1'), lienzos: { '4:5': { w: 99999, h: -5, fondo: 'red', capas: [
  { tipo: 'foto', url: 'https://evil.com/x.jpg', x: 'a' }, { tipo: 'foto', url: FOTO('ok') }, { tipo: 'script' }, { tipo: 'texto', texto: 'x'.repeat(900), color: 'javascript:', estilo: 'raro', id: 'dup1' },
  { tipo: 'texto', id: 'dup1' }, { tipo: 'qr', destino: 'url', url: 'javascript:alert(1)' }, { tipo: 'forma', relleno: '#12345g' }, ...Array(100).fill({ tipo: 'forma' }) ] }, 'mal': { capas: [] } } });
const Ls = sucio.lienzos['4:5'];
ok(Ls.w === 4000 && Ls.h === 200 && Ls.fondo === 'negro', 'medidas y fondo se limitan');
ok(!('mal' in sucio.lienzos) && sucio.formato === '4:5' && sucio.prendas.length === 6, 'formatos desconocidos fuera, máximo 6 prendas');
ok(Ls.capas.length === D.MAX_CAPAS, 'tope de ' + D.MAX_CAPAS + ' capas');
ok(Ls.capas[0].url === '' && Ls.capas[1].url === FOTO('ok'), 'solo fotos de Cloudinary');
ok(!Ls.capas.some(c => c.tipo === 'script'), 'tipos de capa desconocidos se quitan');
const tx = Ls.capas.find(c => c.tipo === 'texto');
ok(tx.texto.length === 300 && tx.color === 'blancoRoto' && tx.estilo === 'dato', 'texto, color y estilo raros se limpian');
ok(new Set(Ls.capas.map(c => c.id)).size === Ls.capas.length, 'ids repetidos se corrigen');
ok(Ls.capas.find(c => c.tipo === 'qr').url === '', 'un QR no puede llevar javascript:');
ok(Ls.capas.find(c => c.tipo === 'forma').relleno === 'carbon', 'colores inválidos vuelven al del kit');
ok(lanza(() => D.normalizar(null)), 'un diseño vacío avisa');

grupo('Campos ligados al inventario');
const c0 = { prendas: [INV[0]], kit: K.kit() };
ok(D.resolver('{nombre}', 0, c0) === 'Chamarra Carhartt Detroit' && D.resolver('{precio}', 0, c0) === '$890', '{nombre} y {precio} salen de la prenda');
ok(D.resolver('{marca} · Talla {talla} · {sello}', 0, c0) === 'Carhartt · Talla L · Excelente', 'marca, talla y sello de estado');
ok(D.resolver('{marca} · Talla {talla} · {sello}', 0, { prendas: [INV[1]] }) === 'Muy bueno', 'un campo vacío quita su trozo entero (sin "Talla" suelto ni puntos de más)');
ok(D.resolver('{antes}', 0, { prendas: [INV[1]] }) === '$450' && D.resolver('{ahorro}', 0, { prendas: [INV[1]] }) === '$100', 'precio antes y ahorro reales');
ok(D.resolver('{antes}', 0, c0) === '', 'sin precio anterior no se inventa uno');
ok(D.resolver('{rango}', 0, { prendas: [INV[0], INV[1]] }) === '$350 – $890' && D.resolver('{cuantas}', 0, { prendas: [INV[0], INV[1]] }) === '2', 'rango de precios y número de prendas');
ok(D.resolver('{desconocido} hola', 0, c0) === '{desconocido} hola', 'llaves que no son campos se dejan como están');
INV[0].precio_venta = 990;
ok(D.resolver('{precio}', 0, c0) === '$990', 'si cambias el precio en el inventario, el diseño se actualiza');
const cl = { texto: 'Solo {precio}', prenda: 0 }; D.desligar(cl, c0);
ok(cl.texto === 'Solo $990' && !D.tieneCampos(cl.texto), 'desligar escribe el valor y deja el texto fijo');
INV[0].precio_venta = 890;

grupo('Capas: alinear, repartir, ordenar, duplicar');
const d1 = D.nuevo();
const a = D.agregar(d1, { tipo: 'forma', x: 10, y: 10, w: 100, h: 100 }), b = D.agregar(d1, { tipo: 'forma', x: 300, y: 50, w: 50, h: 50 }), c = D.agregar(d1, { tipo: 'forma', x: 900, y: 500, w: 80, h: 80 });
D.alinear(d1, [a.id], 'centro'); ok(D.buscar(d1, a.id).x === 490, 'una capa sola se centra en el lienzo');
D.alinear(d1, [a.id, b.id], 'arriba'); ok(D.buscar(d1, a.id).y === 10 && D.buscar(d1, b.id).y === 10, 'varias se alinean entre ellas');
D.buscar(d1, a.id).x = 0; D.distribuir(d1, [a.id, b.id, c.id], 'h');
const xs = [a, b, c].map(k => D.buscar(d1, k.id)).sort((p, q) => p.x - q.x);
ok(Math.abs((xs[1].x - (xs[0].x + xs[0].w)) - (xs[2].x - (xs[1].x + xs[1].w))) <= 1, 'repartir deja el mismo espacio entre capas');
D.ordenar(d1, a.id, 'arriba'); ok(D.actual(d1).capas.at(-1).id === a.id, 'traer al frente');
D.ordenar(d1, a.id, 'abajo'); ok(D.actual(d1).capas[0].id === a.id, 'mandar al fondo');
D.buscar(d1, b.id).bloqueada = true; D.quitar(d1, [b.id]); ok(!!D.buscar(d1, b.id), 'una capa bloqueada no se borra');
const dup = D.duplicar(d1, [c.id]); ok(dup.length === 1 && D.buscar(d1, dup[0]).x === D.buscar(d1, c.id).x + 24, 'duplicar la pone corrida');
const dd = D.nuevo(); for (let i = 0; i < D.MAX_CAPAS; i++) D.agregar(dd, { tipo: 'forma' });
ok(lanza(() => D.agregar(dd, { tipo: 'forma' }), /hasta/), 'pasar el tope de capas avisa');

// ── 4. Plantillas ─────────────────────────────────────────────
grupo('Plantillas de venta');
ok(PL.PLANTILLAS.length === 8, 'son 8 plantillas: ' + PL.PLANTILLAS.map(p => p.id).join(', '));
const estado = id => PL.estado(PL.porId(id), INV);
ok(estado('nuevo').ok && estado('rejilla').ok && estado('unica').ok && estado('detalle').ok && estado('dropya').ok, 'las de prendas disponibles se pueden usar');
ok(estado('precio').ok && PL.elegibles(PL.porId('precio'), INV).map(p => p.id).join() === '2', '"Precio especial" solo con prendas que bajaron de precio');
ok(estado('apartada').ok && PL.elegibles(PL.porId('apartada'), INV).map(p => p.id).join() === '3', '"Apartada" solo con prendas apartadas');
ok(estado('drop').ok && estado('drop').drop.id === 'dr1', '"Drop" usa el próximo drop con fecha');
ok(!PL.elegibles(PL.porId('nuevo'), INV).some(p => p.vendido || p.oculto || p.apartada || !p.imagenes.length), 'nunca ofrece prendas vendidas, ocultas, apartadas o sin foto');
const conDrop = PL.elegibles(PL.porId('drop'), INV, DROPS[0]).map(p => p.id);
ok(conDrop.includes(7) && conDrop.includes(1) && conDrop.length === 2, 'en "Drop" salen las prendas del drop (aunque aún estén ocultas)');
const sinRebaja = INV.map(p => ({ ...p, precioAnterior: null, apartada: false }));
ok(!PL.estado(PL.porId('precio'), sinRebaja).ok && /precio anterior/.test(PL.estado(PL.porId('precio'), sinRebaja).motivo), 'sin rebajas guardadas, "Precio especial" explica por qué no está');
ok(!PL.estado(PL.porId('apartada'), sinRebaja).ok, 'sin apartadas, "Apartada" no está');
const dropsAntes = DROPS; DROPS = [];
ok(!estado('drop').ok && /Drops/.test(estado('drop').motivo), 'sin drop programado, "Drop" dice dónde crearlo');
DROPS = dropsAntes;
ok(lanza(() => PL.crear('rejilla', { prendas: [INV[0]] }), /al menos 2/), 'la rejilla pide 2 prendas o más');

const dentro = (L, c) => c.x >= -1 && c.y >= -1 && c.x + c.w <= L.w + 1 && c.y + c.h <= L.h + 1;
let todoDentro = true, zonas = true, total = 0, pesoMax = 0;
for (const pl of PL.PLANTILLAS) {
  const st = PL.estado(pl, INV);
  const lista = PL.elegibles(pl, INV, st.drop);
  for (const v of ['oscura', 'crema', 'acento']) {
    const d = PL.crear(pl.id, { prendas: lista.slice(0, pl.max), variante: v, drop: st.drop, acento: '#6b4a35', formatos: ['4:5', '9:16', '1:1', 'libre'], libre: { w: 1200, h: 628 } });
    pesoMax = Math.max(pesoMax, JSON.stringify(d).length);
    for (const [f, L] of Object.entries(d.lienzos)) {
      total++;
      for (const c of L.capas) if (!dentro(L, c)) { todoDentro = false; console.log('   fuera:', pl.id, f, c.rol); }
      if (f === '9:16') for (const c of L.capas) if (['nombre', 'precio', 'cta', 'titulo', 'pie', 'datos'].includes(c.rol) && (c.y < L.h * 0.12 - 1 || c.y + c.h > L.h * 0.83 + 1)) { zonas = false; console.log('   zona:', pl.id, c.rol); }
    }
  }
}
ok(total === 8 * 3 * 4, `${total} lienzos armados (8 plantillas × 3 estilos × 4 formatos)`);
ok(todoDentro, 'todas las capas quedan dentro del lienzo, en todos los formatos');
ok(zonas, 'en 9:16 nombre, precio, botón y contacto quedan fuera de las zonas que tapa Instagram');
ok(pesoMax < 40000, `un diseño con 4 formatos pesa ${Math.round(pesoMax / 1024)} KB (el servidor acepta 150 KB)`);
const dn = PL.crear('nuevo', { prendas: [INV[0]] });
ok(Object.keys(dn.lienzos).join() === '4:5,9:16,1:1', 'por defecto se crean 4:5, 9:16 y 1:1 a la vez');
ok(dn.lienzos['1:1'].capas.find(c => c.rol === 'foto').w < 1080 * 0.6 && dn.lienzos['4:5'].capas.find(c => c.rol === 'foto').w > 900, 'cada formato tiene su acomodo (en 1:1 la foto va a un lado; no se estira)');
ok(['foto', 'etiqueta', 'nombre', 'precio', 'cta', 'pie', 'logo'].every(r => dn.lienzos['4:5'].capas.some(c => c.rol === r)), 'nuevo ingreso: foto, etiqueta, nombre, precio, botón, contacto y logo');
ok(dn.lienzos['4:5'].capas.find(c => c.rol === 'cta').texto === 'Apártala por DM', 'llamado a la acción: "Apártala por DM"');
ok(dn.prendas.join() === '1' && /Nuevo ingreso · Chamarra/.test(dn.nombre), 'guarda la prenda (solo su id) y un nombre claro');
const dpr = PL.crear('precio', { prendas: [INV[1]] });
ok(dpr.lienzos['4:5'].capas.find(c => c.rol === 'antes').tachado === true, 'precio especial: el precio antes va tachado');
const dap = PL.crear('apartada', { prendas: [INV[2]] });
ok(dap.lienzos['4:5'].capas.find(c => c.rol === 'sello').estilo === 'recta', 'apartada: sello recto "Apartada"');
const ddt = PL.crear('detalle', { prendas: [INV[0]] }), ddt1 = PL.crear('detalle', { prendas: [INV[1]] });
ok(ddt.lienzos['4:5'].capas.some(c => c.rol === 'foto2') && !ddt1.lienzos['4:5'].capas.some(c => c.rol === 'foto2'), 'detalle: usa la segunda foto solo si la prenda la tiene');
ok(ddt.lienzos['4:5'].capas.some(c => c.tipo === 'sello' && c.texto === '{sello}'), 'detalle: sello de estado ligado');
const dac = PL.crear('nuevo', { prendas: [INV[0]], variante: 'acento', acento: '#2B3F2A' });
ok(dac.lienzos['4:5'].capas.find(c => c.rol === 'cta').fondo === 'prenda' && dac.lienzos['4:5'].capas.find(c => c.rol === 'cta').color === K.textoSobre('#2B3F2A'), 'estilo "color de la prenda": el acento va solo en el botón, con texto legible');

grupo('Cambiar en todos los formatos y reacomodar');
const dp = PL.crear('nuevo', { prendas: [INV[0]] });
const nom = D.actual(dp).capas.find(c => c.rol === 'nombre'); nom.texto = '{nombre} edición especial';
ok(D.propagar(dp, nom) === 2 && dp.lienzos['9:16'].capas.find(c => c.rol === 'nombre').texto === '{nombre} edición especial', 'un texto cambiado se copia a los otros formatos');
dp.lienzos['1:1'].capas.find(c => c.rol === 'nombre').x = 5;
PL.rearmar(dp, '1:1', { prendas: [INV[0]] });
const n11 = dp.lienzos['1:1'].capas.find(c => c.rol === 'nombre');
ok(n11.x > 500 && n11.texto === '{nombre} edición especial', 'restablecer acomodo vuelve a la plantilla y conserva tus textos');
PL.rearmar(dp, 'libre1', { w: 1200, h: 628, prendas: [INV[0]] });
ok(dp.lienzos.libre1.w === 1200 && dp.lienzos.libre1.capas.every(c => dentro(dp.lienzos.libre1, c)), 'medida libre (1200 × 628) con todo dentro');
ok(D.normalizar(dp).lienzos.libre1, 'la medida libre se guarda');
const libreDoc = D.nuevo(); D.agregar(libreDoc, { tipo: 'forma', x: 0, y: 0, w: 1080, h: 1350 });
PL.rearmar(libreDoc, '1:1', {});
const fz = libreDoc.lienzos['1:1'].capas[0];
ok(Math.abs(fz.w / fz.h - 1080 / 1350) < 0.01, 'un diseño sin plantilla se pasa a otro formato sin estirar');

grupo('Avisos del diseño');
const dv = PL.crear('nuevo', { prendas: [INV[0]] });
INV[0].vendido = true;
ok(D.avisos(dv).some(t => /ya se vendió/.test(t)), 'avisa si la prenda ya se vendió');
INV[0].vendido = false; dv.prendas = ['999'];
ok(D.avisos(dv).some(t => /ya no está/.test(t)), 'avisa si la prenda ya no está en el inventario');

// ── 5. Motor ──────────────────────────────────────────────────
grupo('Motor de dibujo y ZIP');
const llamadas = [];
const falso = new Proxy({}, { get: (o, k) => k in o ? o[k] : (typeof k === 'string' && /^(draw|fill|stroke|save|restore|translate|rotate|scale|set|begin|move|line|arc|close|clip|rect|round|ellipse|measure)/.test(k) ? (...x) => { llamadas.push(k); return k === 'measureText' ? { width: String(x[0]).length * 10 } : undefined; } : undefined), set: (o, k, v) => { o[k] = v; return true; } });
const dm = PL.crear('unica', { prendas: [INV[0]] });
D.agregar(dm, { tipo: 'forma', figura: 'circulo' }); D.agregar(dm, { tipo: 'badge', texto: '{precio}' });
const est = MO.dibujar(falso, D.actual(dm), { prendas: [INV[0]], kit: K.kit() }, { editor: true });
ok(Object.values(est).filter(e => e === 'cargando').length >= 1, 'una foto que no ha cargado se marca "cargando" (no se da por buena)');
ok(['fillText', 'fillRect', 'ellipse', 'arc'].every(k => llamadas.includes(k)), 'dibuja textos, formas, círculos y sellos');
ok(est[D.actual(dm).capas.find(c => c.tipo === 'logo').id] === 'cargando', 'el logo se espera a que cargue');
ok(MO.urlDeFoto({ prenda: 0, i: 5 }, { prendas: [INV[0]] }).includes('/b.jpg') === false && MO.urlDeFoto({ prenda: 0, i: 1 }, { prendas: [INV[0]] }).includes('/b.jpg'), 'cada capa usa la foto elegida de la prenda');
ok(MO.urlDeFoto({ prenda: 0, i: 0 }, { prendas: [INV[0]] }).includes('c_limit,w_2160'), 'pide la foto grande a Cloudinary (sin cambiarle colores)');
ok(MO.crc32(new TextEncoder().encode('123456789')) === 0xCBF43926, 'CRC32 correcto');
const zb = await MO.zip([{ nombre: 'a.txt', blob: new Blob(['hola']) }, { nombre: 'carpeta/b.txt', blob: new Blob(['mundo mundo']) }]);
const zbuf = Buffer.from(await zb.arrayBuffer());
fs.mkdirSync(new URL('./.tmp/zip/', import.meta.url), { recursive: true });
const zruta = new URL('./.tmp/zip/prueba.zip', import.meta.url);
fs.writeFileSync(zruta, zbuf);
const { spawnSync } = await import('child_process');
const un = spawnSync('python3', ['-c', 'import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip()); print(",".join(z.namelist())); print(z.read("carpeta/b.txt").decode())', new URL(zruta).pathname], { encoding: 'utf8' });
ok(un.status === 0 && un.stdout.trim() === 'None\na.txt,carpeta/b.txt\nmundo mundo', 'el ZIP se abre bien y sus archivos están completos');

// ── 6. Servidor ───────────────────────────────────────────────
const mk = () => ({ statusCode: 200, body: undefined, h: {}, status(c) { this.statusCode = c; return this; }, json(j) { this.body = j; return this; },
  send(x) { this.body = x; return this; }, end(x) { if (x !== undefined) this.body = x; return this; }, setHeader(k, v) { this.h[k.toLowerCase()] = v; }, getHeader(k) { return this.h[k.toLowerCase()]; } });
let ipN = 0;
const op = async (o, body = {}, auth = 'Bearer TA', method = 'POST') => { const res = mk(); await acciones({ method, query: { op: o }, body: { ...body }, url: '/api/acciones', headers: { 'x-real-ip': '10.62.' + (ipN++ % 250) + '.1', host: 'stiimpys.store', ...(auth ? { authorization: auth } : {}) } }, res); return { code: res.statusCode, body: res.body }; };
fake.bazares = [{ id: 1, nombre: 'Stiimpys', slug: 'stiimpys', permisos: {}, instagramConfig: {} }, { id: 2, nombre: 'Otro', slug: 'otro', permisos: {}, instagramConfig: {} }];
fake.usuarios = [{ id: 1, username: 'jefa', role: 'admin', bazarId: null, sessionToken: 'TA', password: await hashPassword('x') },
  { id: 2, username: 'otra', role: 'admin', bazarId: 2, sessionToken: 'TB', password: await hashPassword('x') }];
for (const k of ['actividad', 'rate_limits', 'bloqueos', 'sistema', 'igProgramados', 'tiendaConfig', 'drops', 'inventario', 'igReelProyectos']) fake[k] = [];
await getDB();

grupo('Diseños en el servidor');
const ds = PL.crear('rejilla', { prendas: INV.filter(p => !p.vendido && !p.apartada && p.imagenes.length).slice(0, 4), formatos: ['4:5', '9:16', '1:1'] });
let r = await op('ig-reel-proyecto', { tipo: 'diseno', id: ds.id, nombre: ds.nombre, datos: ds });
ok(r.code === 200, 'guardar un diseño (' + r.code + ')');
await op('ig-reel-proyecto', { tipo: 'estudio', id: 'pvideo1234', nombre: 'Video', datos: { v: 2, clips: [] } });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(Array.isArray(r.body.diseno) && r.body.diseno.length === 1 && r.body.estudio.length === 1, 'la lista separa los diseños de los videos');
const vuelta = D.normalizar(r.body.diseno[0]);
ok(JSON.stringify(vuelta.lienzos) === JSON.stringify(ds.lienzos) && vuelta.prendas.join() === ds.prendas.join(), 'el diseño vuelve igual (capas y prendas)');
ok(!JSON.stringify(fake.igReelProyectos).includes('data:image'), 'en la base no hay imágenes: solo capas');
r = await op('ig-reel-proyectos', {}, 'Bearer TB', 'GET');
ok(r.body.diseno.length === 0, 'otro bazar no ve los diseños');
r = await op('ig-reel-proyecto', { tipo: 'diseno', id: 'dgrande123', nombre: 'x', datos: { relleno: Array.from({ length: 100 }, () => 'z'.repeat(1999)) } });
ok(r.code === 413, 'el límite de 150 KB aplica (' + r.code + ')');
const muchas = D.nuevo(); for (let i = 0; i < D.MAX_CAPAS; i++) D.agregar(muchas, { tipo: 'forma' });
r = await op('ig-reel-proyecto', { tipo: 'diseno', id: muchas.id, nombre: 'Muchas', datos: muchas });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.body.diseno.find(x => x.id === muchas.id).lienzos['4:5'].capas.length === D.MAX_CAPAS, 'un diseño con ' + D.MAX_CAPAS + ' capas se guarda completo');
r = await op('ig-reel-proyecto-borrar', { id: ds.id });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(!r.body.diseno.some(x => x.id === ds.id), 'borrar un diseño');

// ── 7. Paquetes ───────────────────────────────────────────────
grupo('Paquetes');
const paq = JSON.parse(leerF('herramientas/paquetes.json'));
const disenoJs = ['js/estudio/marca.js', 'js/estudio/disenomodelo.js', 'js/estudio/disenomotor.js', 'js/estudio/disenoplantillas.js', 'js/estudio/disenoui.js'];
ok(JSON.stringify(paq['js/dist/creativodiseno.js']) === JSON.stringify(disenoJs), 'el Modo Diseño es su propio paquete (js/dist/creativodiseno.js)');
ok(!paq['js/dist/admin.js'].some(f => disenoJs.includes(f)) && !paq['js/dist/creativo.js'].some(f => disenoJs.includes(f)), 'no pesa al entrar al panel ni al abrir el editor de video');
ok(paq['css/dist/creativo.css'].includes('css/estudio/diseno.css'), 'sus estilos van con los del Creative Studio');
ok(/"diseno":"js\/dist\/creativodiseno\.js\?v=[a-f0-9]+"/.test(leerF('admin.html')), 'admin.html sabe dónde está el paquete');
ok(paq['js/dist/admin.js'].includes('js/vendor/qrcode.js'), 'el QR usa js/vendor/qrcode.js que ya carga el panel (sin dependencias nuevas)');
const codigo = disenoJs.map(leerF).join('\n');
ok(!/openai|anthropic|gemini|api\.remove\.bg|fetch\(['"]https?:/i.test(codigo), 'no llama a servicios de IA ni externos');
ok(!/\bIA\b.*(analiza|detecta)|inteligencia artificial/i.test(codigo), 'no dice que hay análisis con IA');
ok(/csAbrir\(\{ modo: 'diseno' \}\)/.test(leerF('admin.html')) && /csCargarDiseno/.test(leerF('js/panel/estudiolanzador.js')), 'se abre desde el menú del panel y desde el Creative Studio');
ok(fs.existsSync(raiz('estudio.html')) && fs.existsSync(raiz('js/panel/estudio.js')), 'el Estudio de posts anterior sigue disponible');
