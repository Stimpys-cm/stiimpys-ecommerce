// Pruebas v61 · Fase 2 del Creative Studio.
// - Keyframes: curvas lineal, suaves, rebote, Bézier propia y mantener; valor en cualquier momento;
//   poner, cambiar, quitar (sin saltos), mover; al dividir y al recortar la animación sigue pegada
//   al contenido; datos de afuera se limpian; deshacer.
// - Motor: la posición, escala, rotación y opacidad animadas se usan al dibujar; videos girados.
// - Slip y slide: respetan el largo del archivo, los vecinos y la duración mínima.
// - Lectura de video (mp4box.js + WebCodecs): el índice de un MP4 con B-frames y de uno girado.
// - Paquetes: mp4box.js con su licencia, solo dentro del editor.
import fs from 'fs';
import vm from 'vm';
const raiz = f => new URL('../' + f, import.meta.url);
const leerF = f => fs.readFileSync(raiz(f), 'utf8');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const grupo = t => console.log('\n── ' + t);
const cerca = (a, b, e = 1e-3) => Math.abs(a - b) < e;
const lanza = fn => { try { fn(); return false; } catch (e) { return !!e.usuario; } };

const ctx = { self: {}, console, Math, JSON, Date, Number, String, Object, Array, Set, Map, Error, Infinity, Uint8Array, DataView, ArrayBuffer, Float32Array, TextDecoder, TextEncoder, Blob, Promise, setTimeout };
vm.createContext(ctx);
vm.runInContext(['js/estudio/estudiomodelo.js', 'js/estudio/estudiomotor.js', 'js/vendor/mp4box.js', 'js/estudio/estudiovideo.js'].map(leerF).join(';\n') + ';this.CsModelo=CsModelo;this.CsMotor=CsMotor;this.CsVideo=CsVideo;', ctx);
const M = ctx.CsModelo, Mo = ctx.CsMotor, V = ctx.CsVideo;

