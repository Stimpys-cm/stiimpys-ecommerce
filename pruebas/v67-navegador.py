# Pruebas v67 en Chrome real: catálogo y acabados.
#   node pruebas/correr.mjs --servidor   (en otra terminal)
#   python3 pruebas/v67-navegador.py
# Revisa: tallas sin repetir en los filtros (y que el botón unido filtre por
# todas), barra de filtros con su propio scroll, título del catálogo en Anton
# sin apretar, tarjeta nueva (etiquetas juntas sin encimarse, WhatsApp fuera
# de la foto, nombre en 2 renglones, botón Agregar), menú y botones del
# encabezado nuevos, respuesta al tocar, estrella de la cortina girando en 3D
# con "pop" y chispas, y sin scroll de lado de 320 a 1440.
import sys
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8766/'
res = []
def ok(c, m):
    res.append((bool(c), m)); print(('PASS ' if c else 'FAIL ') + m)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errores = []
    def pagina(ctx, tag):
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errores.append(f'{tag}: {str(e)[:140]}'))
        return pg

    # 1 · Catálogo en compu, con "mi talla" puesta
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx.add_init_script("localStorage.setItem('stmp-mi-talla', JSON.stringify({ base: 'M', solo: false }))")
    pg = pagina(ctx, 'tienda')
    pg.goto(BASE + 'tienda.html', wait_until='load'); pg.wait_for_timeout(1500)

    d = pg.evaluate("""(() => {
      const grupos = [...document.querySelectorAll('#sidebarFilters .ftalla-grupo')].map(g =>
        [...g.querySelectorAll('.fpill')].map(b => b.textContent.trim()));
      const repetidas = grupos.filter(l => new Set(l).size !== l.length);
      // Cada botón junta todas las tallas de su grupo con la misma etiqueta
      const libres = getDB().filter(x => !x.vendido && !x.oculto && x.talla).map(x => String(x.talla));
      const faltan = [...document.querySelectorAll('#sidebarFilters .fpill')].filter(b => {
        const vals = (b.dataset.vals || b.dataset.val).split('\\u001f');
        const grupo = grupoDeTalla(vals[0]);
        return libres.some(t => grupoDeTalla(t) === grupo && etiquetaTalla(t) === b.textContent.trim() && !vals.includes(t));
      });
      return { grupos: grupos.length, repetidas, faltan: faltan.length };
    })()""")
    ok(d['grupos'] > 0 and not d['repetidas'], f'tallas sin repetir dentro de cada grupo {d["repetidas"][:2]}')
    ok(d['faltan'] == 0, 'cada botón de talla junta todas las variantes ("M Hombre", "M Hombre · Oversize"…)')

    # El botón unido filtra por todas sus tallas
    pill = pg.locator('#sidebarFilters .fpill').first
    vals = pill.evaluate("b => (b.dataset.vals || b.dataset.val).split('\\u001f')")
    pill.click(); pg.wait_for_timeout(400)
    d = pg.evaluate("""vals => ({ activo: document.querySelector('#sidebarFilters .fpill').classList.contains('active'),
      todas: vals.every(v => shopFilters.tallas.has(v)),
      tarjetas: [...document.querySelectorAll('#productGrid .card[data-product]')].every(c => vals.includes(String(JSON.parse(c.dataset.product).talla))) })""", vals)
    ok(d['activo'] and d['todas'] and d['tarjetas'], f'al tocar la talla se filtran todas sus variantes ({len(vals)})')
    pill.click(); pg.wait_for_timeout(300)
    ok(pg.evaluate("shopFilters.tallas.size") == 0, 'al tocarla otra vez se quitan todas')

    # Barra de filtros con su propio scroll
    pg.evaluate("scrollTo(0, 700)"); pg.wait_for_timeout(500)
    d = pg.evaluate("""(() => { const s = document.getElementById('shopSidebar'), cs = getComputedStyle(s), r = s.getBoundingClientRect();
      return { ov: cs.overflowY, alto: r.height, cabe: r.bottom <= innerHeight + 1, sh: s.scrollHeight, ch: s.clientHeight }; })()""")
    ok(d['ov'] == 'auto' and d['cabe'], f'la barra de filtros cabe en la pantalla y tiene su propio scroll ({d})')
    if d['sh'] > d['ch']:
        y0 = pg.evaluate("scrollY")
        pg.mouse.move(250, 600); pg.mouse.wheel(0, 400); pg.wait_for_timeout(500)
        d2 = pg.evaluate("[document.getElementById('shopSidebar').scrollTop, scrollY]")
        ok(d2[0] > 0 and abs(d2[1] - y0) < 5, f'la rueda sobre los filtros baja los filtros, no la ropa {d2}')
    pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(300)

    # Título del catálogo
    d = pg.evaluate("""(() => { const h = getComputedStyle(document.querySelector('.h-shop-hero h1')), e = getComputedStyle(document.querySelector('.h-shop-hero h1 em'));
      return [h.fontFamily.split(',')[0].replace(/"/g, ''), parseFloat(h.letterSpacing), h.textTransform, e.textTransform, parseFloat(e.fontSize) / parseFloat(h.fontSize)]; })()""")
    ok(d[0] == 'Anton' and d[1] >= 0 and d[2] == 'uppercase' and d[3] == 'uppercase' and abs(d[4] - 1) < 0.01,
       f'"PRENDAS DISPONIBLES" en Anton, sin apretar y del mismo tamaño {d}')

    # Tarjeta nueva
    d = pg.evaluate("""(() => {
      const cs = [...document.querySelectorAll('#productGrid .card[data-product]')];
      const sobre = (a, b) => { if (!a || !b) return false; const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
        return !(r.right <= s.left || s.right <= r.left || r.bottom <= s.top || s.bottom <= r.top); };
      let encimadas = 0, waEnFoto = 0, nombreLargo = 0, sinAgregar = 0, conTuTalla = 0;
      cs.forEach(c => {
        const ets = [...c.querySelectorAll('.card-img > *:not(img):not(.card-badges), .card-badges > *')];
        ets.forEach((a, i) => ets.slice(i + 1).forEach(b => { if (sobre(a, b)) encimadas++; }));
        if (c.querySelector('.card-badges .tp-tu-talla')) conTuTalla++;
        const wa = c.querySelector('.card-quick'), img = c.querySelector('.card-img');
        if (wa && img.contains(wa)) waEnFoto++;
        const n = c.querySelector('.card-name'), lh = parseFloat(getComputedStyle(n).lineHeight);
        if (n.getBoundingClientRect().height > lh * 2 + 2) nombreLargo++;
        const j = JSON.parse(c.dataset.product);
        if (!c.querySelector('.card-add') && !c.querySelector('.apartada-corner, .card-subasta')) sinAgregar++;
      });
      const r = cs[0].querySelector('.card-img').getBoundingClientRect();
      return { n: cs.length, encimadas, waEnFoto, nombreLargo, sinAgregar, conTuTalla, prop: +(r.width / r.height).toFixed(2) };
    })()""")
    ok(d['n'] > 0 and d['encimadas'] == 0, f'las etiquetas (Tu talla, Nuevo, Apartada…) no se enciman ({d["conTuTalla"]} con "Tu talla")')
    ok(d['conTuTalla'] > 0, '"Tu talla" va con las demás etiquetas arriba a la izquierda')
    ok(d['waEnFoto'] == 0, 'el botón de WhatsApp ya no tapa la foto')
    ok(d['nombreLargo'] == 0, 'el nombre ocupa máximo 2 renglones')
    ok(d['sinAgregar'] == 0, 'cada prenda disponible tiene botón "Agregar"')
    ok(abs(d['prop'] - 0.8) < 0.02, f'foto en proporción 4:5 ({d["prop"]})')
    d = pg.evaluate("""(() => { const c = document.querySelector('#productGrid .card .card-price'); const s = getComputedStyle(c);
      return [s.fontFamily.split(',')[0].replace(/"/g, ''), getComputedStyle(c.querySelector('.cur')).fontFamily.split(',')[0].replace(/"/g, '')]; })()""")
    ok(d[0] == 'Geist' and d[1] == 'Geist Mono', f'precio en Geist y "MXN" en mono, legibles {d}')

    # Agregar al carrito desde la tarjeta: cambia el botón y el contador hace "pop"
    btn = pg.locator('#productGrid .card-add:not(.active)').first
    btn.click(); pg.wait_for_timeout(250)
    d = pg.evaluate("""(() => { const c = document.getElementById('wishlistCount');
      return [document.querySelectorAll('#productGrid .card-add.active').length, c.textContent, c.classList.contains('aca-pop'),
              getComputedStyle(document.querySelector('#productGrid .card-add.active .card-add-ok')).display]; })()""")
    ok(d[0] == 1 and d[1] == '1' and d[3] != 'none', f'"Agregar" pasa a "En tu carrito" {d}')
    ok(d[2], 'el contador del carrito hace "pop" al cambiar')
    # (al agregar se abre el aviso del carrito: se cierra y se quita la prenda)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#productGrid .card-add.active').click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelectorAll('.ca-fondo.ver').forEach(e => e.classList.remove('ver'))"); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)

    # Respuesta al tocar: se encoge y sale la onda
    btn = pg.locator('#productGrid .card-add').first
    btn.scroll_into_view_if_needed(); pg.wait_for_timeout(400)
    bb = btn.bounding_box()
    pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(160)
    d = btn.evaluate("e => [e.getAnimations().some(a => a.id === 'toque' && parseFloat(a.effect.getKeyframes().at(-1).scale) < 1), !!e.querySelector('.aca-onda'), getComputedStyle(e).scale]")
    pg.mouse.up(); pg.wait_for_timeout(500)
    ok(d[0] and d[1], f'al presionar un botón se encoge y sale la onda {d}')
    fin = btn.evaluate("e => getComputedStyle(e).scale")
    ok(fin == 'none' or abs(float(fin) - 1) < 0.01, f'al soltar regresa a su tamaño ({fin})')

    # Menú y encabezado
    d = pg.evaluate("""(() => { const n = getComputedStyle(document.querySelector('.cat-nav .nav-btn'));
      const e = document.querySelector('.cuenta-entrar'), c = document.querySelector('.header-actions .h-nav-cta');
      return { letra: n.fontFamily.split(',')[0].replace(/"/g, ''), mayus: n.textTransform, ico: getComputedStyle(document.querySelector('.cat-nav .nav-btn'), '::before').maskImage || getComputedStyle(document.querySelector('.cat-nav .nav-btn'), '::before').webkitMaskImage,
        entrar: e ? getComputedStyle(e, '::before').content : 'x', flecha: getComputedStyle(c, '::after').backgroundImage, alto: [e?.offsetHeight, c.offsetHeight, document.querySelector('.btn-wishlist-header').offsetHeight] }; })()""")
    ok(d['letra'] == 'Geist' and d['mayus'] == 'none' and 'svg' in (d['ico'] or ''), f'menú Inicio / Categorías / Marcas con Geist e iconos ({d["letra"]}, {d["mayus"]})')
    ok(d['entrar'] != 'none' and 'svg' in d['flecha'] and len(set(d['alto'])) == 1, f'Entrar con icono, Inicio con flecha y botones parejos {d["alto"]}')
    pg.wait_for_timeout(600); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)   # el clic de arriba agregó la prenda
    pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(700)
    pg.locator('#navCats .nav-btn').click(); pg.wait_for_timeout(450)
    ok(pg.evaluate("document.getElementById('dropCats').classList.contains('open') && getComputedStyle(document.getElementById('dropCats')).borderRadius") in ('16px',), 'el menú de categorías se abre como panel redondeado')
    ctx.close()

    # 2 · Celular: sin encimar etiquetas y la lupa en círculo
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.add_init_script("localStorage.setItem('stmp-mi-talla', JSON.stringify({ base: 'M', solo: false }))")
    pg = pagina(ctx, 'celular'); pg.goto(BASE + 'tienda.html', wait_until='load'); pg.wait_for_timeout(1500)
    d = pg.evaluate("""(() => { const s = document.getElementById('searchWrap').getBoundingClientRect();
      const c = document.querySelector('#productGrid .card'); const a = c.querySelector('.card-actions').getBoundingClientRect(), r = c.getBoundingClientRect();
      return [Math.round(s.width), Math.round(s.height), a.right <= r.right + .5, document.documentElement.scrollWidth - innerWidth]; })()""")
    ok(abs(d[0] - d[1]) <= 2, f'[390px] la lupa es un círculo ({d[0]}×{d[1]})')
    ok(d[2] and d[3] <= 0, f'[390px] los botones caben en la tarjeta y no hay scroll de lado {d}')
    ctx.close()

    # 3 · Sin scroll de lado en varios anchos
    for w in (320, 768, 1024, 1440):
        ctx = b.new_context(viewport={'width': w, 'height': 900}, reduced_motion='reduce')
        for pag in ('tienda.html', 'inicio.html'):
            pg = pagina(ctx, f'{w}'); pg.goto(BASE + pag, wait_until='load'); pg.wait_for_timeout(900)
            ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f'[{w}px] {pag}: sin scroll de lado')
            pg.close()
        ctx.close()

    # 4 · Cortina: estrella girando en 3D, "pop" y chispas
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = pagina(ctx, 'cortina'); pg.goto(BASE + 'inicio.html', wait_until='domcontentloaded')
    pg.wait_for_timeout(1700)
    t = pg.evaluate("getComputedStyle(document.querySelector('.inm-cortina-caja img.logo')).transform")
    ok(t.startswith('matrix3d'), f'la estrella gira en 3D como hebilla ({t[:40]}…)')
    chispas = 0
    for _ in range(14):
        pg.wait_for_timeout(200)
        chispas = max(chispas, pg.evaluate("document.querySelectorAll('.inm-splash .inm-splash-p').length"))
        if chispas: break
    ok(chispas >= 12, f'al final la estrella hace "pop" y salpica chispas ({chispas})')
    pg.wait_for_timeout(2600)
    ok(pg.locator('.inm-cortina, .inm-splash').count() == 0, 'la cortina y las chispas se quitan solas')
    ctx.close()

    # 4b · Inicio: el encabezado toma fondo al bajar (también con "reducir
    # movimiento") y las tarjetas tienen la misma cara que las del catálogo
    for rm in ('reduce', 'no-preference'):
        ctx = b.new_context(viewport={'width': 1280, 'height': 900}, reduced_motion=rm)
        pg = pagina(ctx, 'inicio-' + rm); pg.goto(BASE + 'inicio.html#comofunciona', wait_until='load'); pg.wait_for_timeout(1500)
        pg.evaluate("scrollTo(0, 1800)"); pg.wait_for_timeout(900)
        d = pg.evaluate("(() => { const h = document.querySelector('body > header'); return [h.classList.contains('compacto'), getComputedStyle(h).backgroundColor]; })()")
        ok(d[0] and d[1] != 'rgba(0, 0, 0, 0)', f'inicio ({rm}): al bajar el encabezado tiene fondo y no queda transparente sobre el texto {d}')
        if rm == 'reduce':
            d = pg.evaluate("""(() => { const c = document.querySelector('.h-card'); if (!c) return null; const cs = getComputedStyle(c), f = getComputedStyle(c.querySelector('.h-card-foot'));
              return [parseFloat(cs.borderTopWidth), cs.borderRadius, getComputedStyle(c.querySelector('.h-card-price')).fontFamily.split(',')[0].replace(/"/g, ''), f.flexDirection, !!c.querySelector('.h-card-badges')]; })()""")
            ok(d and d[0] >= 1 and d[1] == '18px' and d[2] == 'Geist' and d[3] == 'row' and d[4], f'tarjetas del inicio con marco, precio en Geist y etiquetas juntas {d}')
        ctx.close()

    # 5 · Reducir movimiento: nada se encoge
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
    pg = pagina(ctx, 'quieto'); pg.goto(BASE + 'tienda.html', wait_until='load'); pg.wait_for_timeout(1000)
    btn = pg.locator('#productGrid .card-add').first; btn.scroll_into_view_if_needed(); pg.wait_for_timeout(300); bb = btn.bounding_box()
    pg.mouse.move(bb['x'] + 10, bb['y'] + 10); pg.mouse.down(); pg.wait_for_timeout(150)
    ok(not btn.evaluate("e => e.getAnimations().some(a => a.id === 'toque') || !!e.querySelector('.aca-onda')"), 'reducir movimiento: sin encoger ni onda')
    pg.mouse.up(); ctx.close()

    ok(not errores, f'sin errores de JavaScript {errores[:3]}')
    b.close()

pas = sum(1 for r in res if r[0])
print(f'\nRESULTADO v67: {pas} de {len(res)}')
sys.exit(0 if pas == len(res) else 1)
