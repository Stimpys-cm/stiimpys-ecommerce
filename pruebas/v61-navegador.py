# Pruebas v61 en navegador: STMPYS Creative Studio (Fase 1).
#  - Carga diferida: el editor no se descarga hasta que se abre.
#  - Línea de tiempo: agregar fotos del inventario, texto y música; dividir, deshacer, rehacer,
#    mover arrastrando, recortar un borde, herramienta de corte, pista bloqueada, menú contextual,
#    imán, marcas, zoom e inspector.
#  - Archivos propios: video real importado (y uno falso rechazado), en una pista de capa.
#  - Exportar: MP4 H.264 con audio desde el worker y sin worker (respaldo en la página), 60 fps,
#    entre marcas, y cancelar. Cada MP4 se revisa con ffprobe y ffmpeg, y se mira un cuadro.
#  - Modo rápido → editor (con los datos reales de las prendas), y el Modo rápido sigue igual.
#  - Guardar, abrir, versiones, exportar e importar .json, recuperación tras recargar.
#  - Celular: interfaz táctil sin desbordes.
# Requiere el servidor de pruebas: node pruebas/correr.mjs --servidor
import json, re, os, base64, subprocess, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

BASE = 'http://127.0.0.1:8766/'
ADMIN = json.dumps({'id': 1, 'username': 'admin', 'role': 'admin', 'sessionToken': 'TA', 'bazarId': None})
res = []
def ok(c, m):
    res.append((bool(c), m)); print(('PASS ' if c else 'FAIL ') + m)

TMP = tempfile.mkdtemp(prefix='v61-')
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

