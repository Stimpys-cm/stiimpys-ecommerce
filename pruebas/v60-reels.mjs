// Pruebas v60: Estudio de Reels.
// - El MP4 lleva una pista de audio (AAC o Opus) junto al video, intercalada en tramos, con índices
//   correctos. Si ffmpeg está instalado, se codifica AAC de verdad y se revisa que se decodifique.
// - Sin audio, el MP4 queda igual que en la v59 (un solo tramo).
// - Proyectos y plantillas del estudio en el servidor: cada bazar ve solo los suyos, se limpian las
//   llaves raras, hay límite de tamaño y no hace falta tener Instagram conectado.
// - Las piezas nuevas están en el paquete del panel y la carpeta audio/ tiene su lista.
process.env.SESSION_SECRET = 'secreto-de-prueba-v60';
process.env.CLOUDINARY_CLOUD_NAME = 'minube'; process.env.CLOUDINARY_API_KEY = 'llave'; process.env.CLOUDINARY_API_SECRET = 'secreto';
for (const k of ['MULTI_BAZAR', 'BAZAR_PRINCIPAL', 'IG_STIIMPYS_MODO', 'IG_STIIMPYS_USER_ID', 'IG_STIIMPYS_TOKEN']) delete process.env[k];
import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'vm';
import { spawnSync } from 'child_process';
const raiz = f => new URL('../' + f, import.meta.url);
const { fake, getDB } = await import('./.tmp/api/_lib/db.js');
const acciones = (await import('./.tmp/api/acciones.js')).default;
const { hashPassword } = await import('./.tmp/api/_lib/password.js');

const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const grupo = t => console.log('\n── ' + t);

// ── 1. MP4 con audio ─────────────────────────────────────────
grupo('MP4 con audio');
const RlMp4 = vm.runInNewContext(fs.readFileSync(raiz('js/panel/ig-mp4.js'), 'utf8') + ';RlMp4', { TextEncoder, Blob, Uint8Array, ArrayBuffer, Math, Error });
const avcC = new Uint8Array([1, 0x42, 0xe0, 0x28, 0xff, 0xe1, 0, 4, 0x67, 0x42, 0xe0, 0x28, 1, 0, 4, 0x68, 0xce, 0x3c, 0x80]);
const trozo = (i, n, ts, dur) => ({ byteLength: n, type: i % 60 === 0 ? 'key' : 'delta', timestamp: ts, duration: dur, copyTo: d => d.fill((i % 250) + 1) });
const leer = (b, o) => (b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]) >>> 0;
const tipo = (b, o) => String.fromCharCode(...b.subarray(o + 4, o + 8));
function cajas(b, ini = 0, fin = b.length) { const out = []; let o = ini; while (o < fin) { const n = leer(b, o); out.push({ t: tipo(b, o), o, n }); if (n < 8) break; o += n; } return out; }
function buscar(b, ruta, ini = 0, fin = b.length) {
  let c;
  for (const t of ruta) { c = cajas(b, ini, fin).find(x => x.t === t); if (!c) return null; ini = c.o + 8 + (t === 'stsd' ? 8 : 0); fin = c.o + c.n; }
  return c;
}
const pistas = b => { const moov = cajas(b).find(c => c.t === 'moov'); return cajas(b, moov.o + 8, moov.o + moov.n).filter(c => c.t === 'trak'); };
const en = (b, trak, ruta) => buscar(b, ruta, trak.o + 8, trak.o + trak.n);
const ST = ['mdia', 'minf', 'stbl'];

async function armar({ cuadros = 300, audio = null, sonidos = [] } = {}) {
  const m = RlMp4.nuevo({ ancho: 1080, alto: 1920, fps: 30, audio });
  for (let i = 0; i < cuadros; i++) m.agregar(trozo(i, 100 + (i % 7) * 13, Math.round(i * 1e6 / 30)), i === 0 ? { decoderConfig: { description: avcC.buffer } } : undefined);
  sonidos.forEach((s, i) => m.agregarAudio({ byteLength: s.length, timestamp: Math.round(i * 1024 * 1e6 / 48000), duration: Math.round(1024 * 1e6 / 48000), copyTo: d => d.set(s) }, i === 0 && audio.desc ? { decoderConfig: { description: audio.desc } } : undefined));
  return { m, b: new Uint8Array(await m.terminar().arrayBuffer()) };
}

// Sin audio: idéntico a la v59 (una pista, un tramo)
let { b } = await armar();
ok(pistas(b).length === 1, 'sin audio: una sola pista de video');
let stco = en(b, pistas(b)[0], [...ST, 'stco']);
ok(leer(b, stco.o + 12) === 1, 'sin audio: un solo tramo, como en la v59');

