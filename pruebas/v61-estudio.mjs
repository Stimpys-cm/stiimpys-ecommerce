// Pruebas v61: STMPYS Creative Studio (Fase 1).
// - Modelo multipista: pistas, clips sin encimarse, mover, recortar por los dos lados, dividir,
//   duplicar, borrar (con y sin cerrar hueco), pistas bloqueadas, imán, marcas de entrada y salida,
//   formato, deshacer y rehacer.
// - Datos de afuera (proyecto importado o del servidor): se limpian y se ponen topes.
// - Motor: fundidos, orden de capas (de abajo hacia arriba) y tiempo dentro del archivo.
// - Servidor: proyectos tipo 'estudio' separados de los del Modo rápido, por bazar, con cientos de
//   clips (sin el tope de 60 de la v60) y el mismo límite de tamaño.
// - Paquetes: el editor se carga aparte (no pesa al entrar al panel), el worker tiene lo que necesita
//   y nada llama a servicios externos ni de IA.
process.env.SESSION_SECRET = 'secreto-de-prueba-v61';
for (const k of ['MULTI_BAZAR', 'BAZAR_PRINCIPAL', 'IG_STIIMPYS_MODO', 'IG_STIIMPYS_USER_ID', 'IG_STIIMPYS_TOKEN']) delete process.env[k];
import fs from 'fs';
import vm from 'vm';
const raiz = f => new URL('../' + f, import.meta.url);
const leerF = f => fs.readFileSync(raiz(f), 'utf8');
const { fake, getDB } = await import('./.tmp/api/_lib/db.js');
const acciones = (await import('./.tmp/api/acciones.js')).default;
const { hashPassword } = await import('./.tmp/api/_lib/password.js');

const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const grupo = t => console.log('\n── ' + t);
const lanza = (fn, re) => { try { fn(); return false; } catch (e) { return !!e.usuario && (!re || re.test(e.message)); } };

const ctx = { self: {}, console, Math, JSON, Date, Number, String, Object, Array, Set, Map, Error, Infinity };
vm.createContext(ctx);
vm.runInContext(leerF('js/estudio/estudiomodelo.js') + ';' + leerF('js/estudio/estudiomotor.js') + ';this.CsModelo=CsModelo;this.CsMotor=CsMotor;', ctx);
const M = ctx.CsModelo, Mo = ctx.CsMotor;

// ── 1. Proyecto nuevo ────────────────────────────────────────
grupo('Proyecto nuevo');
let P = M.nuevoProyecto({ nombre: 'Drop', formato: 'reels', fps: 30 });
ok(P.v === 2 && P.tipo === 'estudio' && P.w === 1080 && P.h === 1920, 'formato Reels 1080×1920');
ok(P.pistas.length === 3 && P.pistas.filter(k => k.tipo === 'visual').length === 2 && P.pistas[2].tipo === 'audio', 'empieza con 2 pistas visuales y 1 de audio');
ok(M.duracion(P) === 0 && P.clips.length === 0, 'vacío: dura 0');
ok(JSON.stringify(M.FPS) === '[24,25,30,50,60]', 'cuadros por segundo: 24, 25, 30, 50 y 60');
ok(Object.keys(M.FORMATOS).join() === 'reels,feed,cuadrado,horizontal', 'formatos: Reels, Feed 4:5, cuadrado y horizontal');

