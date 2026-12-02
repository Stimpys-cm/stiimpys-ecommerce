# Pruebas v61 · Fase 2 en navegador: keyframes, curvas, slip/slide, monitor y video con WebCodecs.
#  - Video importado leído cuadro por cuadro (mp4box.js + WebCodecs) al exportar, en el worker y
#    en la página: cada cuadro del MP4 final es el cuadro exacto del archivo (con B-frames).
#  - Video de celular girado: sale derecho. WebM: usa el respaldo de la Fase 1 sin errores.
#  - Keyframes: ◇/◆ del inspector, valores en el cabezal, curvas, editor Bézier, rombos en la línea
#    (ir, arrastrar), Alt+← / Alt+→, K, deshacer; la opacidad y el volumen animados se miden en el MP4.
#  - Slip (Y) y slide (U) arrastrando en la línea; un paso de deshacer.
#  - Monitor: zoom 25–400 % con Ctrl+rueda y desplazamiento; antes/después contra lo guardado.
#  - Celular: botones de keyframe grandes, sin desbordes.
# Requiere el servidor de pruebas: node pruebas/correr.mjs --servidor
import json, re, os, base64, subprocess, tempfile, math
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

BASE = 'http://127.0.0.1:8766/'
ADMIN = json.dumps({'id': 1, 'username': 'admin', 'role': 'admin', 'sessionToken': 'TA', 'bazarId': None})
res = []
def ok(c, m):
    res.append((bool(c), m)); print(('PASS ' if c else 'FAIL ') + m)

TMP = tempfile.mkdtemp(prefix='v61f2-')
colores = [(120, 72, 48), (40, 62, 98), (30, 30, 30), (140, 40, 70), (60, 95, 60), (170, 110, 40)]
for i in range(6):
    for j in range(3):
        im = Image.new('RGB', (1080, 1440), (225 - j * 20, 215, 200)); d = ImageDraw.Draw(im)
        d.rectangle([320, 290, 760, 1150], fill=colores[i]); im.save(f'{TMP}/p{i + 1}-{j + 1}.jpg', quality=88)
VIDEO = f'{TMP}/toma.mp4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x00ff00:size=640x360:rate=30:duration=4', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4',
                '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', VIDEO], check=True)
FALSO = f'{TMP}/falso.mp4'
open(FALSO, 'w').write('esto no es un video')

EST = {'bazarId': 1, 'conectado': True, 'config': {}, 'defaults': {}, 'perfil': {'username': 'stiimpys'}, 'token': {}, 'pagos': 'x'}
FOTOS_JS = """() => { getDB().filter(x => !x.vendido && !x.oculto).slice(0, 6).forEach((x, i) => {
  x.imagenes = [1, 2, 3].map(j => `https://res.cloudinary.com/demo/image/upload/v1/bazar/p${i + 1}-${j}.jpg`); x.creadoEn = '2099-01-0' + (9 - i); });
  showTab('instagram'); }"""

def nuevo_ctx(b, movil=False, guardados=None):
    ctx = b.new_context(viewport={'width': 390, 'height': 844} if movil else {'width': 1440, 'height': 950}, device_scale_factor=2 if movil else 1, is_mobile=movil, has_touch=movil)
    ctx.add_cookies([{'name': 'sesion', 'value': 'TA', 'url': BASE}])
    ctx.add_init_script(f"localStorage.setItem('stiimpys_session', {json.dumps(ADMIN)});")
    guardados = guardados if guardados is not None else {'proyectos': [], 'plantillas': [], 'estudio': [], 'llamadas': []}
    def foto(route):
        m = re.search(r'/(p\d+-\d+)\.jpg', route.request.url)
        route.fulfill(status=200, path=f"{TMP}/{m.group(1) if m else 'p1-1'}.jpg", headers={'Access-Control-Allow-Origin': '*', 'Content-Type': 'image/jpeg'})
    ctx.route(re.compile(r'https://res\.cloudinary\.com/.*'), foto)
    def nube(route):
        guardados['llamadas'].append('subir-cloudinary')
        route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps({'secure_url': 'https://res.cloudinary.com/minube/video/upload/v1/bazar/reels/toma.mp4'}))
    ctx.route(re.compile(r'https://api\.cloudinary\.com/.*'), nube)
    def ig(route):
        o = re.search(r'op=([\w-]+)', route.request.url).group(1)
        cuerpo = route.request.post_data_json if route.request.method == 'POST' else None
        guardados['llamadas'].append(o)
        if o == 'ig-reel-proyecto' and cuerpo:
            k = {'plantilla': 'plantillas', 'estudio': 'estudio'}.get(cuerpo.get('tipo'), 'proyectos')
            d = {**cuerpo['datos'], 'id': cuerpo['id'], 'nombre': cuerpo.get('nombre'), 'actualizado': '2026-11-23T10:00:00Z'}
            guardados[k][:] = [x for x in guardados[k] if x['id'] != cuerpo['id']] + [d]
        if o == 'ig-reel-proyecto-borrar' and cuerpo:
            for k in ('proyectos', 'plantillas', 'estudio'): guardados[k][:] = [x for x in guardados[k] if x['id'] != cuerpo['id']]
        lista = {k: guardados[k] for k in ('proyectos', 'plantillas', 'estudio')}
        r = {'ig-estado': EST, 'ig-reel-proyectos': lista, 'ig-reel-proyecto': {'ok': True},
             'ig-firma-video': {'cloud': 'minube', 'api_key': 'k', 'timestamp': 1, 'folder': 'bazar/reels', 'signature': 's'}}.get(o, {'posts': []})
        route.fulfill(status=200, content_type='application/json', body=json.dumps(r))
    ctx.route(re.compile(r'.*/api/acciones\?op=ig-.*'), ig)
    return ctx, guardados

