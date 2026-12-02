# Pruebas v62 · Modo Diseño del Creative Studio en navegador (Chromium + el panel real).
#  - Se descarga aparte: entrar al panel o abrir el editor de video no baja js/dist/creativodiseno.js.
#  - Flujo rápido: Nuevo → plantilla → prenda → formatos → Crear; cuánto tarda.
#  - Las 8 plantillas se exportan en 4:5, 9:16 y 1:1; la foto de la prenda sale con sus colores.
#  - Mesa: seleccionar, mover con imán, cambiar tamaño, girar, deshacer; textos que cambian en todos
#    los formatos; elementos (QR, sellos, logo); formato libre.
#  - Exportar: PNG, JPG, 2×, ZIP con todos los formatos; si una foto no carga, no exporta nada.
#  - Publicar: sube la imagen y la manda tal cual (sin portada de plantilla del servidor).
#  - Guardar en el servidor y volver a abrir desde "Diseños"; aviso de prenda vendida.
#  - Cambiar entre Video y Diseño; celular sin desbordes y con botones grandes.
# Requiere el servidor de pruebas: node pruebas/correr.mjs --servidor
import json, re, os, base64, tempfile, time, zipfile, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

BASE = 'http://127.0.0.1:8766/'
ADMIN = json.dumps({'id': 1, 'username': 'admin', 'role': 'admin', 'sessionToken': 'TA', 'bazarId': None})
res = []
def ok(c, m):
    res.append((bool(c), m)); print(('PASS ' if c else 'FAIL ') + m)

TMP = tempfile.mkdtemp(prefix='v62-')
colores = [(120, 72, 48), (40, 62, 98), (30, 30, 30), (140, 40, 70), (60, 95, 60), (170, 110, 40)]
for i in range(6):
    for j in range(3):
        im = Image.new('RGB', (1080, 1440), (225 - j * 20, 215, 200)); d = ImageDraw.Draw(im)
        d.rectangle([320, 290, 760, 1150], fill=colores[i]); im.save(f'{TMP}/p{i + 1}-{j + 1}.jpg', quality=92)

EST = {'bazarId': 1, 'conectado': True, 'config': {}, 'defaults': {}, 'perfil': {'username': 'stiimpys'}, 'token': {}, 'pagos': 'x'}
PREP_JS = """() => { const l = getDB().filter(x => !x.vendido && !x.oculto); l.forEach(p => p.apartada = false);
  l.slice(0, 6).forEach((x, i) => { x.imagenes = [1, 2, 3].map(j => `https://res.cloudinary.com/demo/image/upload/v1/bazar/p${i + 1}-${j}.jpg`); x.creadoEn = '2099-01-0' + (9 - i); });
  l[0].precioAnterior = Number(l[0].precio_venta) + 200; l[0].medidas = { largo: 72, ancho: 56 }; l[0].estado = '9/10'; l[2].apartada = true;
  getDrops().push({ id: 'drv62', nombre: 'Drop Invierno', fecha: new Date(Date.now() + 3 * 864e5).toISOString(), prendas: [l[1].id], publicado: false }); }"""

