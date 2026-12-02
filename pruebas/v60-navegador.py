# Pruebas v60 en Chrome real: inicio inmersivo (css/tienda/inmersivo.css + js/tienda/inmersivo.js)
#   node pruebas/correr.mjs --servidor   (en otra terminal)
#   python3 pruebas/v60-navegador.py
# Revisa: cortina de entrada una sola vez por visita, hero que sube por palabras y collage
# con prendas reales, manifiesto que se enciende, "Recién llegadas" fija y de lado en compu,
# números de sección, encabezado que se esconde y vuelve, botón flotante, preguntas que
# abren, sin scroll de lado, "reducir movimiento" (todo quieto y visible) y la red de
# seguridad: si el código no carga, a los 5 s el inicio se destapa solo.
import re, sys
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8766/'
res = []
def ok(c, m):
    res.append((bool(c), m)); print(('PASS ' if c else 'FAIL ') + m)

VISIBLE = """() => [...document.querySelectorAll('#heroTitulo, .h-hero-sub, .h-cta-row, .h-stats, .inm-collage')]
  .map(e => +getComputedStyle(e).opacity)"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errores = []

    # 1 · Compu: cortina, hero, collage, números
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'compu: {str(e)[:140]}'))
    pg.on('console', lambda m: errores.append(f'consola: {m.text[:140]}') if m.type == 'error' else None)
    pg.goto(BASE + 'inicio.html', wait_until='domcontentloaded'); pg.wait_for_timeout(700)
    ok(pg.locator('.inm-cortina').count() == 1, 'primera visita: sale la cortina "STII · MPYS"')
    pg.wait_for_timeout(6200)   # v63: la cortina dura ~5.8 s
    ok(pg.locator('.inm-cortina').count() == 0, 'la cortina se quita sola en menos de 7 s')
    h = pg.evaluate("document.documentElement.className")
    ok('inm-listo' in h and 'inm-cargando' not in h and 'lenis' in h, f'hero destapado y scroll suave prendido ({h})')
    ok(min(pg.evaluate(VISIBLE)) == 1, 'todo el hero se ve')
    # v63: con GSAP el título va por letras (palabras .inm-gw); sin GSAP, por palabras (.inm-w)
    pal = pg.evaluate("[...document.querySelectorAll('#heroTitulo .inm-gw, #heroTitulo .inm-w')].map(w => w.textContent).join(' ')")
    ok(pal.startswith('Stiimpys.') and 'Streetwear y vintage.' in pal, f'el título sube palabra por palabra ({pal})')
    col = pg.evaluate("[...document.querySelectorAll('#inmCollage .inm-pieza')].map(a => [a.getAttribute('href'), !!a.querySelector('img')])")
    ok(len(col) == 4 and all(h.startswith('prenda.html?id=') and i for h, i in col), f'collage con 4 prendas reales y su enlace {col[:2]}')
    nums = pg.evaluate("""[...document.querySelectorAll('main > section')].filter(s => !s.classList.contains('hidden') && s.offsetParent)
      .map(s => s.querySelector('.inm-num')?.textContent).filter(Boolean)""")
    ok(nums == [str(i).zfill(2) for i in range(2, len(nums) + 2)], f'secciones numeradas en orden, sin huecos {nums}')
    ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, 'compu: sin scroll de lado')

    # 2 · Recarga: v64, la cortina sale cada vez que se abre la página
    pg.reload(wait_until='domcontentloaded'); pg.wait_for_timeout(500)
    ok(pg.locator('.inm-cortina').count() == 1, 'al recargar vuelve a salir la cortina')
    pg.wait_for_timeout(7000)

    # 3 · Manifiesto que se enciende
    pg.evaluate("document.getElementById('manifiesto').scrollIntoView({block: 'start'})"); pg.wait_for_timeout(500)
    pg.evaluate("window.scrollBy(0, -innerHeight * .6)"); pg.wait_for_timeout(600)
    a = pg.evaluate("[...document.querySelectorAll('.inm-encender .inm-pal')].map(w => +getComputedStyle(w).opacity)")
    pg.evaluate("window.scrollBy(0, innerHeight * .9)"); pg.wait_for_timeout(700)
    d = pg.evaluate("[...document.querySelectorAll('.inm-encender .inm-pal')].map(w => +getComputedStyle(w).opacity)")
    ok(len(a) > 15 and sum(d) > sum(a) + 3 and max(d) == 1, f'las palabras del manifiesto se encienden al bajar ({sum(a):.1f} → {sum(d):.1f})')

    # 4 · Recién llegadas: fija y de lado
    info = pg.evaluate("""(() => { const s = document.getElementById('nuevasSeccion');
      return [document.documentElement.classList.contains('inm-pin-ok'), s.offsetTop, s.offsetHeight, innerHeight] })()""")
    ok(info[0] and info[2] > info[3] * 2, f'compu: "Recién llegadas" se queda fija ({info[2]} px de alto)')
    pg.evaluate(f"window.scrollTo(0, {info[1]} + 200)"); pg.wait_for_timeout(900)
    x0 = pg.evaluate("parseFloat(getComputedStyle(document.getElementById('railNuevas')).getPropertyValue('--pin-x')) || 0")
    pos0 = pg.evaluate("document.querySelector('#nuevasSeccion .inm-pin-fijo').getBoundingClientRect().top")
    pg.evaluate(f"window.scrollTo(0, {info[1] + info[2]} - innerHeight - 5)"); pg.wait_for_timeout(1200)
    fin = pg.evaluate("""(() => { const cards = [...document.querySelectorAll('#railNuevas .h-card')]; const r = cards.at(-1).getBoundingClientRect();
      return [parseFloat(getComputedStyle(document.getElementById('railNuevas')).getPropertyValue('--pin-x')), r.right, innerWidth,
              document.querySelector('#nuevasSeccion .inm-pin-fijo').getBoundingClientRect().top, document.querySelector('.inm-pin-cuenta').textContent] })()""")
    ok(abs(pos0) < 2 and abs(fin[3]) < 2, f'la sección se queda pegada arriba mientras corre ({pos0:.0f} / {fin[3]:.0f})')
    ok(fin[0] < x0 - 200 and fin[1] <= fin[2] and fin[1] > fin[2] - 200, f'las prendas corren de lado hasta la última ({x0:.0f} → {fin[0]:.0f}, última termina en {fin[1]:.0f})')
    ok(re.match(r'^\d\d / \d\d$', fin[4] or '') and fin[4].split(' / ')[0] == fin[4].split(' / ')[1], f'contador al final ({fin[4]})')

    # 5 · Encabezado se esconde al bajar y vuelve al subir; botón flotante
    pg.mouse.move(700, 500)
    pg.mouse.wheel(0, 700); pg.wait_for_timeout(900)
    esc = pg.evaluate("document.querySelector('body > header').classList.contains('inm-oculto')")
    flota = pg.evaluate("document.querySelector('.inm-flota')?.classList.contains('on')")
    pg.mouse.wheel(0, -400); pg.wait_for_timeout(900)
    vuelve = not pg.evaluate("document.querySelector('body > header').classList.contains('inm-oculto')")
    ok(esc and vuelve, f'encabezado: se esconde al bajar y vuelve al subir ({esc}, {vuelve})')
    ok(flota, 'botón flotante "Ver catálogo" después del hero')
    href = pg.evaluate("document.querySelector('.inm-flota')?.getAttribute('href')")
    ok(href == 'tienda.html', 'el botón flotante lleva al catálogo')

    # 6 · Preguntas: abren y cierran
    det = pg.locator('.h-faq details').first
    det.scroll_into_view_if_needed(); pg.wait_for_timeout(500)
    det.locator('summary').click(); pg.wait_for_timeout(800)
    alto = det.evaluate("d => [d.open, d.querySelector('p').getBoundingClientRect().height]")
    ok(alto[0] and alto[1] > 20, f'la pregunta abre y se lee la respuesta {alto}')
    ok(pg.evaluate("[...document.querySelectorAll('.h-section-head')].filter(h => h.offsetParent).every(h => h.classList.contains('is-in') || h.getBoundingClientRect().top > innerHeight)"),
       'los títulos de lo que ya pasó están a la vista')
    pg.close(); ctx.close()

    # 7 · Anchos: nada se sale; en celular no hay sección fija ni scroll suave
    for w, hgt in ((1024, 768), (768, 1024), (390, 844), (360, 740)):
        movil = w < 600
        ctx = b.new_context(viewport={'width': w, 'height': hgt}, is_mobile=movil, has_touch=movil)
        pg = ctx.new_page(); pg.on('pageerror', lambda e, w=w: errores.append(f'{w}px: {str(e)[:140]}'))
        pg.goto(BASE + 'inicio.html', wait_until='load'); pg.wait_for_timeout(7600)   # cortina (~5.8 s, v63) + entrada del hero
        h = pg.evaluate("document.documentElement.className")
        ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f'[{w}px] sin scroll de lado')
        if w < 1025:
            ok('inm-pin-ok' not in h, f'[{w}px] "Recién llegadas" es la fila deslizable de siempre')
            ok(pg.evaluate("(() => { const r = document.getElementById('railNuevas'); return r.scrollWidth > r.clientWidth && getComputedStyle(r).overflowX === 'auto' })()"),
               f'[{w}px] la fila se desliza con el dedo')
        if movil:
            ok('lenis' not in h, f'[{w}px] sin scroll suave en celular (el del teléfono)')
            ok(min(pg.evaluate(VISIBLE)) == 1, f'[{w}px] todo el hero se ve')
        ctx.close()

    # 8 · Reducir movimiento: sin cortina, sin escondidos, sin sección fija
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'quieto: {str(e)[:140]}'))
    pg.goto(BASE + 'inicio.html', wait_until='domcontentloaded'); pg.wait_for_timeout(400)
    ok(pg.locator('.inm-cortina').count() == 0 and 'inm-js' not in pg.evaluate("document.documentElement.className"), 'reducir movimiento: sin cortina ni nada escondido')
    pg.wait_for_timeout(1800)
    h = pg.evaluate("document.documentElement.className")
    ok('inm-pin-ok' not in h and 'lenis' not in h and 'inm-rv' not in h, f'reducir movimiento: sin sección fija, sin scroll suave ({h})')
    ok(min(pg.evaluate(VISIBLE)) == 1, 'reducir movimiento: el hero se ve completo')
    ok(min(pg.evaluate("[...document.querySelectorAll('.inm-encender, .h-section-head h2, .h-step')].map(e => +getComputedStyle(e).opacity)")) == 1,
       'reducir movimiento: manifiesto, títulos y pasos se ven completos')
    ok(pg.evaluate("getComputedStyle(document.querySelector('.inm-cinta-pista')).animationName") == 'none', 'reducir movimiento: la cinta gigante no corre')
    ctx.close()

    # 9 · Red de seguridad: si el código del inicio no llega, a los 5 s se destapa todo
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page()
    pg.route(re.compile(r'.*/js/dist/inicio\.js.*'), lambda r: r.abort())
    pg.goto(BASE + 'inicio.html', wait_until='domcontentloaded'); pg.wait_for_timeout(1000)
    antes = pg.evaluate("document.documentElement.classList.contains('inm-cargando')")
    pg.wait_for_timeout(9600)   # 8 s del respaldo (v63) + lo que tarda en aparecer
    h = pg.evaluate("document.documentElement.className")
    ok(antes and 'inm-listo' in h and 'inm-cargando' not in h, f'sin el código: la cortina de respaldo se quita sola ({h})')
    ok(min(pg.evaluate(VISIBLE)) == 1, 'sin el código: el hero se ve completo')
    ctx.close()

    ok(not errores, f'sin errores de JavaScript {errores[:3]}')
    b.close()

pas = sum(1 for r in res if r[0])
print(f'\nRESULTADO v60: {pas} de {len(res)}')
sys.exit(0 if pas == len(res) else 1)
