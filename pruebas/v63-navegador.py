# Pruebas v63 en Chrome real: animaciones con GSAP en el inicio (js/tienda/inmersivo-gsap.js)
#   node pruebas/correr.mjs --servidor   (en otra terminal)
#   python3 pruebas/v63-navegador.py
# Revisa: GSAP y sus plugins cargan desde el propio sitio; cortina larga (letras, contador,
# barra, fotos) que se puede saltar; título del hero y de las secciones letra por letra;
# etiquetas que se descifran y quedan con su texto; números grandes de sección; paralaje;
# cursor solo en compu; nada de esto con "reducir movimiento"; sin errores.
import re, sys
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
        pg.on('console', lambda m: errores.append(f'{tag} consola: {m.text[:140]}') if m.type in ('error', 'warning') else None)
        # (las peticiones que el navegador cancela al cerrar la pestaña no cuentan)
        pg.on('requestfailed', lambda r: errores.append(f'{tag} falló: {r.url[:100]}') if ('stiimpys' in r.url or '127.0.0.1' in r.url) and 'ABORTED' not in (r.failure or '') else None)
        return pg

    # 1 · Cortina larga
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = pagina(ctx, 'compu')
    pg.goto(BASE + 'inicio.html', wait_until='domcontentloaded'); pg.wait_for_timeout(1800)
    d = pg.evaluate("""(() => ({ gsap: !!(window.gsap && window.ScrollTrigger && window.SplitText && window.ScrambleTextPlugin && window.CustomEase),
      inm: !!window.InmGsap, cortina: !!document.querySelector('.inm-cortina.gs'),
      letras: [...document.querySelectorAll('.inm-cortina-letra')].map(l => l.textContent).join(''),
      logo: !!document.querySelector('.inm-cortina-caja img.logo'), fotos: document.querySelectorAll('.inm-cortina-caja img:not(.logo)').length,
      giro: getComputedStyle(document.querySelector('.inm-cortina-caja img.logo')).transform,
      cuenta: +document.querySelector('.inm-cortina-cuenta')?.textContent,
      barra: document.querySelector('.inm-cortina-barra i')?.style.transform || '' }))()""")
    ok(d['gsap'] and d['inm'], 'GSAP, ScrollTrigger, SplitText, ScrambleText y CustomEase cargan del propio sitio')
    ok(d['cortina'] and d['letras'] == 'STIIMPYS', f'cortina "STII · MPYS" animada con GSAP ({d["letras"]})')
    ok(d['logo'] and d['fotos'] == 0 and d['giro'] not in ('none', ''), f'en la caja va el logo de Stiimpys girando, sin fotos ({d["giro"]})')
    ok(0 < d['cuenta'] < 100 and 'scaleX' in d['barra'], f'a 1.8 s el contador va a la mitad y la barra avanza ({d["cuenta"]})')
    pg.wait_for_timeout(1500)
    ok(pg.locator('.inm-cortina').count() == 1, 'a 3.3 s la cortina sigue (ahora dura más)')
    pg.wait_for_timeout(3200)
    ok(pg.locator('.inm-cortina').count() == 0, 'y se quita sola antes de 7 s')
    pg.wait_for_timeout(1600)
    h1 = pg.evaluate("""(() => { const cs = [...document.querySelectorAll('#heroTitulo .inm-gc')];
      return [cs.length, cs.every(c => Math.abs(new DOMMatrix(getComputedStyle(c).transform).m42) < 1), document.getElementById('heroTitulo').getAttribute('aria-label')] })()""")
    ok(h1[0] > 20 and h1[1], f'el título del hero entró letra por letra y quedó en su lugar ({h1[0]} letras)')
    ok(h1[2] and 'Streetwear' in h1[2], f'el título se sigue leyendo completo para lectores de pantalla ({h1[2]})')

    # 2 · Bajar: títulos, etiquetas, números, paralaje, cursor
    pg.mouse.move(700, 450)
    for _ in range(30):
        pg.mouse.wheel(0, 320); pg.wait_for_timeout(80)
    pg.wait_for_timeout(1800)
    d = pg.evaluate("""(() => {
      const vistos = [...document.querySelectorAll('.h-section-head h2')].filter(h => h.offsetParent && h.getBoundingClientRect().top < innerHeight);
      const quietos = vistos.every(h => [...h.querySelectorAll('.inm-gc')].every(c => Math.abs(new DOMMatrix(getComputedStyle(c).transform).m42) < 1));
      const etiq = [...document.querySelectorAll('.inm-label-t')].filter(e => e.getBoundingClientRect().top < innerHeight).map(e => e.textContent);
      const n = [...document.querySelectorAll('main > section:not(.hidden)')].filter(s => s.offsetParent)
        .every(s => !s.querySelector('.h-section-head') || s.querySelector('.h-section-head').dataset.n === s.querySelector('.inm-num')?.textContent);
      const py = getComputedStyle(document.getElementById('homeCats')).getPropertyValue('--inm-py');
      return { vistos: vistos.length, quietos, etiq, n, py, cursor: !!document.querySelector('.inm-cursor') };
    })()""")
    ok(d['vistos'] >= 2 and d['quietos'], f'los títulos de sección entran letra por letra y quedan en su lugar ({d["vistos"]})')
    ok(d['etiq'] and all(re.search(r'[a-záéíóú]', t, re.I) and not re.search(r'[░▒▓]', t) for t in d['etiq']), f'las etiquetas se descifran y quedan con su texto {d["etiq"][:3]}')
    ok(d['n'], 'cada título lleva de fondo el mismo número de su sección')
    ok(re.match(r'^-?\d', d['py'].strip() or 'x'), f'paralaje de fotos activo (--inm-py = {d["py"]})')
    # v65: sin cursor propio ni la pastilla "Ver prenda"
    ok(not d['cursor'], 'sin cursor propio (v65)')
    pill = pg.evaluate("getComputedStyle(document.querySelector('.h-card .h-card-img'), '::after').content")
    ok(pill in ('none', 'normal', ''), f'sin la pastilla "Ver prenda" en las tarjetas ({pill})')
    ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, 'sin scroll de lado')
    pg.close()

    # 3 · Saltar la cortina con un clic
    ctx2 = b.new_context(viewport={'width': 1280, 'height': 800})
    pg = pagina(ctx2, 'saltar')
    pg.goto(BASE + 'inicio.html', wait_until='domcontentloaded'); pg.wait_for_timeout(1200)
    pg.mouse.click(640, 400); pg.wait_for_timeout(1300)
    ok(pg.locator('.inm-cortina').count() == 0 and 'inm-listo' in pg.evaluate("document.documentElement.className"), 'un clic salta la cortina y el hero entra')
    ctx2.close(); ctx.close()

    # 4 · Celular: sin cursor; reducir movimiento: sin GSAP
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    pg = pagina(ctx, 'celular'); pg.goto(BASE + 'inicio.html', wait_until='load'); pg.wait_for_timeout(7600)
    d = pg.evaluate("[document.documentElement.classList.contains('inm-gsap'), document.documentElement.scrollWidth - innerWidth]")
    ok(d[0] and d[1] <= 0, f'celular: animaciones de GSAP sí, sin scroll de lado {d}')
    ctx.close()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    pg = pagina(ctx, 'quieto'); pg.goto(BASE + 'inicio.html', wait_until='load'); pg.wait_for_timeout(1500)
    d = pg.evaluate("[document.documentElement.classList.contains('inm-gsap'), !!window.InmGsap, document.querySelectorAll('.inm-gc').length, !!document.querySelector('.inm-cortina, .inm-cursor')]")
    ok(d == [False, False, 0, False], f'reducir movimiento: nada de GSAP, ni cortina, ni cursor {d}')
    ctx.close()

    ok(not errores, f'sin errores ni avisos {errores[:3]}')
    b.close()

pas = sum(1 for r in res if r[0])
print(f'\nRESULTADO v63: {pas} de {len(res)}')
sys.exit(0 if pas == len(res) else 1)