def nuevo_ctx(b, movil=False, guardados=None, fallar_fotos=False):
    ctx = b.new_context(viewport={'width': 390, 'height': 844} if movil else {'width': 1440, 'height': 950}, device_scale_factor=2 if movil else 1, is_mobile=movil, has_touch=movil, accept_downloads=True)
    ctx.add_cookies([{'name': 'sesion', 'value': 'TA', 'url': BASE}])
    ctx.add_init_script(f"localStorage.setItem('stiimpys_session', {json.dumps(ADMIN)});")
    g = guardados if guardados is not None else {'diseno': [], 'llamadas': [], 'publicar': [], 'upload': []}
    def foto(route):
        m = re.search(r'/(p\d+-\d+)\.jpg', route.request.url)
        if fallar_fotos and m and m.group(1) == 'p2-1': return route.fulfill(status=404, body='no')
        route.fulfill(status=200, path=f"{TMP}/{m.group(1) if m else 'p1-1'}.jpg", headers={'Access-Control-Allow-Origin': '*', 'Content-Type': 'image/jpeg'})
    ctx.route(re.compile(r'https://res\.cloudinary\.com/.*'), foto)
    def ig(route):
        o = re.search(r'op=([\w-]+)', route.request.url).group(1)
        cuerpo = route.request.post_data_json if route.request.method == 'POST' else None
        g['llamadas'].append(o)
        if o == 'ig-reel-proyecto' and cuerpo and cuerpo.get('tipo') == 'diseno':
            d = {**cuerpo['datos'], 'id': cuerpo['id'], 'nombre': cuerpo.get('nombre'), 'actualizado': '2026-11-23T10:00:00Z'}
            g['diseno'][:] = [x for x in g['diseno'] if x['id'] != cuerpo['id']] + [d]
        if o == 'ig-reel-proyecto-borrar' and cuerpo: g['diseno'][:] = [x for x in g['diseno'] if x['id'] != cuerpo['id']]
        if o == 'ig-publicar': g['publicar'].append(cuerpo)
        r = {'ig-estado': EST, 'ig-reel-proyectos': {'proyectos': [], 'plantillas': [], 'estudio': [], 'diseno': g['diseno']}, 'ig-reel-proyecto': {'ok': True},
             'ig-publicar': {'ok': True, 'permalink': 'https://instagram.com/p/abc'}}.get(o, {'posts': []})
        route.fulfill(status=200, content_type='application/json', body=json.dumps(r))
    ctx.route(re.compile(r'.*/api/acciones\?op=ig-.*'), ig)
    def upload(route):
        f = (route.request.post_data_json or {}).get('file', '')
        g['upload'].append(f[:40])
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'url': 'https://res.cloudinary.com/demo/image/upload/v1/diseno.jpg'}))
    ctx.route(re.compile(r'.*/api/upload$'), upload)
    return ctx, g

def abrir_pagina(ctx):
    page = ctx.new_page(); errs = []; js = []
    page.on('pageerror', lambda x: errs.append(str(x)[:200]))
    page.on('console', lambda m: errs.append('console: ' + m.text[:160]) if m.type == 'error' and 'avisos:' not in m.text else None)
    page.on('request', lambda r: js.append(r.url) if 'creativo' in r.url else None)
    page.on('dialog', lambda d: d.accept())
    page.goto(BASE + 'admin.html', wait_until='load'); page.wait_for_timeout(2500)
    page.evaluate(PREP_JS)
    return page, errs, js

def blob_b64(page, expr):
    return base64.b64decode(page.evaluate("async () => { const b = new Uint8Array(await (" + expr + ").arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }"))

def crear(page, plantilla='nuevo', prendas=(0,), variante=None):
    page.click('#cdRaiz [data-a="nuevo"]'); page.wait_for_timeout(200)
    page.click(f'[data-a="asPlantilla"][data-v="{plantilla}"]'); page.wait_for_timeout(200)
    for i in prendas: page.click(f'.cd-as-p >> nth={i}')
    page.click('[data-a="asSiguiente"]'); page.wait_for_timeout(150)
    if variante: page.click(f'[data-a="asVariante"][data-v="{variante}"]')
    page.click('[data-a="asCrear"]'); page.wait_for_timeout(1500)

DOC = "() => JSON.parse(JSON.stringify(CsDisenoUI.S.d))"