// ── 2. Medios ────────────────────────────────────────────────
grupo('Archivos del proyecto');
const foto = M.agregarMedio(P, { tipo: 'imagen', origen: 'inventario', url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg', prendaId: 3, nombre: 'Chamarra' });
ok(foto && foto.id, 'una foto del inventario (Cloudinary) entra');
ok(M.agregarMedio(P, { tipo: 'imagen', origen: 'inventario', url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg', prendaId: 3 }).id === foto.id, 'la misma foto no se repite');
ok(lanza(() => M.agregarMedio(P, { tipo: 'imagen', origen: 'nube', url: 'https://otro-sitio.com/x.jpg' })), 'una dirección que no es de Cloudinary se rechaza');
ok(lanza(() => M.agregarMedio(P, { tipo: 'imagen', origen: 'nube', url: 'javascript:alert(1)' })), 'javascript: se rechaza');
const vid = M.agregarMedio(P, { tipo: 'video', origen: 'local', localId: 'arch1234', nombre: 'toma.mp4', dur: 8, w: 1920, h: 1080 });
const son = M.agregarMedio(P, { tipo: 'audio', origen: 'biblioteca', pistaId: 'stmp-lofi', nombre: 'Lofi', dur: 64 });
ok(vid && son && P.medios.length === 3, 'video local y música de la biblioteca');

// ── 3. Clips ─────────────────────────────────────────────────
grupo('Clips y pistas');
const [kTexto, kVideo, kAudio] = P.pistas.map(k => k.id);
const a = M.agregarClip(P, { tipo: 'imagen', medio: foto.id, dur: 3 }, { pista: kVideo, inicio: 0 });
const b = M.agregarClip(P, { tipo: 'imagen', medio: foto.id, dur: 2 }, { pista: kVideo, inicio: 1 });
ok(a.inicio === 0 && b.inicio === 3, 'un clip no se encima: se acomoda en el hueco más cercano');
const c = M.agregarClip(P, { tipo: 'video', medio: vid.id, entrada: 2 }, { pista: kVideo });
ok(c.inicio === 5 && c.dur === 6, 'video sin duración: dura lo que queda del archivo (8 − 2 s) y va al final de la pista');
ok(lanza(() => M.agregarClip(P, { tipo: 'video', medio: 'nada' }, { pista: kVideo }), /archivo/), 'un clip sin archivo se rechaza');
const t1 = M.agregarClip(P, { tipo: 'texto', dur: 4, texto: { contenido: 'NUEVOS INGRESOS', fuente: 'Bebas Neue', tam: 170 } }, { pista: kTexto, inicio: 0.5 });
ok(t1.pista === kTexto && t1.texto.fuente === 'Bebas Neue', 'texto en su pista, con su letra');
const mus = M.agregarClip(P, { tipo: 'audio', medio: son.id, dur: 11 }, { pista: kAudio, inicio: 0 });
ok(mus.pista === kAudio, 'la música va en la pista de audio');
ok(lanza(() => M.moverClip(P, mus.id, { pista: kVideo })), 'el audio no puede ir en una pista de video');
ok(lanza(() => M.moverClip(P, a.id, { pista: kAudio })), 'una foto no puede ir en una pista de audio');
ok(M.duracion(P) === 11, 'la duración es la del clip que termina al último (11 s)');
ok(M.visiblesEn(P, 1).map(x => x.id).join() === [a.id, t1.id].join(), 'capas en 1 s: primero la foto (abajo) y luego el texto (arriba)');
ok(Math.abs(M.tiempoMedio(c, 6) - 3) < 1e-9, 'tiempo dentro del archivo: el video empieza en 2 s, a 1 s del clip va en 3 s');

grupo('Mover, recortar, dividir, duplicar, borrar');
M.moverClip(P, b.id, { inicio: 20 });
ok(b.inicio === 20, 'mover a un lugar libre');
M.moverClip(P, b.id, { inicio: 4 });
ok(b.inicio === 3 || b.inicio === 11, `mover encima de otro: se acomoda al hueco más cercano (${b.inicio})`);
M.moverClip(P, b.id, { inicio: 3 });
// recortar el inicio de un video adelanta la entrada del archivo
M.recortar(P, c.id, 'ini', 6);
ok(c.inicio === 6 && c.entrada === 3 && c.dur === 5, 'recortar el inicio: el video empieza más adelante del archivo');
M.recortar(P, c.id, 'ini', 0);
ok(c.inicio === 5 && c.entrada === 2, 'recortar hacia atrás no pisa al clip anterior');
M.recortar(P, c.id, 'fin', 99);
ok(c.dur === 6, 'recortar el final no pasa del largo del archivo');
M.recortar(P, a.id, 'fin', 0);
ok(a.dur === M.MIN_DUR, 'un clip nunca queda más corto que ' + M.MIN_DUR + ' s');
M.recortar(P, a.id, 'fin', 3);
const antes = P.clips.length;
const dv = M.dividir(P, c.id, 8);
ok(dv && c.dur === 3 && dv.inicio === 8 && dv.entrada === 5 && P.clips.length === antes + 1, 'dividir un video: la segunda parte sigue en el mismo punto del archivo');
ok(M.dividir(P, c.id, 5.05) === null, 'no se divide pegado al borde');
const n0 = P.clips.length;
const nuevos = M.dividirEn(P, 2, []);
ok(nuevos.length === 3 && P.clips.length === n0 + 3, 'dividir con el cabezal corta todo lo que cruza (foto, texto y música)');
const du = M.duplicar(P, t1.id);
ok(du && du.inicio >= M.fin(t1) && du.texto.contenido === t1.texto.contenido, 'duplicar pone la copia después');
const finAntes = M.fin(dv);
M.borrar(P, [c.id], { cerrar: true });
ok(!M.clip(P, c.id) && M.fin(dv) === finAntes - 3, 'borrar y cerrar hueco recorre lo que sigue en esa pista');
M.borrar(P, [du.id]);
ok(!M.clip(P, du.id), 'borrar');

grupo('Pistas');
M.ajustarPista(P, kVideo, { bloqueada: true });
ok(lanza(() => M.moverClip(P, a.id, { inicio: 30 }), /bloqueada/), 'pista bloqueada: no se mueve');
ok(lanza(() => M.borrar(P, [a.id]), /bloqueada/), 'pista bloqueada: no se borra');
ok(M.dividirEn(P, 1.5, []).every(x => x.pista !== kVideo), 'pista bloqueada: el cabezal no la corta');
M.ajustarPista(P, kVideo, { bloqueada: false });
const kNueva = M.agregarPista(P, 'visual');
ok(P.pistas[0].id === kNueva.id, 'una pista de video nueva va arriba');
M.moverPista(P, kNueva.id, 1);
ok(P.pistas[1].id === kNueva.id, 'reordenar pistas');
M.ajustarPista(P, kNueva.id, { oculta: true });
const ocultoMovido = M.agregarClip(P, { tipo: 'color', color: '#ff0000', dur: 2 }, { pista: kNueva.id, inicio: 0 });
ok(!M.visiblesEn(P, 1).some(x => x.id === ocultoMovido.id), 'pista oculta: no se ve');
M.quitarPista(P, kNueva.id);
ok(!M.pista(P, kNueva.id) && !M.clip(P, ocultoMovido.id), 'quitar pista quita sus clips');
ok(lanza(() => M.quitarPista(P, kAudio), /al menos una/), 'debe quedar al menos una pista de audio');
let topeOk = false; try { for (let i = 0; i < 20; i++) M.agregarPista(P, 'visual'); } catch (e) { topeOk = e.usuario && P.pistas.length === M.MAX_PISTAS; }
ok(topeOk, 'máximo ' + M.MAX_PISTAS + ' pistas');
P.pistas = P.pistas.filter(k => [kTexto, kVideo, kAudio].includes(k.id));

grupo('Imán, marcas y formato');
const pts = M.puntosIman(P, [], [7.25]);
ok(pts.includes(0) && pts.includes(7.25) && pts.includes(M.fin(a)), 'puntos del imán: inicio, bordes de los clips y cabezal');
ok(M.iman(2.97, pts, 0.1) === 3, 'el imán pega a 3 s desde 2.97');
ok(M.iman(2.5, [0, 10], 0.1) === null, 'lejos de todo: no pega');
M.marcar(P, 'entrada', 2); M.marcar(P, 'salida', 6);
ok(JSON.stringify(M.rango(P, true)) === '{"desde":2,"hasta":6}' && M.rango(P, false).desde === 0, 'exportar entre marcas o todo');
M.marcar(P, 'salida', 1);
ok(P.marcas.entrada === null && P.marcas.salida === 1, 'una salida antes de la entrada quita la entrada');
M.cambiarFormato(P, 'horizontal');
ok(P.w === 1920 && P.h === 1080, 'cambiar a horizontal');
M.cambiarFormato(P, 'nada');
ok(P.formato === 'horizontal', 'un formato desconocido no cambia nada');
ok(M.reloj(61.5, 30) === '01:01:15', 'código de tiempo mm:ss:cuadros');

grupo('Deshacer y rehacer');
const H = new M.Historial(5);
let Q = M.nuevoProyecto();
H.guardar(Q, 'Agregar'); M.agregarClip(Q, { tipo: 'color', dur: 2 }, { pista: Q.pistas[1].id });
H.guardar(Q, 'Agregar'); M.agregarClip(Q, { tipo: 'color', dur: 2 }, { pista: Q.pistas[1].id });
let r = H.deshacer(Q); Q = r.P;
ok(Q.clips.length === 1 && r.etiqueta === 'Agregar', 'deshacer');
r = H.rehacer(Q); Q = r.P;
ok(Q.clips.length === 2, 'rehacer');
H.guardar(Q, 'x'); ok(!H.puedeRehacer, 'un cambio nuevo borra lo que había para rehacer');
for (let i = 0; i < 9; i++) { H.guardar(Q, 'n' + i); Q.nombre = 'n' + i; }
ok(H.atras.length === 5, 'el historial tiene tope');
H.guardar(Q, 'igual'); H.guardar(Q, 'igual');
ok(H.atras.filter(x => x.etiqueta === 'igual').length <= 1, 'dos fotos iguales seguidas no se repiten');

// ── 4. Datos de afuera ───────────────────────────────────────
grupo('Proyecto importado o dañado');
const malo = {
  v: 2, tipo: 'estudio', id: '<script>', nombre: 'x'.repeat(500), formato: 'cine', fps: 1000, fondo: 'red;background:url(x)', maestro: 99,
  pistas: [{ id: 'kuno1', tipo: 'visual', nombre: 'V' }, { id: 'kdos2', tipo: 'audio', nombre: 'A' }, ...Array.from({ length: 40 }, (_, i) => ({ id: 'kx' + i + 'aa', tipo: 'visual' }))],
  medios: [{ id: 'mbien1', tipo: 'imagen', origen: 'nube', url: 'https://res.cloudinary.com/d/image/upload/a.jpg' }, { id: 'mmal11', tipo: 'imagen', url: 'http://malo.com/a.jpg' }],
  clips: [
    { id: 'cbien1', pista: 'kuno1', tipo: 'imagen', medio: 'mbien1', inicio: -5, dur: 1e9, t: { escala: 1e6, opacidad: 7 } },
    { id: 'cmal11', pista: 'kuno1', tipo: 'imagen', medio: 'mmal11', inicio: 0, dur: 2 },
    { id: 'cmal22', pista: 'kuno1', tipo: 'bomba', inicio: 0, dur: 2 },
    { id: 'cmal33', pista: 'knada', tipo: 'texto', inicio: 0, dur: 2 },
    { id: 'ctex11', pista: 'kuno1', tipo: 'texto', inicio: 3, dur: 2, texto: { contenido: 'y'.repeat(9000), fuente: 'Comic Sans', color: 'javascript:1', tam: -4 } },
  ],
};
const N = M.normalizar(malo);
ok(/^[a-z][a-z0-9]+$/i.test(N.id) && N.nombre.length <= 80, 'id y nombre limpios');
ok(N.formato === 'reels' && M.FPS.includes(N.fps) && /^#[0-9a-f]{6}$/.test(N.fondo) && N.maestro <= 2, 'formato, fps, color y volumen dentro de lo permitido');
ok(N.pistas.length <= M.MAX_PISTAS, 'tope de pistas');
ok(N.medios.length === 1, 'el archivo con dirección de afuera se descarta');
ok(N.clips.length === 2 && N.clips.every(x => ['cbien1', 'ctex11'].includes(x.id)), 'se descartan clips sin archivo válido, de tipo raro o de pista que no existe');
const cb = N.clips.find(x => x.id === 'cbien1'), ct = N.clips.find(x => x.id === 'ctex11');
ok(cb.inicio >= 0 && cb.dur <= M.MAX_DUR && cb.t.escala <= 20 && cb.t.opacidad <= 1, 'tiempos, escala y opacidad con tope');
ok(ct.texto.contenido.length <= 2000 && ct.texto.fuente in M.FUENTES && /^#[0-9a-f]{6}$/.test(ct.texto.color) && ct.texto.tam >= 8, 'texto con tope, letra conocida y color válido');
ok(M.normalizar(JSON.parse(JSON.stringify(N))).clips.length === 2, 'normalizar dos veces da lo mismo');
ok(lanza(() => M.normalizar({ v: 1, escenas: [] })) || (() => { try { M.normalizar({ v: 1, escenas: [] }); return false; } catch { return true; } })(), 'un proyecto del Modo rápido (v1) no se abre como si fuera del editor');

// ── 5. Motor ─────────────────────────────────────────────────
grupo('Motor de dibujo');
const cf = { inicio: 2, dur: 4, t: { opacidad: 1 }, fundido: { entrada: 1, salida: 2 } };
ok(Mo.opacidadEn(cf, 2) === 0 && Mo.opacidadEn(cf, 2.5) === 0.5 && Mo.opacidadEn(cf, 4) === 1 && Mo.opacidadEn(cf, 5) === 0.5, 'fundido de entrada y de salida');
const Pm = M.nuevoProyecto();
const cc = M.agregarClip(Pm, { tipo: 'imagen', medio: M.agregarMedio(Pm, { tipo: 'imagen', origen: 'nube', url: 'https://res.cloudinary.com/d/image/upload/b.jpg' }).id, dur: 2, t: { ajuste: 'contener' } }, { pista: Pm.pistas[1].id });
let caja = Mo.caja(Pm, cc, 1080, 1440);
ok(caja.w === 1080 && caja.h === 1440, 'foto 3:4 "completa" en Reels: todo el ancho, sin recortar');
cc.t.ajuste = 'cubrir'; caja = Mo.caja(Pm, cc, 1080, 1440);
ok(Math.round(caja.h) === 1920 && caja.w > 1080, '"llenar pantalla": cubre el alto');
// dibujar con un lienzo de mentira: se llaman drawImage y fillText en orden
const llamadas = [];
const falso = new Proxy({}, { get: (o, k) => k in o ? o[k] : (typeof k === 'string' && /^(draw|fill|stroke|save|restore|translate|rotate|scale|set|begin|move|line|arc|close|clip|rect|round|quadratic|bezier)/.test(k) ? (...x) => llamadas.push(k) : k === 'measureText' ? s => ({ width: String(s).length * 10 }) : undefined), set: (o, k, v) => { o[k] = v; return true; } });
M.agregarClip(Pm, { tipo: 'texto', dur: 2, texto: { contenido: 'HOLA' } }, { pista: Pm.pistas[0].id, inicio: 0 });
cc.t.ajuste = 'contener';
Mo.dibujar(falso, Pm, 1, { fuente: () => ({ img: {}, w: 1080, h: 1440 }) }, { escala: 0.5 });
ok(llamadas.includes('drawImage') && llamadas.includes('fillText') && llamadas.indexOf('drawImage') < llamadas.lastIndexOf('fillText'), 'dibuja la foto y encima el texto');

// ── 6. Servidor ──────────────────────────────────────────────
const mk = () => ({ statusCode: 200, body: undefined, h: {}, status(c) { this.statusCode = c; return this; }, json(j) { this.body = j; return this; },
  send(x) { this.body = x; return this; }, end(x) { if (x !== undefined) this.body = x; return this; }, setHeader(k, v) { this.h[k.toLowerCase()] = v; }, getHeader(k) { return this.h[k.toLowerCase()]; } });
let ipN = 0;
const op = async (o, body = {}, auth = 'Bearer TA', method = 'POST') => { const res = mk(); await acciones({ method, query: { op: o }, body: { ...body }, url: '/api/acciones', headers: { 'x-real-ip': '10.61.' + (ipN++ % 250) + '.1', host: 'stiimpys.store', ...(auth ? { authorization: auth } : {}) } }, res); return { code: res.statusCode, body: res.body }; };
fake.bazares = [{ id: 1, nombre: 'Stiimpys', slug: 'stiimpys', permisos: {}, instagramConfig: {} }, { id: 2, nombre: 'Otro', slug: 'otro', permisos: {}, instagramConfig: {} }];
fake.usuarios = [{ id: 1, username: 'jefa', role: 'admin', bazarId: null, sessionToken: 'TA', password: await hashPassword('x') },
  { id: 2, username: 'otra', role: 'admin', bazarId: 2, sessionToken: 'TB', password: await hashPassword('x') }];
for (const k of ['actividad', 'rate_limits', 'bloqueos', 'sistema', 'igProgramados', 'tiendaConfig', 'drops', 'inventario', 'igReelProyectos']) fake[k] = [];
await getDB();

grupo('Proyectos del editor en el servidor');
const grande = M.nuevoProyecto({ nombre: 'Largo' });
const fm = M.agregarMedio(grande, { tipo: 'imagen', origen: 'nube', url: 'https://res.cloudinary.com/d/image/upload/c.jpg' });
for (let i = 0; i < 150; i++) M.agregarClip(grande, { tipo: 'imagen', medio: fm.id, dur: 1 }, { pista: grande.pistas[1].id });
r = await op('ig-reel-proyecto', { tipo: 'estudio', id: grande.id, nombre: grande.nombre, datos: grande });
ok(r.code === 200, 'guardar un proyecto del editor (' + r.code + ')');
r = await op('ig-reel-proyecto', { id: 'pviejo1234', nombre: 'Modo rápido', datos: { v: 1, escenas: [] } });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(Array.isArray(r.body.estudio) && r.body.estudio.length === 1 && r.body.proyectos.length === 1, 'la lista separa los del editor (estudio) de los del Modo rápido');
ok(r.body.estudio[0].clips.length === 150, 'se conservan los 150 clips (el tope de 60 de la v60 no aplica al editor)');
ok(r.body.estudio[0].v === 2 && r.body.estudio[0].id === grande.id && r.body.estudio[0].nombre === 'Largo', 'vuelve con su id, nombre y versión');
r = await op('ig-reel-proyecto', { id: 'pviejo2345', nombre: 'Modo rápido', datos: { v: 1, escenas: Array.from({ length: 100 }, (_, i) => ({ i })) } });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.body.proyectos.find(p => p.id === 'pviejo2345').escenas.length === 60, 'el Modo rápido sigue con su tope de 60 escenas, como en la v60');
r = await op('ig-reel-proyectos', {}, 'Bearer TB', 'GET');
ok(r.body.estudio.length === 0, 'otro bazar no ve los proyectos del editor');
r = await op('ig-reel-proyecto', { tipo: 'estudio', id: grande.id, nombre: 'Robado', datos: grande }, 'Bearer TB');
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.body.estudio[0].nombre === 'Largo', 'ni lo puede pisar');
r = await op('ig-reel-proyecto', { tipo: 'estudio', id: 'penorme123', nombre: 'x', datos: { clips: [{ texto: 'z'.repeat(1999) }], relleno: Array.from({ length: 100 }, () => 'z'.repeat(1999)) } });
ok(r.code === 413, 'el límite de tamaño sigue (' + r.code + ')');
r = await op('ig-reel-proyecto', { tipo: 'estudio', id: 'praro12345', nombre: 'x', datos: { '$where': 1, a: { 'b.c': 1, ok: true } } });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
const raro = r.body.estudio.find(p => p.id === 'praro12345');
ok(raro && !('$where' in raro) && raro.a.ok === true && !('b.c' in raro.a), 'llaves raras de MongoDB se quitan');
r = await op('ig-reel-proyecto-borrar', { id: grande.id });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(!r.body.estudio.some(p => p.id === grande.id), 'borrar');
ok(fake.igReelProyectos.every(d => !/blob:|data:video|\.mp4"/.test(JSON.stringify(d))), 'en la base no hay videos: solo la edición');

// ── 7. Paquetes y reglas ─────────────────────────────────────
grupo('Paquetes, carga diferida y reglas');
const paq = JSON.parse(leerF('herramientas/paquetes.json'));
ok(!paq['js/dist/admin.js'].some(f => f.startsWith('js/estudio/')), 'el editor NO va en el paquete del panel (se carga solo al abrirlo)');
ok(paq['js/dist/admin.js'].includes('js/panel/estudiolanzador.js'), 'el panel solo lleva el lanzador');
ok(paq['js/dist/creativo.js'].at(-1) === 'js/estudio/estudioui.js' && paq['js/dist/creativo.js'][0] === 'js/estudio/estudiomodelo.js', 'paquete del editor: modelo primero, interfaz al final');
ok(JSON.stringify(paq['js/dist/creativoworker.js']) === JSON.stringify(['js/estudio/estudiomodelo.js', 'js/estudio/estudiomotor.js', 'js/panel/ig-mp4.js', 'js/vendor/mp4box.js', 'js/estudio/estudiovideo.js', 'js/estudio/estudioworker.js']), 'el worker lleva modelo, motor, MP4, lector de video (Fase 2) y su archivo');
const admin = leerF('admin.html');
const cfg = JSON.parse(admin.match(/<script type="application\/json" id="csPaquetes">([^<]+)<\/script>/)?.[1] || '{}');
ok(/^js\/dist\/creativo\.js\?v=[a-f0-9]{10}$/.test(cfg.js) && /^css\/dist\/creativo\.css\?v=/.test(cfg.css) && /^js\/dist\/creativoworker\.js\?v=/.test(cfg.worker), 'admin.html dice dónde está el editor, con versión');
const worker = ['js/estudio/estudiomodelo.js', 'js/estudio/estudiomotor.js', 'js/panel/ig-mp4.js', 'js/estudio/estudiovideo.js', 'js/estudio/estudioworker.js'].map(leerF).join('\n');
ok(!/\bdocument\.|\bwindow\./.test(worker), 'el worker no usa document ni window');
const vercel = JSON.stringify(JSON.parse(leerF('vercel.json')));
ok(!/worker-src/.test(vercel) || /worker-src[^;]*'self'/.test(vercel), "la política de seguridad deja correr el worker del mismo sitio");
const todo = fs.readdirSync(raiz('js/estudio')).map(f => leerF('js/estudio/' + f)).join('\n') + leerF('js/panel/estudiolanzador.js');
ok(!/openai|anthropic|gemini|replicate|api\.[a-z]+\.ai|fetch\(['"]https?:\/\/(?!res\.cloudinary)/i.test(todo), 'el editor no llama a servicios externos ni de IA');
ok(!/\bIA\b|inteligencia artificial/i.test(todo), 'ni dice que use inteligencia artificial');
ok(fs.readdirSync(raiz('js/estudio')).every(f => /^[a-z]+\.js$/.test(f)), 'archivos nuevos sin guiones en el nombre');
ok(/MAX_NUBE = 100/.test(todo) && !/subirANube\([^)]*\)\s*;?\s*\/\/ auto/.test(todo) && (todo.match(/subirANube\(/g) || []).length === 2, 'subir a Cloudinary solo existe como acción manual (una definición y un botón)');
ok(/imagen: 30, video: 600, audio: 80/.test(leerF('js/estudio/estudiomedios.js')), 'tope por tipo de archivo importado');