// Con audio AAC (datos de relleno): dos pistas, intercaladas y bien indexadas
const relleno = Array.from({ length: 470 }, (_, i) => new Uint8Array(180 + (i % 5)).fill(200 + (i % 50)));
({ b } = await armar({ audio: { codec: 'aac', sampleRate: 48000, canales: 2 }, sonidos: relleno }));
const [tv, ta] = pistas(b);
ok(pistas(b).length === 2 && tipo(b, en(b, ta, ['mdia', 'hdlr']).o + 12 - 4 + 4) !== null, 'con audio: dos pistas');
const hdlrA = en(b, ta, ['mdia', 'hdlr']);
ok(String.fromCharCode(...b.subarray(hdlrA.o + 16, hdlrA.o + 20)) === 'soun', 'la segunda pista es de sonido');
const mp4a = en(b, ta, [...ST, 'stsd', 'mp4a']);
ok(mp4a && b.subarray(mp4a.o, mp4a.o + mp4a.n).includes(0x40), 'AAC en mp4a con su descriptor (esds, tipo 0x40)');
const mdhdA = en(b, ta, ['mdia', 'mdhd']);
ok(leer(b, mdhdA.o + 20) === 48000 && leer(b, mdhdA.o + 24) === 470 * 1024, 'audio a 48 kHz con la duración de sus muestras');
const stcoV = en(b, tv, [...ST, 'stco']), stcoA = en(b, ta, [...ST, 'stco']);
const nV = leer(b, stcoV.o + 12), nA = leer(b, stcoA.o + 12);
ok(nV > 5 && nA > 5, `video y audio intercalados en tramos (${nV} y ${nA})`);
// Cada tramo apunta a sus bytes: el primer byte de cada tramo de audio es una muestra de audio
const mdat = cajas(b).find(c => c.t === 'mdat');
let bienA = true, bienV = true;
for (let i = 0; i < nA; i++) { const o = leer(b, stcoA.o + 16 + i * 4); if (o < mdat.o + 8 || o >= mdat.o + mdat.n || b[o] < 200) bienA = false; }
for (let i = 0; i < nV; i++) { const o = leer(b, stcoV.o + 16 + i * 4); if (o < mdat.o + 8 || o >= mdat.o + mdat.n || b[o] > 250 || b[o] < 1) bienV = false; }
ok(bienA && bienV, 'los índices de cada tramo apuntan dentro de los datos y a su pista');
const stszA = en(b, ta, [...ST, 'stsz']);
let sumaA = 0; for (let i = 0; i < 470; i++) sumaA += leer(b, stszA.o + 20 + i * 4);
const stszV = en(b, tv, [...ST, 'stsz']);
let sumaV = 0; for (let i = 0; i < 300; i++) sumaV += leer(b, stszV.o + 20 + i * 4);
ok(mdat.n === sumaA + sumaV + 8, 'los datos miden lo que dicen los dos índices');

// Opus
({ b } = await armar({ audio: { codec: 'opus', sampleRate: 48000, canales: 2 }, sonidos: relleno.slice(0, 50) }));
const dOps = en(b, pistas(b)[1], [...ST, 'stsd', 'Opus']);
ok(dOps && Buffer.from(b.subarray(dOps.o, dOps.o + dOps.n)).includes('dOps'), 'Opus en MP4 con su caja dOps');
let falla = '';
try { RlMp4.nuevo({ ancho: 10, alto: 10, fps: 30 }).agregarAudio({ byteLength: 1, copyTo() {} }); } catch (e) { falla = e.message; }
ok(/no lleva audio/.test(falla), 'agregar audio a un MP4 sin audio avisa en lugar de hacer un archivo raro');