function proyecto() {
  const P = M.nuevoProyecto({ formato: 'reels', fps: 30 });
  const foto = M.agregarMedio(P, { tipo: 'imagen', origen: 'inventario', url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg', nombre: 'a' });
  const vid = M.agregarMedio(P, { tipo: 'video', origen: 'local', localId: 'arch1234', nombre: 'toma.mp4', dur: 10, w: 1920, h: 1080 });
  const k = P.pistas[1].id;
  const c = M.agregarClip(P, { tipo: 'imagen', medio: foto.id, dur: 4 }, { pista: k, inicio: 0 });
  return { P, foto, vid, k, c };
}

// ── 1. Curvas ────────────────────────────────────────────────
grupo('Curvas');
ok(Object.keys(M.CURVAS).join() === 'lineal,suave,entrada,salida,rebote,bezier,mantener', 'curvas: lineal, suave, arranque suave, frenado suave, rebote, Bézier propia y mantener');
ok(cerca(M.bezier([0, 0, 1, 1], 0.3), 0.3) && cerca(M.bezier([0.42, 0, 0.58, 1], 0.5), 0.5), 'Bézier: la lineal da lo mismo y la suave pasa por la mitad a la mitad');
ok(M.bezier([0.42, 0, 0.58, 1], 0.2) < 0.2 && M.bezier([0.42, 0, 0.58, 1], 0.8) > 0.8, 'la suave arranca y termina despacio');
ok(cerca(M.bezier([0.42, 0, 1, 1], 0), 0) && cerca(M.bezier([0.42, 0, 1, 1], 1), 1), 'empieza en 0 y termina en 1');
let maxR = 0; for (let s = 0; s <= 1; s += 0.01) maxR = Math.max(maxR, M.bezier(M.CURVAS.rebote.b, s));
ok(maxR > 1.05, 'el rebote se pasa del valor final y regresa (' + maxR.toFixed(3) + ')');

// ── 2. Keyframes ─────────────────────────────────────────────
grupo('Keyframes');
let { P, c, k, vid } = proyecto();
ok(!M.animada(c, 'escala') && M.valorEn(c, 'escala', 1) === 1, 'sin keyframes usa el valor fijo');
M.ponerKf(P, c.id, 'escala', 0, 1, 'lineal'); M.ponerKf(P, c.id, 'escala', 2, 3);
ok(M.animada(c, 'escala') && c.kf.escala.length === 2, 'dos keyframes de escala');
ok(cerca(M.valorEn(c, 'escala', 1), 2) && cerca(M.valorEn(c, 'escala', 0.5), 1.5), 'lineal: a la mitad, la mitad');
ok(M.valorEn(c, 'escala', -1) === 1 && M.valorEn(c, 'escala', 3.5) === 3, 'antes del primero y después del último se queda quieto');
ok(c.kf.escala[1].curva === 'lineal', 'la clave nueva hereda la curva de la anterior');
M.curvaKf(P, c.id, 0, 'suave');
ok(M.valorEn(c, 'escala', 0.4) < 1.4 && cerca(M.valorEn(c, 'escala', 1), 2), 'con "suave" arranca despacio y pasa por la mitad a la mitad');
M.curvaKf(P, c.id, 0, 'mantener');
ok(M.valorEn(c, 'escala', 1.99) === 1 && M.valorEn(c, 'escala', 2) === 3, '"mantener" salta de golpe en la siguiente clave');
M.curvaKf(P, c.id, 0, 'bezier', [0.9, -0.5, 0.1, 1.5]);
ok(c.kf.escala[0].curva === 'bezier' && JSON.stringify(c.kf.escala[0].b) === '[0.9,-0.5,0.1,1.5]', 'Bézier propia con sus dos puntos');
M.curvaKf(P, c.id, 0, 'bezier', [5, -9, -3, 9]);
ok(JSON.stringify(c.kf.escala[0].b) === '[1,-1,0,2]', 'los puntos de la Bézier se quedan dentro de lo permitido');
M.curvaKf(P, c.id, 0, 'lineal');
ok(!('b' in c.kf.escala[0]), 'al volver a una curva fija se borran los puntos');
M.ponerKf(P, c.id, 'escala', 2, 4);
ok(c.kf.escala.length === 2 && c.kf.escala[1].v === 4, 'poner en el mismo momento cambia la clave (no duplica)');
M.ponerKf(P, c.id, 'escala', 1, undefined);
ok(c.kf.escala.length === 3 && cerca(c.kf.escala[1].v, 2.5), 'una clave sin valor toma el que tiene en ese momento (no salta)');
M.ponerKf(P, c.id, 'escala', 99, 2);
ok(c.kf.escala.at(-1).t === 4, 'una clave fuera del clip queda en su borde');
M.ponerKf(P, c.id, 'opacidad', 0, 5);
ok(c.kf.opacidad[0].v === 1, 'el valor se limita a su rango (opacidad hasta 1)');
ok(JSON.stringify(M.kfTiempos(c)) === '[0,1,2,4]', 'momentos con keyframes: 0, 1, 2 y 4 s');
M.moverKfs(P, c.id, 1, 1.5);
ok(JSON.stringify(M.kfTiempos(c)) === '[0,1.5,2,4]', 'mover los keyframes de un momento');
M.moverKfs(P, c.id, 1.5, 2);
ok(c.kf.escala.filter(x => x.t === 2).length === 1, 'si cae sobre otra clave, la reemplaza (no quedan dos en el mismo momento)');
const vAntes = M.valorEn(c, 'escala', 3);
M.quitarKf(P, c.id, 'escala', 4); M.quitarKf(P, c.id, 'escala', 2);
ok(c.kf.escala.length === 1, 'quitar claves');
M.quitarKf(P, c.id, 'escala', 0);
ok(!c.kf.escala && c.t.escala === M.valorEn(c, 'escala', 0), 'al quitar la última, la propiedad se queda con su valor (sin saltos)');
M.quitarAnimacion(P, c.id, 'opacidad', 0);
ok(!c.kf, 'sin animaciones, el clip no guarda keyframes');
ok(vAntes > 0, 'valor intermedio');
for (let i = 0; i < 120; i++) M.ponerKf(P, c.id, 'x', i * 0.03, i);
ok(lanza(() => M.ponerKf(P, c.id, 'x', 3.9, 1)), 'tope de 120 keyframes por propiedad');
M.quitarAnimacion(P, c.id, 'x', 0);
P.pistas[1].bloqueada = true;
ok(lanza(() => M.ponerKf(P, c.id, 'rot', 0, 10)), 'en una pista bloqueada no se pueden poner keyframes');
P.pistas[1].bloqueada = false;

// ── 3. Animación pegada al contenido ─────────────────────────
grupo('Dividir y recortar con animación');
({ P, c } = proyecto());
M.ponerKf(P, c.id, 'x', 0, 0, 'lineal'); M.ponerKf(P, c.id, 'x', 4, 400);
const b = M.dividir(P, c.id, 1);
ok(c.dur === 1 && b.dur === 3, 'dividido en 1 s');
ok(JSON.stringify(c.kf.x.map(x => [x.t, x.v])) === '[[0,0],[1,100]]' && JSON.stringify(b.kf.x.map(x => [x.t, x.v])) === '[[0,100],[3,400]]', 'cada parte lleva su tramo, con una clave en el corte');
ok(cerca(M.transformEn(c, 0.5).x, 50) && cerca(M.transformEn(b, 2.5).x, 250), 'el movimiento se ve igual que antes de dividir');
M.recortar(P, b.id, 'ini', 2);
ok(b.inicio === 2 && JSON.stringify(b.kf.x.map(x => [x.t, x.v])) === '[[-1,100],[2,400]]', 'recortar el inicio corre las claves: la animación sigue en su lugar');
ok(cerca(M.transformEn(b, 2.5).x, 250), 'el cuadro de 2.5 s se ve igual tras recortar');
const sinKf = M.dividir(P, b.id, 3);
ok(sinKf && sinKf.kf && b.kf, 'dividir otra vez sigue funcionando');

// ── 4. Datos de afuera ───────────────────────────────────────
grupo('Keyframes de un proyecto importado');
({ P, c } = proyecto());
const raro = JSON.parse(JSON.stringify(P));
raro.clips[0].kf = { x: [{ t: 2, v: 10, curva: 'lineal' }, { t: 1, v: 'hola' }, { t: 0, v: 1e9, curva: 'inventada' }, { t: 2, v: 30 }, null, 'x'], escala: [{ t: 1, v: 2, curva: 'bezier', b: [9, 9] }], peligro: [{ t: 0, v: 1 }], volumen: 'no' };
const N = M.normalizar(raro), kn = N.clips[0].kf;
ok(JSON.stringify(Object.keys(kn)) === '["x","escala"]', 'solo propiedades conocidas');
ok(kn.x.length === 2 && kn.x[0].t === 0 && kn.x[0].v === 20000 && kn.x[0].curva === 'lineal' && kn.x[1].v === 30, 'valores con tope, curvas desconocidas a lineal, sin repetidos y en orden');
ok(kn.escala[0].b.length === 4 && kn.escala[0].b[0] === 1, 'puntos de Bézier completos y con tope');
raro.clips[0].kf = { x: [] };
ok(!('kf' in M.normalizar(raro).clips[0]), 'sin claves válidas no queda nada');
const muchos = JSON.parse(JSON.stringify(P)); muchos.clips[0].kf = { y: Array.from({ length: 500 }, (_, i) => ({ t: i / 100, v: i })) };
ok(M.normalizar(muchos).clips[0].kf.y.length === 120, 'tope de 120 claves al importar');

// ── 5. Historial ─────────────────────────────────────────────
grupo('Deshacer');
({ P, c } = proyecto());
const H = new M.Historial(50);
H.guardar(P, 'kf'); M.ponerKf(P, c.id, 'rot', 0, 0); M.ponerKf(P, c.id, 'rot', 2, 90);
const r = H.deshacer(P);
ok(!M.clip(r.P, c.id).kf, 'deshacer quita la animación');
ok(M.clip(H.rehacer(r.P).P, c.id).kf.rot.length === 2, 'rehacer la devuelve');

// ── 6. Motor ─────────────────────────────────────────────────
grupo('Motor con animación');
({ P, c } = proyecto());
M.ajustarClip(P, c.id, { t: { ajuste: 'original' } });
M.ponerKf(P, c.id, 'x', 0, 0, 'lineal'); M.ponerKf(P, c.id, 'x', 2, 200);
M.ponerKf(P, c.id, 'rot', 0, 0, 'lineal'); M.ponerKf(P, c.id, 'rot', 2, 90);
const prov = { fuente: () => ({ img: {}, w: 100, h: 50 }) };
const b1 = Mo.limites(null, P, c, prov, 1);
ok(cerca(b1.cx, 540 + 100) && cerca(b1.rot, 45), 'a 1 s: corrido 100 px y girado 45°');
const b2 = Mo.limites(null, P, c, prov, 3);
ok(cerca(b2.cx, 740) && cerca(b2.rot, 90), 'después de la última clave se queda en 200 px y 90°');
const llamadas = [];
const ctx2d = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => llamadas.push([k, ...a]), set: (o, k, v) => { o[k] = v; if (k === 'globalAlpha') llamadas.push(['alpha', v]); return true; } });
M.ponerKf(P, c.id, 'opacidad', 0, 0, 'lineal'); M.ponerKf(P, c.id, 'opacidad', 2, 1);
Mo.dibujar(ctx2d, P, 1, prov, { escala: 1 });
ok(llamadas.some(x => x[0] === 'alpha' && cerca(x[1], 0.5)), 'opacidad animada al dibujar (50% a la mitad)');
llamadas.length = 0;
Mo.dibujar(ctx2d, P, 1, { fuente: () => ({ img: {}, w: 100, h: 50, rot: 90 }) }, { escala: 1 });
const di = llamadas.find(x => x[0] === 'drawImage');
const bg = Mo.limites(null, P, c, { fuente: () => ({ img: {}, w: 100, h: 50, rot: 90 }) }, 1);
ok(di && di[4] === 100 && di[5] === 50 && bg.w === 50 && bg.h === 100, 'un video de celular girado 90° (100×50 guardado) se ve vertical: ocupa 50×100');