def abrir_pagina(ctx):
    page = ctx.new_page(); errs = []; js = []
    page.on('pageerror', lambda x: errs.append(str(x)[:200]))
    page.on('console', lambda m: errs.append('console: ' + m.text[:160]) if m.type == 'error' and 'avisos:' not in m.text else None)
    page.on('request', lambda r: js.append(r.url) if 'creativo' in r.url else None)
    page.goto(BASE + 'admin.html', wait_until='load'); page.wait_for_timeout(2500)
    page.evaluate(FOTOS_JS); page.wait_for_timeout(700)
    page.evaluate("() => igVista('reels')"); page.wait_for_timeout(2000)
    return page, errs, js

def bajar(page, nombre):
    datos = page.evaluate("async () => { const b = new Uint8Array(await CsUI.estado().exp.res.blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }")
    ruta = os.path.join(TMP, nombre); open(ruta, 'wb').write(base64.b64decode(datos)); return ruta

def sondear(ruta):
    pr = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames', '-of', 'json', ruta], capture_output=True, text=True)
    dec = subprocess.run(['ffmpeg', '-v', 'error', '-i', ruta, '-f', 'null', '-'], capture_output=True, text=True)
    return json.loads(pr.stdout or '{}').get('streams', []), dec.stderr.strip()

def color_en(ruta, t, x, y):
    png = ruta + f'.{t}.png'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(t), '-i', ruta, '-frames:v', '1', png], check=True)
    return Image.open(png).convert('RGB').getpixel((x, y))

def exportar(page, opciones, limite=180):
    page.evaluate("() => CsUI.ACC.exportar()"); page.wait_for_timeout(1500)
    page.evaluate("o => Object.assign(CsUI.estado().exp, o)", opciones)
    page.evaluate("() => CsUI.ACC.exportarYa()")
    page.wait_for_function("() => CsUI.estado().exp.estado !== 'creando'", timeout=limite * 1000)
    return page.evaluate("() => { const E = CsUI.estado().exp; return { estado: E.estado, error: E.error, cancelado: E.cancelado, motor: E.res?.motor, cuadros: E.res?.cuadros, audio: E.res?.audio, w: E.res?.op.w, h: E.res?.op.h, fps: E.res?.op.fps }; }")


NUM = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'medios', 'numerado.mp4')   # cuadro n = gris 2n, con B-frames
GIRADO = f'{TMP}/girado.mp4'; REF = f'{TMP}/ref.png'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=30:d=2', '-c:v', 'libx264', '-bf', '2', '-pix_fmt', 'yuv420p', f'{TMP}/asim.mp4'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-display_rotation', '90', '-i', f'{TMP}/asim.mp4', '-c', 'copy', GIRADO], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', GIRADO, '-frames:v', '1', REF], check=True)
WEBM = f'{TMP}/toma.webm'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{TMP}/asim.mp4', '-c:v', 'libvpx', '-b:v', '1M', WEBM], check=True)
SENO = f'{TMP}/seno.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=5', '-af', 'volume=0.5', SENO], check=True)

def gris(ruta, n, x=360, y=640):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', ruta, '-vf', f'select=eq(n\\,{n})', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True)
    return r.stdout[y * 720 + x] if len(r.stdout) > y * 720 + x else -1
