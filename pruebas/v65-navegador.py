# Pruebas v65 en Chrome real: la misma estética (tema tinta) en toda la tienda, letras nuevas,
# cortina con el logo girando y el scroll bloqueado mientras está encima.
#   node pruebas/correr.mjs --servidor   (en otra terminal)
#   python3 pruebas/v65-navegador.py
import sys
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8766/'
res = []
def ok(c, m):
    res.append((bool(c), m)); print(('PASS ' if c else 'FAIL ') + m)

PAGINAS = ['inicio.html', 'tienda.html', 'prenda.html?id=7', 'carrito.html', 'pagar.html?bazar=1', 'cuenta.html', 'terminos.html']
TEMA = """() => {
  const cs = s => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
  const lum = c => { const m = (c || '').match(/[\\d.]+/g); if (!m) return 1; const [r, g, b] = m.map(Number);
    const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const h = document.querySelector('main h1, main h2');
  return { tinta: document.documentElement.classList.contains('tinta'), fondo: lum(cs('body').backgroundColor),
    texto: lum(cs('main') ? cs('main').color : cs('body').color), letra: h ? getComputedStyle(h).fontFamily.split(',')[0].replace(/"/g, '') : '',
    logo: document.querySelector('.header-row .logo img')?.getAttribute('src') || '', pie: lum(cs('footer.site-footer')?.backgroundColor) };
}"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errores = []
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
    ctx.add_init_script("localStorage.setItem('bazar_wishlist', JSON.stringify([{id:7,bazarId:1},{id:8,bazarId:1}]))")
    for pag in PAGINAS:
        pg = ctx.new_page(); pg.on('pageerror', lambda e, pag=pag: errores.append(f'{pag}: {str(e)[:120]}'))
        pg.goto(BASE + pag, wait_until='load'); pg.wait_for_timeout(1200)
        d = pg.evaluate(TEMA); n = pag.split('?')[0]
        ok(d['tinta'] and d['fondo'] < 0.02 and d['texto'] > 0.7, f'{n}: fondo tinta y letra crema ({d["fondo"]:.3f} / {d["texto"]:.2f})')
        ok(d['letra'] == 'Anton', f'{n}: títulos con Anton (v66) ({d["letra"]})')
        ok('logo-blanco' in d['logo'] and d['pie'] < 0.02, f'{n}: logo blanco y pie tinta')
        ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f'{n}: sin scroll de lado')
        pg.close()
    # Páginas del servidor (marca) y 404
    pg = ctx.new_page()
    pg.goto(BASE + 'marca/nike', wait_until='load'); pg.wait_for_timeout(600)
    d = pg.evaluate("[getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('h1')).fontFamily]")
    ok(d[0] == 'rgb(11, 12, 16)' and 'Anton' in d[1], f'página de marca con el tema tinta {d}')
    pg.goto(BASE + '404.html', wait_until='load'); pg.wait_for_timeout(400)
    d = pg.evaluate("[getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('h1')).fontFamily, document.body.innerText.includes('STIIMPYS')]")
    ok(d[0] == 'rgb(11, 12, 16)' and 'Anton' in d[1] and d[2], f'404 con el tema tinta {d}')
    ctx.close()

    # Celular: tienda, ficha y carrito sin desborde
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, reduced_motion='reduce')
    for pag in ['tienda.html', 'prenda.html?id=7', 'carrito.html', 'pagar.html?bazar=1']:
        pg = ctx.new_page(); pg.goto(BASE + pag, wait_until='load'); pg.wait_for_timeout(1000)
        ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f'[390px] {pag.split("?")[0]}: sin scroll de lado')
        pg.close()
    ctx.close()

    # Cortina: logo girando, sin fotos, sin cursor; no se puede bajar mientras está encima
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'cortina: {str(e)[:120]}'))
    pg.goto(BASE + 'inicio.html', wait_until='domcontentloaded'); pg.wait_for_timeout(1500)
    pg.mouse.move(700, 450)
    for _ in range(12): pg.mouse.wheel(0, 1200)
    pg.wait_for_timeout(400)
    d = pg.evaluate("[scrollY, !!document.querySelector('.inm-cortina'), document.querySelectorAll('.inm-cortina-caja img:not(.logo)').length, !!document.querySelector('.inm-cursor')]")
    ok(d[1] and d[0] == 0, f'con la cortina encima la página no baja aunque se gire la rueda (scrollY {d[0]})')
    ok(d[2] == 0 and not d[3], 'en la caja solo va el logo y no hay cursor propio')
    pg.wait_for_timeout(5600)
    ok(pg.locator('.inm-cortina').count() == 0 and 'inm-cortina-on' not in pg.evaluate("document.documentElement.className"), 'al terminar la cortina se puede bajar otra vez')
    pg.mouse.wheel(0, 900); pg.wait_for_timeout(1200)
    ok(pg.evaluate("scrollY") > 300, 'después de la cortina la rueda sí baja')
    # Con ancla (#comofunciona, viene del pie de otras páginas) no hay cortina: va directo
    pg.goto(BASE + 'inicio.html#comofunciona', wait_until='domcontentloaded'); pg.wait_for_timeout(800)
    ok(pg.locator('.inm-cortina').count() == 0, 'con ancla en la dirección no sale la cortina')
    ctx.close()

    ok(not errores, f'sin errores de JavaScript {errores[:3]}')
    b.close()

pas = sum(1 for r in res if r[0])
print(f'\nRESULTADO v65: {pas} de {len(res)}')
sys.exit(0 if pas == len(res) else 1)