// ── 7. Slip y slide ──────────────────────────────────────────
grupo('Slip y slide');
({ P, k, vid } = proyecto());
P.clips = [];
const a = M.agregarClip(P, { tipo: 'imagen', medio: P.medios[0].id, dur: 3 }, { pista: k, inicio: 0 });
const v = M.agregarClip(P, { tipo: 'video', medio: vid.id, dur: 4, entrada: 2 }, { pista: k, inicio: 3 });
const z = M.agregarClip(P, { tipo: 'imagen', medio: P.medios[0].id, dur: 3 }, { pista: k, inicio: 7 });
M.deslizarContenido(P, v.id, 1.5);
ok(v.entrada === 3.5 && v.inicio === 3 && v.dur === 4, 'slip: cambia la parte del archivo, no el lugar ni la duración');
M.deslizarContenido(P, v.id, 50);
ok(v.entrada === 6, 'slip: no pasa del final del archivo (10 s − 4 s)');
M.deslizarContenido(P, v.id, -50);
ok(v.entrada === 0, 'slip: no antes del inicio del archivo');
ok(M.deslizarContenido(P, a.id, 1) === null, 'slip no aplica a fotos');
M.deslizarClip(P, v.id, 1);
ok(v.inicio === 4 && a.dur === 4 && z.inicio === 8 && z.dur === 2 && v.dur === 4, 'slide: el clip se corre; el de antes se alarga y el de después se acorta');
M.deslizarClip(P, v.id, 10);
ok(cerca(z.dur, M.MIN_DUR) && cerca(M.fin(v), z.inicio) && cerca(M.fin(z), 10), 'slide: el de después no baja de la duración mínima y siguen pegados');
M.deslizarClip(P, v.id, -50);
ok(a.dur === M.MIN_DUR && cerca(M.fin(a), v.inicio) && cerca(M.fin(v), z.inicio), 'slide: el de antes tampoco baja de la mínima');
ok(P.clips.every(x => x.dur >= M.MIN_DUR) && M.duracion(P) === 10, 'la duración total no cambia');
P.pistas[1].bloqueada = true;
ok(lanza(() => M.deslizarClip(P, v.id, 1)) && lanza(() => M.deslizarContenido(P, v.id, 1)), 'pista bloqueada: ni slip ni slide');