// AAC de verdad (si hay ffmpeg): se mete en el MP4 y ffmpeg lo decodifica sin errores
const ff = spawnSync('ffmpeg', ['-version']);
if (ff.status === 0) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v60-'));
  const adts = path.join(tmp, 'a.aac');
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=10:sample_rate=48000', '-ac', '2', '-c:a', 'aac', '-b:a', '128k', '-f', 'adts', adts]);
  const raw = fs.readFileSync(adts), frames = [];
  for (let o = 0; o + 7 < raw.length;) { const largo = ((raw[o + 3] & 3) << 11) | (raw[o + 4] << 3) | (raw[o + 5] >> 5); const cab = raw[o + 1] & 1 ? 7 : 9; frames.push(new Uint8Array(raw.subarray(o + cab, o + largo))); o += largo; }
  const { b: real } = await armar({ audio: { codec: 'aac', sampleRate: 48000, canales: 2, desc: new Uint8Array(RlMp4.ascAac(48000, 2)).buffer }, sonidos: frames });
  const f = path.join(tmp, 'v.mp4'); fs.writeFileSync(f, real);
  const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_name,sample_rate,channels,duration', '-of', 'compact', f], { encoding: 'utf8' });
  ok(/codec_name=aac\|sample_rate=48000\|channels=2/.test(pr.stdout), 'ffprobe ve AAC 48 kHz estéreo (' + pr.stdout.trim() + ')');
  const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:a', '-f', 'null', '-'], { encoding: 'utf8' });
  // (los cuadros de video son de relleno: solo cuentan los errores del audio)
  const errA = dec.stderr.split('\n').filter(l => l.trim() && !/h264|Last message repeated/.test(l));
  ok(dec.status === 0 && !errA.length, 'el audio se decodifica completo sin errores' + (errA.length ? ': ' + errA[0] : ''));
  const vol = spawnSync('ffmpeg', ['-i', f, '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const media = Number((vol.stderr.match(/mean_volume: (-?[\d.]+)/) || [])[1]);
  ok(media > -30 && media < 0, `y suena (volumen medio ${media} dB)`);
  fs.rmSync(tmp, { recursive: true, force: true });
} else console.log('(sin ffmpeg: se omite la prueba con AAC real)');

// ── 2. Proyectos y plantillas en el servidor ─────────────────
const mk = () => ({ statusCode: 200, body: undefined, h: {}, status(c) { this.statusCode = c; return this; }, json(j) { this.body = j; return this; },
  send(x) { this.body = x; return this; }, end(x) { if (x !== undefined) this.body = x; return this; }, setHeader(k, v) { this.h[k.toLowerCase()] = v; }, getHeader(k) { return this.h[k.toLowerCase()]; } });
let ipN = 0;
const op = async (o, body = {}, auth = 'Bearer TA', method = 'POST') => { const res = mk(); await acciones({ method, query: { op: o }, body: { ...body }, url: '/api/acciones', headers: { 'x-real-ip': '10.60.' + (ipN++ % 250) + '.1', host: 'stiimpys.store', ...(auth ? { authorization: auth } : {}) } }, res); return { code: res.statusCode, body: res.body }; };

fake.bazares = [{ id: 1, nombre: 'Stiimpys', slug: 'stiimpys', permisos: {}, instagramConfig: {} },
  { id: 2, nombre: 'Otro', slug: 'otro', permisos: {}, instagramConfig: {} }];
fake.usuarios = [{ id: 1, username: 'jefa', role: 'admin', bazarId: null, sessionToken: 'TA', password: await hashPassword('x') },
  { id: 2, username: 'otra', role: 'admin', bazarId: 2, sessionToken: 'TB', password: await hashPassword('x') }];
for (const k of ['actividad', 'rate_limits', 'bloqueos', 'sistema', 'igProgramados', 'tiendaConfig', 'drops', 'inventario', 'igReelProyectos']) fake[k] = [];
await getDB();

grupo('Proyectos del estudio');
const doc = { v: 1, ajustes: { produccion: 'editorial', formato: 'reels', fps: 30 }, escenas: [{ id: 'e1', prendaId: 3, dur: 2.6, textos: { nombre: 'Chamarra' } }], audio: { fuente: { tipo: 'pista', id: 'stmp-lofi' }, volumen: .8 } };
let r = await op('ig-reel-proyecto', { id: 'pabc12345', nombre: 'Drop de otoño', datos: doc });
ok(r.code === 200 && r.body.ok, `guarda un proyecto sin tener Instagram conectado (${r.code})`);
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.code === 200 && r.body.proyectos.length === 1 && r.body.proyectos[0].nombre === 'Drop de otoño' && r.body.proyectos[0].escenas[0].prendaId === 3, 'lo lista con sus escenas');
ok(r.body.proyectos[0].audio.fuente.id === 'stmp-lofi', 'con la música elegida');
r = await op('ig-reel-proyecto', { id: 'pabc12345', nombre: 'Drop de otoño v2', datos: { ...doc, escenas: [] } });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.body.proyectos.length === 1 && r.body.proyectos[0].nombre === 'Drop de otoño v2', 'volver a guardar actualiza (no duplica)');
r = await op('ig-reel-proyecto', { id: 'tplantilla1', tipo: 'plantilla', nombre: 'Mi estilo', datos: { ajustes: { produccion: 'drop' } } });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.body.plantillas.length === 1 && r.body.proyectos.length === 1, 'las plantillas van aparte de los proyectos');
r = await op('ig-reel-proyectos', {}, 'Bearer TB', 'GET');
ok(r.code === 200 && !r.body.proyectos.length && !r.body.plantillas.length, 'otro bazar no ve tus proyectos');
r = await op('ig-reel-proyecto-borrar', { id: 'pabc12345' }, 'Bearer TB');
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.body.proyectos.length === 1, 'ni los puede borrar');
r = await op('ig-reel-proyecto', { id: 'pabc12345', nombre: 'Robado', datos: doc }, 'Bearer TB');
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(r.body.proyectos[0].nombre === 'Drop de otoño v2', 'ni sobrescribir (con el mismo id guarda uno suyo, aparte)');
r = await op('ig-reel-proyecto', { id: 'praro1234', nombre: 'x', datos: { '$where': 'x', 'a.b': 1, ok: { '$gt': 1, bien: true }, f: 'y'.repeat(5000) } });
const raro = fake.igReelProyectos.find(d => d.id === 'praro1234');
ok(r.code === 200 && raro && !('$where' in raro.datos) && !('a.b' in raro.datos) && !('$gt' in raro.datos.ok) && raro.datos.ok.bien === true, 'limpia llaves con $ o con punto');
ok(raro.datos.f.length === 2000, 'recorta textos largos');
r = await op('ig-reel-proyecto', { id: 'pgrande12', nombre: 'x', datos: { a: 'z'.repeat(160000) } });
ok(r.code === 413, `rechaza proyectos de más de 150 KB (${r.code})`);
for (const [n, body] of [['id raro', { id: '../x', datos: doc }], ['id corto', { id: 'p1', datos: doc }], ['sin datos', { id: 'pvacio123' }], ['datos en lista', { id: 'plista123', datos: [1] }], ['id que no es texto', { id: { $gt: '' }, datos: doc }]]) {
  r = await op('ig-reel-proyecto', body);
  ok(r.code === 400, `rechaza ${n} (${r.code})`);
}
r = await op('ig-reel-proyecto', { id: 'psin12345', datos: doc }, null);
ok(r.code === 401 || r.code === 403, `sin sesión no guarda (${r.code})`);
r = await op('ig-reel-proyecto-borrar', { id: 'pabc12345' });
r = await op('ig-reel-proyectos', {}, 'Bearer TA', 'GET');
ok(!r.body.proyectos.some(p => p.id === 'pabc12345'), 'borrar quita el borrador');
ok(fake.igReelProyectos.every(d => !JSON.stringify(d).includes('blob:') && !/\.mp4/.test(JSON.stringify(d))), 'en la base solo hay ajustes: nunca el MP4');