P_JS = "() => CsUI.estado().P"
CLIPS = "() => CsUI.estado().P.clips.map(c => ({ id: c.id, tipo: c.tipo, pista: CsModelo.pista(CsUI.estado().P, c.pista).nombre, inicio: c.inicio, dur: c.dur }))"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, guardados = nuevo_ctx(b)
    page, errs, js = abrir_pagina(ctx)

    # ── 1. Carga diferida ────────────────────────────────────
    ok(page.evaluate("() => typeof CsUI === 'undefined' && typeof csAbrir === 'function'") and not js, 'al entrar al panel el editor no se descarga')
    ok(page.locator('.rle-cs button', has_text='Abrir Creative Studio').count() == 1 and page.locator('.rle-cs button', has_text='Llevar este Reel al editor').count() == 1, 'el Modo rápido tiene los dos accesos al editor')  # v62 suma "Diseñar post"
    page.click('text=Abrir Creative Studio'); page.wait_for_selector('#csRaiz:not([hidden]) .cs-clip, #csRaiz:not([hidden]) .cs-fila', timeout=15000); page.wait_for_timeout(800)
    ok(page.evaluate("() => typeof CsUI === 'object'") and any('creativo.js' in u for u in js) and any('creativo.css' in u for u in js), 'al abrirlo se cargan su código y su diseño')
    ok(page.evaluate("() => { const r = document.querySelector('#csRaiz').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; }"), 'ocupa toda la pantalla, encima del panel')
    ok(page.locator('.cs-fila[data-pista]').count() == 3, 'proyecto nuevo: 3 pistas')

    # ── 2. Agregar y editar ──────────────────────────────────
    page.locator('.cs-prenda-acc >> text=+ Fotos').first.click(); page.wait_for_function("() => document.querySelectorAll('.cs-clip.t-imagen').length === 3", timeout=10000)
    page.click('[data-a=tabMedios][data-v=texto]'); page.click('[data-a=agregarTexto][data-v=titulo]'); page.wait_for_timeout(300)
    page.click('[data-a=tabMedios][data-v=musica]'); page.wait_for_selector('[data-a=usarMusica]'); page.locator('[data-a=usarMusica]').first.click(); page.wait_for_timeout(2500)
    c = page.evaluate(CLIPS)
    ok([x['tipo'] for x in c].count('imagen') == 3 and [x['inicio'] for x in c if x['tipo'] == 'imagen'] == [0, 2, 4], 'las 3 fotos de la prenda, una tras otra')
    ok(any(x['tipo'] == 'texto' and x['pista'] == 'Texto' for x in c), 'el texto va en la pista de textos')
    mu = [x for x in c if x['tipo'] == 'audio']
    ok(len(mu) == 1 and mu[0]['pista'] == 'Audio 1' and abs(mu[0]['dur'] - 6) < .01, f'la música va en la pista de audio y dura lo que el video ({mu[0]["dur"] if mu else "-"} s)')
    ok(page.locator('.cs-clip').count() == 5, 'se ven 5 clips en la línea de tiempo')

    page.evaluate("() => { CsUI.estado().sel = []; CsUI.irA(1); }")
    page.keyboard.press('s'); page.wait_for_timeout(200)
    n1 = len(page.evaluate(CLIPS))
    ok(n1 == 8, f'S divide en el cabezal todo lo que cruza ({n1} clips)')
    page.keyboard.press('Control+z'); page.wait_for_timeout(200)
    ok(len(page.evaluate(CLIPS)) == 5, 'Ctrl+Z deshace')
    page.keyboard.press('Control+Shift+z'); page.wait_for_timeout(200)
    ok(len(page.evaluate(CLIPS)) == 8, 'Ctrl+Shift+Z rehace')
    page.keyboard.press('Control+z'); page.wait_for_timeout(200)

    # mover arrastrando: la tercera foto pasa a 7 s
    zoom = page.evaluate("() => CsUI.estado().zoom")
    f3 = page.locator('.cs-clip.t-imagen').nth(2); bb = f3.bounding_box()
    page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + 20); page.mouse.down()
    page.mouse.move(bb['x'] + bb['width'] / 2 + 3 * zoom, bb['y'] + 20, steps=10); page.mouse.up(); page.wait_for_timeout(300)
    c = page.evaluate(CLIPS); fotos = [x for x in c if x['tipo'] == 'imagen']
    ok(abs(fotos[2]['inicio'] - 7) < 0.05, f'arrastrar mueve el clip ({fotos[2]["inicio"]} s)')
    # imán: arrastrar cerca del final de la segunda foto lo pega
    bb = page.locator('.cs-clip.t-imagen').nth(2).bounding_box()
    page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + 20); page.mouse.down()
    page.mouse.move(bb['x'] + bb['width'] / 2 - 2.95 * zoom, bb['y'] + 20, steps=10); page.mouse.up(); page.wait_for_timeout(300)
    fotos = [x for x in page.evaluate(CLIPS) if x['tipo'] == 'imagen']
    ok(fotos[2]['inicio'] == 4, f'el imán lo pega al final de la foto anterior ({fotos[2]["inicio"]} s)')
    # recortar el borde final de la primera foto: 2 s → 1.5 s
    page.locator('.cs-clip.t-imagen').first.click(); page.wait_for_timeout(150)
    bb = page.locator('.cs-clip.t-imagen').first.bounding_box()
    page.mouse.move(bb['x'] + bb['width'] - 3, bb['y'] + 15); page.mouse.down()
    page.mouse.move(bb['x'] + bb['width'] - 3 - 0.5 * zoom, bb['y'] + 15, steps=6); page.mouse.up(); page.wait_for_timeout(300)
    fotos = [x for x in page.evaluate(CLIPS) if x['tipo'] == 'imagen']
    ok(abs(fotos[0]['dur'] - 1.5) < 0.05, f'recortar el borde cambia la duración ({fotos[0]["dur"]} s)')
    # herramienta de corte
    page.keyboard.press('c'); page.wait_for_timeout(100)
    bb = page.locator('.cs-clip.t-imagen').nth(1).bounding_box()
    page.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + 20); page.wait_for_timeout(300)
    fotos = [x for x in page.evaluate(CLIPS) if x['tipo'] == 'imagen']
    ok(len(fotos) == 4 and abs(fotos[1]['dur'] - 1) < 0.05, f'la herramienta de corte parte el clip donde se toca ({[f["dur"] for f in fotos]})')
    page.keyboard.press('v')
    page.keyboard.press('Control+z'); page.wait_for_timeout(150)
    # pista bloqueada
    page.locator('.cs-fila[data-pista]').nth(1).locator('[data-a=pistaCandado]').click(); page.wait_for_timeout(200)
    antes = page.evaluate(CLIPS)
    bb = page.locator('.cs-clip.t-imagen').first.bounding_box()
    page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + 20); page.mouse.down(); page.mouse.move(bb['x'] + 300, bb['y'] + 20, steps=6); page.mouse.up(); page.wait_for_timeout(200)
    page.evaluate("() => { CsUI.estado().sel = [CsUI.estado().P.clips.find(c => c.tipo === 'imagen').id]; }"); page.keyboard.press('Delete'); page.wait_for_timeout(200)
    ok(page.evaluate(CLIPS) == antes, 'pista bloqueada: no se mueve ni se borra nada')
    page.locator('.cs-fila[data-pista]').nth(1).locator('[data-a=pistaCandado]').click(); page.wait_for_timeout(200)
    # menú contextual
    page.locator('.cs-clip.t-texto').click(button='right'); page.wait_for_timeout(150)
    ok(page.locator('#csMenu:not([hidden]) button').count() == 5, 'clic derecho abre el menú del clip')
    page.click('#csMenu [data-a=duplicar]'); page.wait_for_timeout(200)
    ok(len([x for x in page.evaluate(CLIPS) if x['tipo'] == 'texto']) == 2, 'duplicar desde el menú')
    page.keyboard.press('Delete'); page.wait_for_timeout(200)
    # inspector: cambiar el texto y su tamaño
    page.locator('.cs-clip.t-texto').click(); page.wait_for_timeout(200)
    page.fill('#csInspector textarea[data-c="texto.contenido"]', 'REBAJAS'); page.locator('#csInspector textarea').dispatch_event('change')
    page.fill('#csInspector input[data-c="texto.tam"]', '140'); page.locator('#csInspector input[data-c="texto.tam"]').dispatch_event('change'); page.wait_for_timeout(200)
    t = page.evaluate("() => CsUI.estado().P.clips.find(c => c.tipo === 'texto').texto")
    ok(t['contenido'] == 'REBAJAS' and t['tam'] == 140, 'el inspector cambia el texto y su tamaño')
    page.evaluate("() => document.activeElement?.blur()"); page.keyboard.press('Control+z'); page.wait_for_timeout(150)
    ok(page.evaluate("() => CsUI.estado().P.clips.find(c => c.tipo === 'texto').texto.tam") == 170, 'y cada ajuste se puede deshacer')
    page.keyboard.press('Control+y'); page.wait_for_timeout(150)
    # mover el texto en el monitor
    page.evaluate("() => CsUI.irA(0.5)"); page.wait_for_timeout(400)
    cv = page.locator('#csLienzo').bounding_box()
    page.mouse.move(cv['x'] + cv['width'] / 2, cv['y'] + cv['height'] / 2); page.mouse.down()
    page.mouse.move(cv['x'] + cv['width'] / 2, cv['y'] + cv['height'] / 2 - cv['height'] / 4, steps=6); page.mouse.up(); page.wait_for_timeout(200)
    ty = page.evaluate("() => CsUI.estado().P.clips.find(c => c.tipo === 'texto').t.y")
    ok(ty < -300, f'arrastrar en el monitor mueve el texto ({ty}px)')
    # marcas, zoom
    page.evaluate("() => CsUI.irA(1)"); page.keyboard.press('i'); page.evaluate("() => CsUI.irA(4)"); page.keyboard.press('o'); page.wait_for_timeout(100)
    ok(page.evaluate("() => CsUI.estado().P.marcas") == {'entrada': 1, 'salida': 4}, 'I y O marcan entrada y salida')
    z0 = page.evaluate("() => CsUI.estado().zoom"); page.keyboard.press('+'); z1 = page.evaluate("() => CsUI.estado().zoom")
    ok(z1 > z0, 'zoom de la línea de tiempo')
    page.keyboard.press('-')
    # reproducir avanza el cabezal
    page.evaluate("() => { CsUI.irA(0); document.activeElement?.blur(); }"); page.wait_for_timeout(2000); page.keyboard.press(' '); page.wait_for_timeout(1300); page.keyboard.press(' ')
    tt = page.evaluate("() => CsUI.estado().t")
    ok(0.6 < tt < 2.5, f'Espacio reproduce y pausa ({tt:.2f} s)')
    ok(page.evaluate("() => { const c = document.querySelector('#csLienzo'); const d = c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data; return d[0] + d[1] + d[2] > 30; }"), 'el monitor muestra la imagen')

    # ── 3. Archivos propios ──────────────────────────────────
    page.click('[data-a=tabMedios][data-v=archivos]'); page.wait_for_timeout(300)
    page.set_input_files('#csImportar', FALSO); page.wait_for_timeout(2500)
    ok(not [m for m in page.evaluate("() => CsUI.estado().P.medios") if m['origen'] == 'local'], 'un archivo falso con extensión .mp4 se rechaza')
    page.set_input_files('#csImportar', VIDEO); page.wait_for_timeout(3000)
    m = [m for m in page.evaluate("() => CsUI.estado().P.medios") if m['origen'] == 'local']
    ok(len(m) == 1 and m[0]['tipo'] == 'video' and abs(m[0]['dur'] - 4) < .1 and m[0]['w'] == 640, f'video real importado con su duración y tamaño')
    ok(page.evaluate("async () => (await CsMedios.archivos()).length") == 1, 'queda guardado en este equipo (no se sube)')
    ok('subir-cloudinary' not in guardados['llamadas'] and 'ig-firma-video' not in guardados['llamadas'], 'nada se sube a Cloudinary sin pedirlo')
    page.evaluate("() => { CsUI.estado().sel = []; CsUI.irA(0); }")
    page.locator('[data-a=agregarMedio]').first.click(); page.wait_for_timeout(800)
    v = [x for x in page.evaluate(CLIPS) if x['tipo'] == 'video']
    ok(len(v) == 1 and v[0]['inicio'] == 0 and v[0]['pista'] not in ('Video 1', 'Texto'), f'con la pista ocupada, el video va como capa en una pista nueva ({v[0]["pista"] if v else "-"})')
    page.evaluate("() => { const P = CsUI.estado().P, c = P.clips.find(c => c.tipo === 'video'); CsModelo.ajustarClip(P, c.id, { dur: 2, t: { escala: 0.5, ajuste: 'contener' } }); }")

    # ── 4. Exportar ──────────────────────────────────────────
    r = exportar(page, {'resolucion': '720', 'fps': 30, 'calidad': 'alta', 'audio': True, 'usarMarcas': False})
    ok(r['estado'] == 'listo' and r['motor'] == 'worker', f'exporta en segundo plano (worker) {r}')
    if r['estado'] == 'listo':
        ruta = bajar(page, 'worker.mp4'); st, err = sondear(ruta)
        vs = [s for s in st if s['codec_type'] == 'video']; au = [s for s in st if s['codec_type'] == 'audio']
        ok(vs and vs[0]['codec_name'] == 'h264' and vs[0]['width'] == 720 and vs[0]['height'] == 1280 and int(vs[0]['nb_frames']) == r['cuadros'] == 180, f'MP4 H.264 720×1280 con 180 cuadros (6 s × 30) {vs}')
        ok(au and au[0]['codec_name'] in ('aac', 'opus'), f'con audio ({au[0]["codec_name"] if au else "no"})')
        ok(not err, 'se decodifica completo sin errores' + (': ' + err[:120] if err else ''))
        px = color_en(ruta, 0.5, 360, 640)
        ok(px[1] > 150 and px[0] < 120 and px[2] < 120, f'en 0.5 s se ve el video importado (verde) al centro {px}')
        px = color_en(ruta, 3, 360, 640)
        ok(px != (0, 0, 0) and not (px[1] > 150 and px[0] < 120), f'en 3 s ya terminó el video y se ve la foto {px}')
    page.click('[data-a=cerrarModal]')
    r = exportar(page, {'resolucion': '720', 'fps': 60, 'usarMarcas': True, 'audio': True})
    ok(r['estado'] == 'listo' and r['cuadros'] == 180 and r['fps'] == 60, f'60 fps entre las marcas (3 s × 60 = 180 cuadros) {r}')
    if r['estado'] == 'listo':
        st, err = sondear(bajar(page, 'marcas60.mp4'))
        vs = [s for s in st if s['codec_type'] == 'video']
        ok(vs and vs[0]['r_frame_rate'] == '60/1' and not err, f'ffprobe: 60 fps y sin errores ({vs[0]["r_frame_rate"] if vs else "-"})')
    page.click('[data-a=cerrarModal]')
    page.evaluate("() => CsExportar.ponerWorker('js/dist/noexiste.js')")
    r = exportar(page, {'resolucion': '720', 'fps': 24, 'usarMarcas': False, 'audio': False})
    ok(r['estado'] == 'listo' and r['motor'] == 'panel' and not r['audio'], f'sin worker exporta en la página, y sin audio si se pide {r}')
    if r['estado'] == 'listo':
        st, err = sondear(bajar(page, 'panel.mp4'))
        ok(len(st) == 1 and st[0]['r_frame_rate'] == '24/1' and int(st[0]['nb_frames']) == 144 and not err, f'MP4 de respaldo: 24 fps, 144 cuadros, solo video {st}')
    page.click('[data-a=cerrarModal]')
    page.evaluate("() => CsExportar.ponerWorker(JSON.parse(document.getElementById('csPaquetes').textContent).worker)")
    page.evaluate("() => CsUI.ACC.exportar()"); page.wait_for_timeout(1200)
    page.evaluate("() => { Object.assign(CsUI.estado().exp, { resolucion: '1080', fps: 30 }); CsUI.ACC.exportarYa(); }"); page.wait_for_timeout(1200)
    page.click('[data-a=cancelarExp]')
    page.wait_for_function("() => CsUI.estado().exp.estado !== 'creando'", timeout=60000)
    r = page.evaluate("() => ({ e: CsUI.estado().exp.estado, c: CsUI.estado().exp.cancelado })")
    rec = page.evaluate("async () => (await CsProyectos.leerRecuperacion())?.motivo")
    ok(r == {'e': 'error', 'c': True} and rec == 'exportar-cancelado', f'cancelar detiene la exportación y deja copia de recuperación {r} {rec}')
    ok(page.evaluate("() => !CsExportar.ocupado()"), 'y se puede volver a exportar')
    page.click('[data-a=cerrarModal]')
    opciones = page.evaluate("() => [...document.querySelectorAll('[data-e]')].length")
    page.evaluate("() => CsUI.ACC.exportar()"); page.wait_for_timeout(1500)
    txt = page.inner_text('#csModal')
    ok('H.265, WebM, 1440p y 4K llegan en la fase de exportación profesional' in txt, 'no ofrece formatos que todavía no existen (H.265, WebM, 4K): lo dice')
    page.click('[data-a=cerrarModal]')

    # ── 5. Subida manual a Cloudinary ────────────────────────
    page.evaluate("() => { window.uiConfirm = async o => { window.__conf = o.mensaje; return true; }; }")
    page.locator('[data-a=subirNube]').first.click(); page.wait_for_timeout(1500)
    conf = page.evaluate("() => window.__conf || ''")
    ok('MB' in conf and 'almacenamiento' in conf, f'antes de subir dice el tamaño y el consumo ({conf[:80]}…)')
    mv = [m for m in page.evaluate("() => CsUI.estado().P.medios") if m['tipo'] == 'video'][0]
    ok('subir-cloudinary' in guardados['llamadas'] and mv['origen'] == 'nube' and mv['url'].startswith('https://res.cloudinary.com/'), 'la subida manual deja el video en la nube')

    # ── 6. Guardar, abrir, versiones, .json ──────────────────
    page.fill('#csNombre', 'Prueba V61'); page.keyboard.press('Control+s'); page.wait_for_timeout(1200)
    ok(len(guardados['estudio']) == 1 and guardados['estudio'][0]['nombre'] == 'Prueba V61' and not guardados['proyectos'], 'Ctrl+S guarda en el servidor como proyecto del editor (separado del Modo rápido)')
    s = json.dumps(guardados['estudio'][0]) if guardados['estudio'] else ''
    ok(len(s) < 150000 and 'blob:' not in s and 'data:' not in s, f'se guarda la edición, no los archivos ({len(s)} bytes)')
    nclips = len(page.evaluate(CLIPS))
    page.evaluate("() => { window.uiConfirm = async () => true; }")
    page.click('[data-a=proyectos]'); page.wait_for_timeout(800)
    page.click('#csModal [data-a=nuevo]'); page.wait_for_timeout(800)
    ok(len(page.evaluate(CLIPS)) == 0, 'proyecto nuevo')
    page.click('[data-a=proyectos]'); page.wait_for_timeout(800)
    page.locator('#csModal [data-a=abrirProy]').first.click(); page.wait_for_timeout(800)
    ok(len(page.evaluate(CLIPS)) == nclips and page.input_value('#csNombre') == 'Prueba V61', 'abrir lo deja como estaba')
    page.evaluate("() => { const P = CsUI.estado().P; CsUI.cambio('x', P => CsModelo.borrar(P, [P.clips[0].id])); }"); page.keyboard.press('Control+s'); page.wait_for_timeout(1000)
    page.click('[data-a=proyectos]'); page.wait_for_timeout(800)
    nv = page.locator('#csModal [data-a=abrirVersion]').count()
    ok(nv >= 2, f'cada guardado deja una versión ({nv})')
    page.locator('#csModal [data-a=abrirVersion]').last.click(); page.wait_for_timeout(500)
    ok(len(page.evaluate(CLIPS)) == nclips, 'volver a una versión anterior')
    with page.expect_download() as d:
        page.click('[data-a=proyectos]'); page.wait_for_timeout(600); page.click('#csModal [data-a=exportarProy]')
    archivo = os.path.join(TMP, 'proy.json'); d.value.save_as(archivo)
    pj = json.load(open(archivo))
    ok(pj.get('v') == 2 and len(pj.get('clips', [])) == nclips, 'exportar el proyecto a .json')
    page.click('#csModal [data-a=cerrarModal]')
    page.evaluate("() => CsUI.ACC.nuevo()"); page.wait_for_timeout(600)
    page.click('[data-a=proyectos]'); page.wait_for_timeout(600)
    page.set_input_files('#csImportarProy', archivo); page.wait_for_timeout(1000)
    ok(len(page.evaluate(CLIPS)) == nclips, 'importar el .json')

    # ── 7. Modo rápido → editor ──────────────────────────────
    page.click('[data-a=cerrar]'); page.wait_for_timeout(300)
    ok(page.evaluate("() => document.querySelector('#csRaiz').hidden && IG.vista === 'reels' && document.querySelectorAll('.rle-pasos button').length === 7"), 'cerrar vuelve al Modo rápido de 7 pasos, intacto')
    esc = page.evaluate("() => IG.reel.escenas.length")
    page.click('text=Llevar este Reel al editor'); page.wait_for_timeout(3500)
    info = page.evaluate("""() => { const P = CsUI.estado().P, n = k => P.clips.filter(c => c.pista === P.pistas[k].id);
      const nombres = rlArmado(RL.prep).items.map(it => it.orig.nombre);
      return { fotos: n(1).filter(c => c.tipo === 'imagen').length, textos: n(0).length, color: n(1).filter(c => c.tipo === 'color').length,
        nombres: nombres.every(x => P.clips.some(c => c.tipo === 'texto' && c.texto.contenido.includes(x))), dur: CsModelo.duracion(P), total: rlArmado(RL.prep).linea.total }; }""")
    ok(info['fotos'] >= esc and info['color'] == 2 and info['nombres'], f'el Reel pasa a la línea de tiempo: fotos, intro y cierre, y textos con los datos reales de cada prenda {info}')
    ok(abs(info['dur'] - info['total']) < 0.2, f'misma duración que en el Modo rápido ({info["dur"]} s vs {info["total"]:.2f} s)')
    ok(page.evaluate("() => IG.reel.escenas.length") == esc, 'el Modo rápido no cambia al convertir')

    # ── 8. Recuperación al recargar ──────────────────────────
    page.evaluate("() => CsUI.cambio('marca', P => { P.nombre = 'Sin guardar'; CsModelo.borrar(P, [P.clips[0].id]); })"); page.wait_for_timeout(1500)
    n_antes = len(page.evaluate(CLIPS))
    page.reload(wait_until='load'); page.wait_for_timeout(2500)
    page.evaluate(FOTOS_JS); page.wait_for_timeout(600); page.evaluate("() => igVista('reels')"); page.wait_for_timeout(1500)
    page.evaluate("() => csAbrir()"); page.wait_for_selector('.cs-recup', timeout=10000)
    ok(page.locator('.cs-recup [data-a=recuperar]').count() == 1, 'al volver a abrir ofrece recuperar lo que no se guardó')
    page.click('.cs-recup [data-a=recuperar]'); page.wait_for_timeout(500)
    ok(len(page.evaluate(CLIPS)) == n_antes and page.input_value('#csNombre') == 'Sin guardar', 'recuperar deja todo como estaba')

    ok(not [e for e in errs if 'noexiste' not in e and 'garbage collected' not in e], f'sin errores en la página {errs[:3]}')
    ctx.close()

    # ── 9. Celular ───────────────────────────────────────────
    ctx, _ = nuevo_ctx(b, movil=True)
    page, errs, _ = abrir_pagina(ctx)
    page.evaluate("() => csAbrir({ desdeModoRapido: true })"); page.wait_for_selector('.cs-clip', timeout=15000); page.wait_for_timeout(800)
    ok(page.evaluate("() => document.querySelector('#csRaiz').dataset.movil === '1'"), 'celular: abre la versión táctil')
    for vista in ['linea', 'medios', 'editar']:
        page.click(f'#csTabs [data-v={vista}]'); page.wait_for_timeout(300)
        w = page.evaluate("() => Math.max(document.documentElement.scrollWidth, document.querySelector('#csRaiz').scrollWidth)")
        ok(w <= 390, f'celular ({vista}): sin desborde horizontal ({w}px)')
    page.click('#csTabs [data-v=linea]'); page.wait_for_timeout(300)
    tabs = page.evaluate("() => [...document.querySelectorAll('#csTabs button')].map(b => b.getBoundingClientRect().height)")
    ok(len(tabs) == 4 and min(tabs) >= 44, f'celular: 4 pestañas grandes ({tabs})')
    bt = page.evaluate("() => [...document.querySelectorAll('.cs-transporte button, .cs-herr button')].map(b => b.getBoundingClientRect()).filter(r => r.width).map(r => Math.min(r.width, r.height))")
    ok(min(bt) >= 38, f'celular: botones de al menos 38px ({min(bt)})')
    cv = page.locator('#csLienzo').bounding_box(); ln = page.locator('#csLinea').bounding_box()
    ok(cv['y'] + cv['height'] <= ln['y'] + 1 and ln['height'] > 150, 'celular: monitor arriba y línea de tiempo abajo')
    page.locator('.cs-clip.t-texto').nth(1).tap(); page.wait_for_timeout(200)
    page.click('#csTabs [data-v=editar]'); page.wait_for_timeout(300)
    ok(page.locator('#csInspector textarea[data-c="texto.contenido"]').is_visible(), 'celular: tocar un clip y "Editar" muestra sus ajustes')
    page.click('#csTabs [data-v=exportar]'); page.wait_for_timeout(1500)
    ok(page.locator('#csModal [data-a=exportarYa]').is_visible(), 'celular: la pestaña Exportar abre las opciones')
    ok(not errs, f'celular: sin errores {errs[:2]}')
    ctx.close()
    b.close()

n = sum(1 for c, _ in res if c)
print(f'\nRESULTADO: {n} de {len(res)} pruebas pasaron')