// ── 8. Leer video (mp4box.js) ────────────────────────────────
grupo('Índice de video MP4 (mp4box.js)');
const leerBlob = f => new Blob([fs.readFileSync(raiz(f))]);
const info = await V.analizar(leerBlob('pruebas/medios/numerado.mp4'));
ok(info && /^avc1\./.test(info.codec) && info.w === 320 && info.h === 240, 'H.264 320×240 (' + info?.codec + ')');
ok(info.muestras.length === 120 && cerca(info.dur, 4), '120 cuadros, 4 s');
ok(info.desc && info.desc.byteLength > 10 && new Uint8Array(info.desc)[0] === 1, 'configuración del decodificador (avcC) lista');
const ts = info.muestras.map(s => s.t), ordenados = [...ts].sort((x, y) => x - y);
ok(JSON.stringify(ts) !== JSON.stringify(ordenados), 'el archivo tiene B-frames (orden de decodificación ≠ orden en pantalla)');
ok(ordenados.every((t, i) => Math.abs(t - Math.round(i * 1e6 / 30)) <= 1), 'cada cuadro tiene su tiempo exacto en pantalla (1/30 s)');
ok(info.muestras[0].k && info.muestras.filter(s => s.k).length >= 4, 'cuadros clave marcados (el primero es clave)');
ok(info.rot === 0, 'sin rotación');
const gir = await V.analizar(leerBlob('pruebas/medios/girado.mp4'));
ok(gir && gir.rot === 270 && gir.muestras.length === 60, 'video de celular girado: se lee su rotación');
ok(await V.analizar(new Blob(['esto no es un video'])) === null, 'un archivo que no es MP4 no se analiza (usa el respaldo)');
ok(await V.analizar(new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 1, 2, 3])])) === null, 'WebM no pasa por mp4box (usa el respaldo)');
ok(await V.soporta(info) === false, 'sin WebCodecs (Node) no dice que puede decodificar');