// ── 3. Paquete del panel y carpeta audio/ ────────────────────
grupo('Paquete del panel y audio/');
const paquetes = JSON.stringify(JSON.parse(fs.readFileSync(raiz('herramientas/paquetes.json'), 'utf8')));
const pos = f => paquetes.indexOf(f);
ok(pos('js/panel/ig-reels.js') > 0 && ['reelsaudio', 'reelsmotor', 'reelsproyecto', 'reelsdirector', 'reelseditor'].every(n => pos(`js/panel/${n}.js`) > pos('js/panel/ig-reels.js')), 'los módulos del estudio van después de ig-reels.js');
ok(pos('css/panel/reelsestudio.css') > pos('css/panel/ig-crecer.css'), 'y su CSS después del de Instagram');
const lista = JSON.parse(fs.readFileSync(raiz('audio/pistas.json'), 'utf8'));
ok(Array.isArray(lista.pistas) && lista.pistas.length >= 3 && lista.pistas.every(p => p.id && p.titulo && p.licencia && (p.archivo || p.receta)), 'audio/pistas.json: cada pista con id, título, licencia y archivo o receta');
ok(lista.pistas.filter(p => p.archivo).every(p => fs.existsSync(raiz('audio/' + p.archivo))), 'los archivos que nombra existen');
const vercel = JSON.parse(fs.readFileSync(raiz('vercel.json'), 'utf8'));
const csp = JSON.stringify(vercel);
ok(/media-src[^;]*blob:/.test(csp), 'la política de seguridad deja reproducir audio y video generados (blob:)');
const motor = fs.readFileSync(raiz('js/panel/reelsmotor.js'), 'utf8') + fs.readFileSync(raiz('js/panel/reelsaudio.js'), 'utf8') + fs.readFileSync(raiz('js/panel/reelsdirector.js'), 'utf8');
ok(!/api\.openai|anthropic|fetch\(['"]https?:/i.test(motor), 'el Auto Director y el audio no llaman a servicios externos');