def volumen(ruta, desde):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-ss', str(desde), '-t', '0.5', '-i', ruta, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], capture_output=True, text=True)
    m = re.search(r'mean_volume: ([-\d.]+)', r.stderr); return float(m.group(1)) if m else None
def importar(page, ruta):
    page.evaluate("() => CsUI.ACC.tabMedios('archivos')"); page.wait_for_timeout(300)
    page.set_input_files('#csImportar', ruta); page.wait_for_timeout(2500)
def nuevo_proyecto(page):
    page.evaluate("() => { const S = CsUI.estado(); S.P = CsModelo.nuevoProyecto(); S.sel = []; S.hist.limpiar(); S.antes = JSON.parse(JSON.stringify(S.P)); CsUI.irA(0); CsUI.ACC.tabMedios('inventario'); }")
    page.evaluate("() => CsUI.cambio('x', P => { P.nombre = 'Fase 2'; })"); page.wait_for_timeout(200)
def poner_video(page):
    page.evaluate("() => { CsUI.estado().sel = []; CsUI.irA(0); }")
    page.locator('[data-a=agregarMedio]').last.click(); page.wait_for_timeout(800)
CLIP = "id => { const c = CsModelo.clip(CsUI.estado().P, id); return c && JSON.parse(JSON.stringify(c)); }"
SEL = "() => { const S = CsUI.estado(); const c = CsModelo.clip(S.P, S.sel[0]); return c && JSON.parse(JSON.stringify(c)); }"
SIN_ERRORES = lambda errs: [e for e in errs if 'garbage collected' not in e]

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, guardados = nuevo_ctx(b)
    page, errs, js = abrir_pagina(ctx)
    page.evaluate("() => csAbrir()"); page.wait_for_selector('#csRaiz:not([hidden]) .cs-fila', timeout=15000); page.wait_for_timeout(800)
    ok(page.evaluate("() => typeof CsVideo === 'object' && typeof MP4Box === 'object'"), 'el editor trae el lector de video (mp4box.js) al abrirse')
    ok(not any('mp4box' in u or 'vendor' in u for u in js) and page.evaluate("() => !document.querySelector('script[src*=mp4box]')"), 'mp4box.js va dentro del paquete del editor (no es una descarga aparte)')

    # ── 1. Video cuadro exacto ───────────────────────────────
    importar(page, NUM)
    info = page.evaluate("async () => { const m = CsUI.estado().P.medios.find(m => m.tipo === 'video'); const d = await CsMedios.decodificable(m); return d && { codec: d.info.codec, n: d.info.muestras.length, sop: await CsVideo.soporta(d.info) }; }")
    ok(info and info['n'] == 120 and info['sop'], f'MP4 con B-frames: índice leído y el navegador lo decodifica ({info})')
    poner_video(page)
    page.evaluate("() => { const S = CsUI.estado(); const c = S.P.clips.find(c => c.tipo === 'video'); CsUI.cambio('ajuste', P => CsModelo.ajustarClip(P, c.id, { t: { ajuste: 'cubrir' } })); }")
    r = exportar(page, {'resolucion': '720', 'audio': False})
    exacto = page.evaluate("() => CsUI.estado().exp.res?.cuadroExacto")
    ok(r['estado'] == 'listo' and r['motor'] == 'worker' and exacto == 1 and r['cuadros'] == 120, f'exportar en el worker leyendo el video con WebCodecs ({r["motor"]}, exacto={exacto}, {r["cuadros"]} cuadros)')
    ok(page.locator('#csModal >> text=cuadro por cuadro con WebCodecs').count() == 1, 'el resultado dice que el video se leyó cuadro por cuadro')
    ruta = bajar(page, 'exacto-worker.mp4')
    g = [gris(ruta, n) for n in (0, 1, 15, 44, 45, 46, 90, 119)]
    ok(all(abs(v - 2 * n) <= 2 for v, n in zip(g, (0, 1, 15, 44, 45, 46, 90, 119))), f'cada cuadro del MP4 es el cuadro exacto del archivo, también los vecinos (gris {g} ≈ 2n)')
    page.evaluate("() => CsUI.ACC.cerrarModal()")
    page.evaluate("() => CsExportar.ponerWorker(null)")
    r = exportar(page, {'resolucion': '720', 'audio': False})
    exacto = page.evaluate("() => CsUI.estado().exp.res?.cuadroExacto")
    ruta = bajar(page, 'exacto-panel.mp4')
    g = [gris(ruta, n) for n in (0, 15, 46, 119)]
    ok(r['estado'] == 'listo' and r['motor'] == 'panel' and exacto == 1 and all(abs(v - 2 * n) <= 2 for v, n in zip(g, (0, 15, 46, 119))), f'sin worker (en la página) también es cuadro exacto ({r["motor"]}, {g})')
    page.evaluate("() => CsUI.ACC.cerrarModal()")
    page.evaluate("() => CsExportar.ponerWorker(JSON.parse(document.getElementById('csPaquetes').textContent).worker)")
    # entre marcas: arranca en un cuadro que no es clave
    page.evaluate("() => CsUI.cambio('marcas', P => { CsModelo.marcar(P, 'entrada', 1.5); CsModelo.marcar(P, 'salida', 2.5); })")
    r = exportar(page, {'resolucion': '720', 'audio': False, 'usarMarcas': True})
    ruta = bajar(page, 'exacto-marcas.mp4')
    g = [gris(ruta, n) for n in (0, 1, 29)]
    ok(r['estado'] == 'listo' and r['cuadros'] == 30 and all(abs(v - 2 * (45 + n)) <= 2 for v, n in zip(g, (0, 1, 29))), f'entre marcas (empieza a la mitad de un GOP): cuadros 45 a 74 exactos ({g})')
    page.evaluate("() => CsUI.ACC.cerrarModal()")

    # ── 2. Girado y WebM ─────────────────────────────────────
    nuevo_proyecto(page); importar(page, GIRADO); poner_video(page)
    rot = page.evaluate("async () => { const m = CsUI.estado().P.medios.find(m => m.tipo === 'video' && /girado/.test(m.nombre)); return [m.w, m.h, (await CsMedios.decodificable(m))?.info.rot]; }")
    ok(rot[0] == 240 and rot[1] == 320 and rot[2] in (90, 270), f'video girado de celular: se ve vertical (240×320) y se lee su rotación ({rot})')
    page.evaluate("() => { const c = CsUI.estado().P.clips.find(c => c.tipo === 'video'); CsUI.cambio('ajuste', P => CsModelo.ajustarClip(P, c.id, { t: { ajuste: 'contener' } })); }")
    r = exportar(page, {'resolucion': '720', 'audio': False})
    ruta = bajar(page, 'girado.mp4')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', ruta, '-frames:v', '1', ruta + '.png'], check=True)
    sal = Image.open(ruta + '.png').convert('RGB').crop((0, 160, 720, 1120)).resize((240, 320)); ref = Image.open(REF).convert('RGB')
    dif = sum(abs(a - c) for pa, pc in zip(zip(*[iter(sal.tobytes())] * 3), zip(*[iter(ref.tobytes())] * 3)) for a, c in zip(pa, pc)) / (240 * 320 * 3)
    ok(r['estado'] == 'listo' and page.evaluate("() => CsUI.estado().exp.res.cuadroExacto") == 1 and dif < 18, f'el video girado sale derecho en el MP4 (diferencia con el original {dif:.1f})')
    page.evaluate("() => CsUI.ACC.cerrarModal()")
    nuevo_proyecto(page); n0 = len(errs); importar(page, WEBM); poner_video(page)
    d = page.evaluate("async () => { const m = CsUI.estado().P.medios.find(m => m.tipo === 'video' && /webm/.test(m.nombre)); return await CsMedios.decodificable(m); }")
    r = exportar(page, {'resolucion': '720', 'audio': False})
    ok(d is None and r['estado'] == 'listo' and page.evaluate("() => CsUI.estado().exp.res.cuadroExacto") == 0 and len(errs) == n0, 'WebM: usa el método de la Fase 1 (reproductor), exporta bien y sin errores')
    page.evaluate("() => CsUI.ACC.cerrarModal()")

    # ── 3. Keyframes en la interfaz ──────────────────────────
    nuevo_proyecto(page)
    page.locator('.cs-prenda-acc >> text=+ Fotos').first.click(); page.wait_for_function("() => document.querySelectorAll('.cs-clip.t-imagen').length === 3", timeout=10000)
    page.locator('.cs-clip.t-imagen').first.click(); page.wait_for_timeout(300)
    ok(page.locator('[data-a=kf]').count() == 5 and page.locator('.cs-kf-grupo').count() == 0, 'el inspector tiene ◇ en posición X/Y, escala, rotación y opacidad')
    page.evaluate("() => CsUI.irA(0)"); page.click('[data-a=kf][data-v=escala]'); page.wait_for_timeout(300)
    c = page.evaluate(SEL)
    ok(c['kf']['escala'] == [{'t': 0, 'v': 1, 'curva': 'suave'}] and page.locator('[data-a=kf][data-v=escala].on').count() == 1, '◇ pone el primer keyframe en el cabezal (◆ prendido)')
    page.evaluate("() => CsUI.irA(1.5)"); page.wait_for_timeout(300)
    ok(page.locator('[data-a=kf][data-v=escala].anim:not(.on)').count() == 1, 'en otro momento el rombo indica que está animada pero sin clave ahí')
    page.locator('input[data-c="t.escala"]').evaluate("el => { el.value = 2; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }"); page.wait_for_timeout(300)
    c = page.evaluate(SEL)
    ok(len(c['kf']['escala']) == 2 and c['kf']['escala'][1]['t'] == 1.5 and c['kf']['escala'][1]['v'] == 2 and c['t']['escala'] == 1, 'cambiar una propiedad animada agrega un keyframe en el cabezal (no cambia el valor fijo)')
    ok(page.locator('.cs-clip.on .cs-kf').count() == 2 and page.locator('[data-a=kf][data-v=escala].on').count() == 1, 'la línea de tiempo muestra los 2 rombos del clip')
    page.evaluate("() => CsUI.irA(0.75)"); page.wait_for_timeout(300)
    ok(page.locator('input[data-c="t.escala"] + output').inner_text() == '150%', 'el inspector muestra el valor animado del cabezal (150% a la mitad)')
    hist = page.evaluate("() => CsUI.estado().hist.atras.length")
    page.evaluate("() => CsUI.irA(0)"); page.wait_for_timeout(300)
    page.select_option('select[data-kfcurva]', 'lineal'); page.wait_for_timeout(300)
    ok(page.evaluate(SEL)['kf']['escala'][0]['curva'] == 'lineal' and page.evaluate("() => CsUI.estado().hist.atras.length") == hist + 1, 'elegir la curva del keyframe (un paso de deshacer)')
    asa = page.locator('#csCurva .asa[data-asa="1"]'); asa.scroll_into_view_if_needed(); bb = asa.bounding_box()
    page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); page.mouse.down(); page.mouse.move(bb['x'] + 70, bb['y'] - 60, steps=6); page.mouse.up(); page.wait_for_timeout(300)
    k0 = page.evaluate(SEL)['kf']['escala'][0]
    ok(k0['curva'] == 'bezier' and 0 < k0['b'][0] <= 1 and k0['b'][1] > 0 and page.evaluate("() => CsUI.estado().hist.atras.at(-1).etiqueta") == 'Curva del keyframe', f'arrastrar un punto del editor de curvas crea una Bézier propia ({k0.get("b")})')
    ok(page.evaluate("() => document.querySelector('#csCurva path.curva').getAttribute('d').startsWith('M') && document.querySelector('#csCurva path.curva').getAttribute('d').includes('C')"), 'el editor dibuja la curva')
    page.keyboard.press('Alt+ArrowRight'); page.wait_for_timeout(200); t1 = page.evaluate("() => CsUI.estado().t")
    page.keyboard.press('Alt+ArrowLeft'); page.wait_for_timeout(200); t0 = page.evaluate("() => CsUI.estado().t")
    ok(t1 == 1.5 and t0 == 0, 'Alt+→ / Alt+← saltan entre keyframes')
    rb = page.locator('.cs-clip.on .cs-kf').nth(1).bounding_box(); z = page.evaluate("() => CsUI.estado().zoom")
    page.mouse.move(rb['x'] + rb['width'] / 2, rb['y'] + rb['height'] / 2); page.mouse.down(); page.mouse.move(rb['x'] + rb['width'] / 2 - z * 0.5, rb['y'] + 5, steps=5); page.mouse.up(); page.wait_for_timeout(300)
    ts = page.evaluate("() => CsModelo.kfTiempos(CsModelo.clip(CsUI.estado().P, CsUI.estado().sel[0]))")
    ok(ts == [0, 1] and page.evaluate("() => CsUI.estado().t") == 1, f'arrastrar un rombo mueve el keyframe y lleva el cabezal ({ts})')
    page.keyboard.press('Control+z'); page.wait_for_timeout(200)
    ok(page.evaluate("() => CsModelo.kfTiempos(CsModelo.clip(CsUI.estado().P, CsUI.estado().sel[0]))") == [0, 1.5], 'Ctrl+Z regresa el keyframe')
    page.locator('.cs-clip.on .cs-kf').first.click(); page.wait_for_timeout(200)
    ok(page.evaluate("() => CsUI.estado().t") == 0, 'tocar un rombo lleva el cabezal a ese keyframe')
    page.evaluate("() => CsUI.irA(1)"); page.keyboard.press('k'); page.wait_for_timeout(200)
    ok(page.evaluate("() => CsModelo.kfTiempos(CsModelo.clip(CsUI.estado().P, CsUI.estado().sel[0]))") == [0, 1, 1.5], 'K pone un keyframe en el cabezal')
    page.click('[data-a=kf][data-v=escala]'); page.wait_for_timeout(200)
    ok(page.evaluate("() => CsModelo.kfTiempos(CsModelo.clip(CsUI.estado().P, CsUI.estado().sel[0]))") == [0, 1.5], '◆ quita el keyframe del cabezal')
    # mover en el monitor con posición animada
    page.click('[data-a=kf][data-v=x]'); page.wait_for_timeout(200)
    cv = page.locator('#csLienzo').bounding_box()
    page.mouse.move(cv['x'] + cv['width'] / 2, cv['y'] + cv['height'] / 2); page.mouse.down(); page.mouse.move(cv['x'] + cv['width'] / 2 + 40, cv['y'] + cv['height'] / 2, steps=4); page.mouse.up(); page.wait_for_timeout(300)
    c = page.evaluate(SEL)
    ok(c['t']['x'] == 0 and any(k['t'] == 1 and k['v'] > 50 for k in c['kf']['x']), 'arrastrar en el monitor con la posición animada cambia el keyframe del cabezal')
    page.click('[data-a=kfQuitarTodo]'); page.wait_for_timeout(200)
    c = page.evaluate(SEL)
    ok('kf' not in c and page.locator('.cs-clip.on .cs-kf').count() == 0, 'quitar toda la animación del clip')
    page.keyboard.press('Control+z'); page.wait_for_timeout(200)
    ok('kf' in page.evaluate(SEL), 'y se puede deshacer')

    # ── 4. Keyframes en el MP4 ───────────────────────────────
    nuevo_proyecto(page); importar(page, SENO)
    page.evaluate("() => { CsUI.estado().sel = []; CsUI.irA(0); }"); page.locator('[data-a=agregarMedio]').last.click(); page.wait_for_timeout(1200)
    page.evaluate("""() => CsUI.cambio('kf', P => {
      P.fondo = '#000000';
      const c = CsModelo.agregarClip(P, { tipo: 'color', color: '#ffffff', dur: 4 }, { pista: P.pistas.find(k => k.tipo === 'visual').id, inicio: 0 });
      CsModelo.ponerKf(P, c.id, 'opacidad', 0, 0, 'lineal'); CsModelo.ponerKf(P, c.id, 'opacidad', 2, 1);
      const a = P.clips.find(x => x.tipo === 'audio'); Object.assign(a, { inicio: 0, dur: 4, entrada: 0 }); Object.assign(a.audio, { fadeIn: 0, fadeOut: 0 });
      CsModelo.ponerKf(P, a.id, 'volumen', 0, 0, 'lineal'); CsModelo.ponerKf(P, a.id, 'volumen', 4, 1);
    })""")
    r = exportar(page, {'resolucion': '720', 'audio': True})
    ruta = bajar(page, 'kf.mp4')
    g = [gris(ruta, n) for n in (0, 15, 30, 45, 60, 90)]
    ok(r['estado'] == 'listo' and all(abs(v - e) <= 4 for v, e in zip(g, (0, 64, 128, 191, 255, 255))), f'opacidad animada (lineal 0→100% en 2 s) en el MP4: {g}')
    v = [volumen(ruta, s) for s in (0.25, 1.25, 2.25, 3.25)]
    esp = [20 * math.log10(x / 0.875) for x in (0.125, 0.375, 0.625)]
    real = [x - v[3] for x in v[:3]] if None not in v else []
    ok(r['audio'] and real and all(abs(a - e) <= 1.2 for a, e in zip(real, esp)), f'volumen animado (lineal 0→100% en 4 s) en el MP4: {[round(x, 1) for x in real]} dB vs {[round(x, 1) for x in esp]}')
    page.evaluate("() => CsUI.ACC.cerrarModal()")

    # ── 5. Slip y slide ──────────────────────────────────────
    nuevo_proyecto(page); importar(page, NUM); poner_video(page)
    vid = page.evaluate("() => CsUI.estado().P.clips.find(c => c.tipo === 'video').id")
    page.evaluate("id => CsUI.cambio('recortar', P => { CsModelo.recortar(P, id, 'ini', 1); CsModelo.recortar(P, id, 'fin', 3); })", vid)
    page.keyboard.press('y'); page.wait_for_timeout(200)
    ok(page.evaluate("() => CsUI.estado().herramienta") == 'slip' and page.locator('[data-a=herramienta][data-v=slip].on').count() == 1, 'Y elige la herramienta slip')
    antes = page.evaluate(CLIP, vid); h0 = page.evaluate("() => CsUI.estado().hist.atras.length")
    el = page.locator(f'.cs-clip[data-clip="{vid}"]').bounding_box(); z = page.evaluate("() => CsUI.estado().zoom")
    page.mouse.move(el['x'] + el['width'] / 2, el['y'] + 10); page.mouse.down(); page.mouse.move(el['x'] + el['width'] / 2 - z * 0.5, el['y'] + 10, steps=6); page.mouse.up(); page.wait_for_timeout(300)
    d = page.evaluate(CLIP, vid)
    ok(d['inicio'] == antes['inicio'] and d['dur'] == antes['dur'] and abs(d['entrada'] - antes['entrada'] - 0.5) < 0.04 and page.evaluate("() => CsUI.estado().hist.atras.length") == h0 + 1, f'slip: muestra otra parte del archivo sin moverse ({antes["entrada"]} → {d["entrada"]}) en un paso de deshacer')
    page.keyboard.press('Control+z'); page.wait_for_timeout(200)
    ok(page.evaluate(CLIP, vid)['entrada'] == antes['entrada'], 'deshacer el slip')
    nuevo_proyecto(page)
    page.locator('.cs-prenda-acc >> text=+ Fotos').first.click(); page.wait_for_function("() => document.querySelectorAll('.cs-clip.t-imagen').length === 3", timeout=10000)
    ids = page.evaluate("() => CsUI.estado().P.clips.map(c => c.id)")
    page.keyboard.press('u'); page.wait_for_timeout(200)
    el = page.locator(f'.cs-clip[data-clip="{ids[1]}"]').bounding_box(); z = page.evaluate("() => CsUI.estado().zoom")
    page.mouse.move(el['x'] + el['width'] / 2, el['y'] + 10); page.mouse.down(); page.mouse.move(el['x'] + el['width'] / 2 + z * 0.5, el['y'] + 10, steps=6); page.mouse.up(); page.wait_for_timeout(300)
    cs = [page.evaluate(CLIP, i) for i in ids]
    ok(page.evaluate("() => CsUI.estado().herramienta") == 'slide' and cs[1]['inicio'] == 2.5 and cs[1]['dur'] == 2 and cs[0]['dur'] == 2.5 and cs[2]['inicio'] == 4.5 and cs[2]['dur'] == 1.5, f'slide (U): el clip se corre y sus vecinos se ajustan ({[(x["inicio"], x["dur"]) for x in cs]})')
    page.keyboard.press('v')

    # ── 6. Monitor ───────────────────────────────────────────
    page.select_option('#csZoomMon', '2'); page.wait_for_timeout(400)
    m = page.evaluate("() => { const c = document.querySelector('#csLienzo'), m = document.querySelector('#csMonitor'); return { w: c.width, h: c.height, css: c.getBoundingClientRect().width, sw: m.scrollWidth, cw: m.clientWidth }; }")
    ok(m['w'] == 1080 and m['h'] == 1920 and abs(m['css'] - 2160) < 2 and m['sw'] > m['cw'], f'zoom 200%: la imagen a resolución completa y el monitor se puede recorrer ({m})')
    s0 = page.evaluate("() => document.querySelector('#csMonitor').scrollTop")
    mb = page.locator('#csMonitor').bounding_box(); page.evaluate("() => { CsUI.estado().sel = []; }")
    page.mouse.move(mb['x'] + 60, mb['y'] + 200); page.mouse.down(); page.mouse.move(mb['x'] + 60, mb['y'] + 80, steps=4); page.mouse.up(); page.wait_for_timeout(200)
    ok(page.evaluate("() => document.querySelector('#csMonitor').scrollTop") > s0 + 60, 'con zoom, arrastrar mueve la vista')
    page.select_option('#csZoomMon', 'ajustar'); page.wait_for_timeout(300)
    page.mouse.move(mb['x'] + mb['width'] / 2, mb['y'] + mb['height'] / 2); page.keyboard.down('Control'); page.mouse.wheel(0, -100); page.keyboard.up('Control'); page.wait_for_timeout(400)
    zm = page.evaluate("() => CsUI.estado().zoomMon")
    ok(zm != 'ajustar' and page.locator('#csZoomMon').input_value() == str(zm).replace('.0', ''), f'Ctrl + rueda sobre el monitor acerca ({zm})')
    page.select_option('#csZoomMon', 'ajustar'); page.wait_for_timeout(300)
    ok(page.evaluate("() => { const c = document.querySelector('#csLienzo').getBoundingClientRect(), m = document.querySelector('#csMonitor').getBoundingClientRect(); return c.width <= m.width && c.height <= m.height; }"), '"Ajustar" vuelve a ver todo el cuadro')
    # antes / después
    nuevo_proyecto(page)
    page.evaluate("() => CsUI.cambio('rojo', P => CsModelo.agregarClip(P, { tipo: 'color', color: '#ff0000', dur: 3 }, { pista: P.pistas.find(k => k.tipo === 'visual').id, inicio: 0 }))")
    page.keyboard.press('Control+s'); page.wait_for_timeout(1200)
    page.evaluate("() => { const c = CsUI.estado().P.clips[0]; CsUI.cambio('azul', P => CsModelo.ajustarClip(P, c.id, { color: '#0000ff' })); CsUI.irA(1); }")
    page.click('[data-a=comparar]'); page.wait_for_timeout(500)
    px = lambda f: page.evaluate("f => { const c = document.querySelector('#csLienzo'); return [...c.getContext('2d').getImageData(Math.round(c.width * f), Math.round(c.height * 0.7), 1, 1).data].slice(0, 3); }", f)
    izq, der = px(0.25), px(0.75)
    ok(izq[0] > 200 and izq[2] < 50 and der[2] > 200 and der[0] < 50, f'antes/después: a la izquierda lo guardado (rojo {izq}), a la derecha lo de ahora (azul {der})')
    cv = page.locator('#csLienzo').bounding_box()
    page.mouse.move(cv['x'] + cv['width'] / 2, cv['y'] + cv['height'] * 0.3); page.mouse.down(); page.mouse.move(cv['x'] + cv['width'] * 0.15, cv['y'] + cv['height'] * 0.3, steps=4); page.mouse.up(); page.wait_for_timeout(300)
    ok(px(0.25)[2] > 200 and px(0.08)[0] > 200, 'la línea de antes/después se arrastra')
    page.click('[data-a=comparar]'); page.wait_for_timeout(300)
    ok(px(0.08)[2] > 200 and page.evaluate("() => CsUI.estado().comparar") is None, 'apagarlo vuelve a la vista normal')
    ok(not SIN_ERRORES(errs), f'sin errores en la página {SIN_ERRORES(errs)[:3]}')
    ctx.close()

    # ── 7. Celular ───────────────────────────────────────────
    ctx, _ = nuevo_ctx(b, movil=True)
    page, errs, _ = abrir_pagina(ctx)
    page.evaluate("() => csAbrir({ desdeModoRapido: true })"); page.wait_for_selector('.cs-clip', timeout=15000); page.wait_for_timeout(800)
    page.locator('.cs-clip.t-imagen').first.tap(); page.wait_for_timeout(200)
    page.click('#csTabs [data-v=editar]'); page.wait_for_timeout(300)
    page.locator('[data-a=kf][data-v=escala]').tap(); page.wait_for_timeout(300)
    bt = page.evaluate("() => [...document.querySelectorAll('.cs-kf-btn')].map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))")
    ok(len(bt) == 5 and min(bt) >= 44 and page.locator('.cs-kf-grupo').count() == 1, f'celular: rombos de keyframe de 44px y grupo de curvas ({bt})')
    w = page.evaluate("() => Math.max(document.documentElement.scrollWidth, document.querySelector('#csRaiz').scrollWidth)")
    ok(w <= 390, f'celular: sin desborde horizontal con keyframes ({w}px)')
    page.click('#csTabs [data-v=linea]'); page.wait_for_timeout(300)
    ok(page.locator('.cs-clip .cs-kf').count() >= 1 and page.locator('#csZoomMon').is_visible() and page.locator('[data-a=herramienta][data-v=slip]').is_visible(), 'celular: rombos en la línea, zoom del monitor y slip/slide a la mano')
    w = page.evaluate("() => Math.max(document.documentElement.scrollWidth, document.querySelector('#csRaiz').scrollWidth)")
    ok(w <= 390, f'celular: línea sin desborde ({w}px)')
    ok(not SIN_ERRORES(errs), f'celular: sin errores {SIN_ERRORES(errs)[:2]}')
    ctx.close()
    b.close()

n = sum(1 for c, _ in res if c)
print(f'\nRESULTADO: {n} de {len(res)} pruebas pasaron')