// ── 9. Paquetes ──────────────────────────────────────────────
grupo('mp4box.js en los paquetes');
const paq = JSON.parse(leerF('herramientas/paquetes.json'));
ok(paq['js/dist/creativo.js'].includes('js/vendor/mp4box.js') && paq['js/dist/creativoworker.js'].includes('js/vendor/mp4box.js'), 'mp4box.js va en el editor y en su worker');
ok(!Object.entries(paq).some(([n, l]) => !/creativo/.test(n) && l.includes('js/vendor/mp4box.js')), 'y en ningún otro paquete (la tienda y el panel no lo cargan)');
const lic = leerF('docs/licencias/mp4box-LICENSE.txt');
ok(/Telecom ParisTech/.test(lic) && /Redistribution and use/.test(lic) && /^\/\*! mp4box\.js 2\.4\.1[^\n]*BSD-3-Clause/.test(leerF('js/vendor/mp4box.js')), 'licencia BSD-3-Clause incluida (archivo completo y cabecera)');
const tam = fs.statSync(raiz('js/vendor/mp4box.js')).size;
ok(tam < 220 * 1024, 'mp4box.js pesa ' + Math.round(tam / 1024) + ' KB sin comprimir');
ok(!/fetch\(|XMLHttpRequest|https?:\/\/(?!github|opensource|www\.w3|gpac)/.test(leerF('js/estudio/estudiovideo.js')), 'leer video no usa la red: lee el archivo del equipo');