with sync_playwright() as p:
    b = p.chromium.launch()

    # ── 1. Carga aparte y flujo rápido ───────────────────────
    ctx, g = nuevo_ctx(b); page, errs, js = abrir_pagina(ctx)
    ok(not any('creativodiseno' in u for u in js), 'entrar al panel no descarga el Modo Diseño')
    page.evaluate("() => csAbrir()"); page.wait_for_timeout(2000)
    ok(not any('creativodiseno' in u for u in js) and page.is_visible('#csRaiz [data-a="aDiseno"]'), 'el editor de video tampoco; su barra tiene el botón "Diseño"')
    t0 = time.time()
    page.click('#csRaiz [data-a="aDiseno"]'); page.wait_for_timeout(1500)
    ok(any('creativodiseno' in u for u in js) and page.is_visible('#cdRaiz') and page.is_hidden('#csRaiz'), 'al tocar "Diseño" se descarga y se abre, y el editor de video se oculta')
    ok(page.is_visible('.cd-asistente'), 'sin diseño abierto, arranca el asistente "Nuevo diseño"')
    precio_ok = page.evaluate("() => CsPlantillas.estado(CsPlantillas.porId('precio')).ok")
    ok(precio_ok, '"Precio especial" disponible porque una prenda tiene precio anterior guardado')
    page.click('[data-a="asPlantilla"][data-v="nuevo"]'); page.click('.cd-as-p >> nth=1'); page.click('[data-a="asSiguiente"]'); page.click('[data-a="asCrear"]')
    page.wait_for_function("() => CsDisenoUI.S.d && Object.values(CsDisenoUI.S.estados || {}).every(e => e === 'ok')", timeout=15000)
    seg = time.time() - t0
    d = page.evaluate(DOC)
    ok(list(d['lienzos'].keys()) == ['4:5', '9:16', '1:1'], 'se crean 4:5, 9:16 y 1:1 a la vez')
    ok(seg < 20, f'del botón a un post listo y dibujado: {seg:.1f} s (meta: menos de 2 minutos)')
    nombre_txt = page.evaluate("() => { const c = CsDisenoUI.S.d.lienzos['4:5'].capas.find(c => c.rol === 'nombre'); return CsDiseno.resolver(c.texto, c.prenda, { prendas: CsDiseno.prendasDe(CsDisenoUI.S.d) }); }")
    real = page.evaluate("() => { const id = CsDisenoUI.S.d.prendas[0]; return getDB().find(p => String(p.id) === id).nombre; }")
    ok(nombre_txt == real, f'los datos salen del inventario ("{real}")')

    # ── 2. Mesa: mover, imán, tamaño, girar, deshacer ────────
    caja = page.locator('#cdSel').bounding_box(); e = caja['width'] / 1080
    n = next(c for c in d['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')
    x0, y0 = caja['x'] + (n['x'] + 40) * e, caja['y'] + (n['y'] + 30) * e
    page.mouse.click(x0, y0); page.wait_for_timeout(100)
    ok(page.evaluate("() => CsDisenoUI.S.sel.length === 1 && CsDiseno.buscar(CsDisenoUI.S.d, CsDisenoUI.S.sel[0]).rol === 'nombre'"), 'tocar un texto en la mesa lo selecciona')
    page.mouse.move(x0, y0); page.mouse.down(); page.mouse.move(x0 + 5, y0 - 60, steps=6); page.mouse.up()
    n2 = next(c for c in page.evaluate(DOC)['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')
    ok(n2['y'] < n['y'] - 30 and n2['x'] == n['x'], f'arrastrar la mueve; el imán la deja alineada al margen (x {n2["x"]})')
    page.keyboard.press('Control+z')
    ok(next(c for c in page.evaluate(DOC)['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')['y'] == n['y'], 'Ctrl+Z la regresa (un solo paso)')
    sx, sy = caja['x'] + (n['x'] + n['w']) * e, caja['y'] + (n['y'] + n['h']) * e
    page.mouse.move(sx, sy); page.mouse.down(); page.mouse.move(sx - 80, sy + 10, steps=4); page.mouse.up()
    n3 = next(c for c in page.evaluate(DOC)['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')
    ok(n3['w'] < n['w'] - 60 and n3['x'] == n['x'] and n3['y'] == n['y'], 'la manija de la esquina cambia el tamaño sin mover el lado opuesto')
    cx, cy = caja['x'] + (n3['x'] + n3['w'] / 2) * e, caja['y'] + n3['y'] * e - 36
    page.mouse.move(cx, cy); page.mouse.down(); page.mouse.move(cx + 200, cy + 60, steps=5); page.mouse.up()
    rot = next(c for c in page.evaluate(DOC)['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')['rot']
    ok(abs(rot) > 5, f'la manija de arriba la gira ({rot}°)')
    page.keyboard.press('Control+z'); page.keyboard.press('Control+z')
    xa = next(c for c in page.evaluate(DOC)['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')['x']
    page.keyboard.press('ArrowLeft'); page.keyboard.press('Shift+ArrowLeft')
    ok(next(c for c in page.evaluate(DOC)['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')['x'] == xa - 11, 'flechas: 1 px; con Shift, 10 px')
    page.keyboard.press('Control+z'); page.keyboard.press('Control+z')

    # ── 3. Textos ligados y en todos los formatos ────────────
    page.fill('#cdTexto', '{nombre} · edición especial'); page.locator('#cdTexto').blur(); page.wait_for_timeout(150)
    d = page.evaluate(DOC)
    ok(all(next(c for c in d['lienzos'][f]['capas'] if c['rol'] == 'nombre')['texto'] == '{nombre} · edición especial' for f in d['lienzos']), 'un texto cambiado se cambia en los 3 formatos')
    ok('Ligado al inventario' in page.text_content('#cdDer'), 'el inspector dice que el texto está ligado y cómo se ve')
    page.click('[data-a="desligar"]')
    t = next(c for c in page.evaluate(DOC)['lienzos']['9:16']['capas'] if c['rol'] == 'nombre')['texto']
    ok('{' not in t and real in t, 'desligar deja el texto fijo en todos los formatos')
    page.click('[data-a="campo"][data-v="talla"]')
    ok('{talla}' in next(c for c in page.evaluate(DOC)['lienzos']['4:5']['capas'] if c['rol'] == 'nombre')['texto'], 'los botones de campos insertan {talla}, {precio}…')
    page.keyboard.press('Escape')

    # ── 4. Elementos ─────────────────────────────────────────
    page.click('[data-a="tab"][data-v="elementos"]')
    for k in ['qrPrenda', 'selloEstado', 'badgeAntes', 'logoNegro', 'marco', 'texto:titulo']: page.click(f'[data-a="elemento"][data-v="{k}"]')
    page.wait_for_timeout(600)
    d = page.evaluate(DOC); tipos = [c['tipo'] for c in d['lienzos']['4:5']['capas']]
    ok(all(t in tipos for t in ['qr', 'sello', 'badge', 'logo', 'forma']), 'agrega QR, sello, etiqueta, logo, forma y texto con estilo de marca')
    ok(page.evaluate("() => Object.values(CsDisenoUI.S.estados).every(e => e === 'ok')"), 'todas las capas se dibujan')
    qr = page.evaluate("() => { const c = CsDisenoUI.S.d.lienzos['4:5'].capas.find(c => c.tipo === 'qr'); return CsDisenoMotor.urlQR(c, { prendas: CsDiseno.prendasDe(CsDisenoUI.S.d), kit: CsMarca.kit(), medio: 'post' }); }")
    ok(re.match(r'^https://stiimpys\.store/prenda\.html\?id=\d+&utm_source=qr&utm_medium=post$', qr), 'el QR lleva a la prenda con origen "qr" (' + qr + ')')
    frases = page.eval_on_selector_all('[data-a="frase"]', 'els => els.map(e => e.textContent)')
    ok('Apártala antes que alguien más' in frases and not any('hoy' in f.lower() for f in frases), 'frases verdaderas de la prenda: ' + ' | '.join(frases))
    antes = len(d['lienzos']['4:5']['capas'])
    for _ in range(6): page.keyboard.press('Control+z')
    ok(len(page.evaluate(DOC)['lienzos']['4:5']['capas']) == antes - 6, 'deshacer quita los elementos uno por uno')

    # ── 5. Formatos ──────────────────────────────────────────
    page.evaluate("() => { window.prompt = () => '1200x628'; }")
    page.select_option('#cdAgregarFormato', 'libre'); page.wait_for_timeout(600)
    d = page.evaluate(DOC); L = d['lienzos'][d['formato']]
    ok(d['formato'] == 'libre1' and L['w'] == 1200 and L['h'] == 628, 'medida libre 1200 × 628')
    ok(all(c['x'] >= 0 and c['y'] >= 0 and c['x'] + c['w'] <= L['w'] + 1 and c['y'] + c['h'] <= L['h'] + 1 for c in L['capas']), 'se acomoda la plantilla a lo ancho, todo dentro')
    page.click('[data-a="formato"][data-v="9:16"]'); page.wait_for_timeout(300)
    ok(page.evaluate("() => CsDisenoUI.S.d.formato") == '9:16', 'cambiar de formato con las pestañas')

    # ── 6. Guardar, biblioteca ───────────────────────────────
    page.fill('#cdNombre', 'Post de prueba v62')
    page.click('#cdRaiz [data-a="guardar"]'); page.wait_for_timeout(500)
    ok(len(g['diseno']) == 1 and g['diseno'][0]['nombre'] == 'Post de prueba v62', 'guardar manda el diseño al servidor (tipo diseno)')
    ok('data:image' not in json.dumps(g['diseno']), 'se guardan capas, no imágenes')

    # ── 7. Exportar ──────────────────────────────────────────
    page.click('#cdRaiz [data-a="exportar"]'); page.wait_for_timeout(300)
    with page.expect_download() as dl: page.click('[data-a="descargar"]')
    z = zipfile.ZipFile(dl.value.path())
    medidas = sorted(Image.open(io.BytesIO(z.read(nm))).size for nm in z.namelist())
    ok(z.testzip() is None and medidas == sorted([(1080, 1350), (1080, 1920), (1080, 1080), (1200, 628)]), 'ZIP válido con los 4 formatos a su medida: ' + str(medidas))
    ok('Listo' in page.text_content('#cdExpEstado'), 'el aviso dice lo que se exportó: ' + page.text_content('#cdExpEstado').strip()[:80])
    for f in ['4:5', '1:1', 'libre1']: page.uncheck(f'[data-exp-formato="{f}"]')
    page.click('[data-a="valor"][data-campo="expTipo"][data-v="jpg"]'); page.click('[data-a="valor"][data-campo="expEscala"][data-v="2"]')
    with page.expect_download() as dl: page.click('[data-a="descargar"]')
    im = Image.open(dl.value.path())
    ok(im.format == 'JPEG' and im.size == (2160, 3840) and dl.value.suggested_filename.endswith('9x16.jpg'), f'JPG al doble: {im.size} {dl.value.suggested_filename}')
    # color de la prenda intacto: el centro de la foto exportada es el color del archivo
    caps = page.evaluate("() => CsDisenoUI.S.d.lienzos['9:16'].capas.find(c => c.rol === 'foto')")
    px = im.convert('RGB').getpixel((int((caps['x'] + caps['w'] / 2) * 2), int((caps['y'] + caps['h'] / 2) * 2)))
    esperado = colores[1]
    ok(max(abs(a - b) for a, b in zip(px, esperado)) <= 6, f'la foto sale con los colores de la prenda ({px} ≈ {esperado})')

    # ── 8. Publicar ──────────────────────────────────────────
    page.select_option('#cdPubFormato', '4:5'); page.wait_for_timeout(150)
    cap = page.input_value('#cdCaption')
    ok(real in cap and 'stiimpys.store' in cap, 'texto del post sugerido con datos reales (editable)')
    page.click('[data-a="publicar"]'); page.wait_for_timeout(3000)
    pub = g['publicar'][-1] if g['publicar'] else {}
    ok(g['upload'] and g['upload'][-1].startswith('data:image/jpeg'), 'sube el diseño como JPG')
    ok(pub.get('tipo') == 'post' and pub.get('exacta') is True and 'plantilla' not in pub and pub.get('imagenes'), 'publica como post, tal cual (sin portada extra del servidor)')
    ok('Publicado' in page.text_content('#cdExpEstado'), 'dice que se publicó solo cuando Instagram responde')
    page.select_option('#cdPubFormato', '9:16'); page.wait_for_timeout(150)
    page.click('[data-a="publicar"]'); page.wait_for_timeout(2500)
    ok(g['publicar'][-1].get('tipo') == 'historia', '9:16 se publica como historia')
    page.click('[data-a="cerrarModal"]')

    # Biblioteca + prenda vendida
    page.evaluate("() => { const id = CsDisenoUI.S.d.prendas[0]; getDB().find(p => String(p.id) === id).vendido = true; CsDisenoUI.S.d = null; }")
    page.click('#cdRaiz [data-a="biblioteca"]'); page.wait_for_timeout(1200)
    ok('Post de prueba v62' in page.text_content('#cdBiblio') and 'ya se vendió' in page.text_content('#cdBiblio'), 'la biblioteca lista el diseño y avisa que la prenda ya se vendió')
    page.click('[data-a="abrirDiseno"]'); page.wait_for_timeout(1200)
    ok(page.evaluate("() => CsDisenoUI.S.d.nombre") == 'Post de prueba v62' and 'ya se vendió' in page.text_content('#cdAvisos'), 'se vuelve a abrir y la mesa muestra el aviso')

    # Volver a Video
    page.click('#cdRaiz [data-a="aVideo"]'); page.wait_for_timeout(1500)
    ok(page.is_visible('#csRaiz') and page.is_hidden('#cdRaiz'), 'el botón "Video" regresa al editor de video')
    ok(not errs, 'sin errores en la consola: ' + '; '.join(errs[:3]))
    ctx.close()

    # ── 9. Las 8 plantillas, cada formato ────────────────────
    ctx, g = nuevo_ctx(b); page, errs, js = abrir_pagina(ctx)
    page.evaluate("() => csAbrir({ modo: 'diseno' })"); page.wait_for_timeout(1500)
    r = page.evaluate("""async () => { const PL = CsPlantillas, D = CsDiseno, MO = CsDisenoMotor, K = CsMarca, out = [];
      for (const pl of PL.PLANTILLAS) { const st = PL.estado(pl); if (!st.ok) { out.push([pl.id, 'no', st.motivo]); continue; }
        const el = PL.elegibles(pl, K.inventario(), st.drop);
        for (const v of ['oscura', 'crema', 'acento']) {
          const d = PL.crear(pl.id, { prendas: el.slice(0, Math.min(pl.max, 4)), variante: v, drop: st.drop, acento: v === 'acento' ? '#6a4a33' : null });
          for (const f of Object.keys(d.lienzos)) { const x = await MO.exportar(d.lienzos[f], { prendas: D.prendasDe(d), drop: st.drop, acento: '#6a4a33', kit: K.kit() }, { tipo: 'png' }); out.push([pl.id, v, f, x.w, x.h, x.blob.size]); } } }
      return out; }""")
    no = [x for x in r if x[1] == 'no']
    hechos = [x for x in r if x[1] != 'no']
    ok(len(hechos) == 8 * 3 * 3 and not no, f'las 8 plantillas × 3 estilos × 3 formatos se exportan ({len(hechos)} imágenes)' + (' · no: ' + str(no) if no else ''))
    ok(all((x[3], x[4]) in [(1080, 1350), (1080, 1920), (1080, 1080)] and x[5] > 20000 for x in hechos), 'cada una a su medida y con contenido')
    # Una foto que no carga: no se exporta nada
    ctx.close()
    ctx, g = nuevo_ctx(b, fallar_fotos=True); page, errs, js = abrir_pagina(ctx)
    page.evaluate("() => csAbrir({ modo: 'diseno' })"); page.wait_for_timeout(1500)
    err = page.evaluate("""async () => { const l = CsPlantillas.elegibles(CsPlantillas.porId('nuevo')); const p = l.find(x => x.imagenes[0].includes('p2-1'));
      const d = CsPlantillas.crear('nuevo', { prendas: [p] });
      try { await CsDisenoMotor.exportar(d.lienzos['4:5'], { prendas: [p], kit: CsMarca.kit() }); return 'exportó'; } catch (e) { return e.message; } }""")
    ok('no se exportó nada' in err, 'si una foto no carga, no entrega un archivo con huecos: "' + err + '"')
    ctx.close()

    # ── 10. Celular ──────────────────────────────────────────
    ctx, g = nuevo_ctx(b, movil=True); page, errs, js = abrir_pagina(ctx)
    page.evaluate("() => csAbrir({ modo: 'diseno' })"); page.wait_for_timeout(1500)
    page.tap('[data-a="asPlantilla"][data-v="unica"]'); page.tap('.cd-as-p >> nth=0'); page.tap('[data-a="asSiguiente"]'); page.tap('[data-a="asCrear"]'); page.wait_for_timeout(1800)
    ok(page.evaluate("() => document.documentElement.scrollWidth") <= 390, 'en celular no hay desborde horizontal')
    ok(page.is_visible('#cdTabs') and len(page.query_selector_all('#cdTabs button')) == 5, 'pestañas abajo: Diseño, Plantillas, Prendas, Elementos, Editar')
    caja = page.locator('#cdSel').bounding_box(); e = caja['width'] / 1080
    pr = page.evaluate("() => CsDisenoUI.S.d.lienzos['4:5'].capas.find(c => c.rol === 'precio')")
    page.touchscreen.tap(caja['x'] + (pr['x'] + pr['w'] - 30) * e, caja['y'] + (pr['y'] + 20) * e); page.wait_for_timeout(200)
    ok(page.evaluate("() => CsDiseno.buscar(CsDisenoUI.S.d, CsDisenoUI.S.sel[0])?.rol") == 'precio', 'tocar el precio en la mesa lo selecciona')
    page.tap('[data-a="vistaMovil"][data-v="editar"]'); page.wait_for_timeout(300)
    alturas = page.eval_on_selector_all('#cdDer .cd-seg button, #cdDer .cd-acc button', 'els => els.map(e => e.getBoundingClientRect().height)')
    ok(alturas and min(alturas) >= 44, f'botones del inspector de 44 px o más ({min(alturas) if alturas else 0:.0f})')
    ok(page.is_visible('#cdTexto'), 'el texto se edita en la pestaña Editar')
    ok(not errs, 'sin errores en la consola (celular): ' + '; '.join(errs[:3]))
    ctx.close()
    b.close()

fallas = [m for c, m in res if not c]
print(f'\nRESULTADO: {len(res) - len(fallas)}/{len(res)} correctas')
if fallas: raise SystemExit(1)
