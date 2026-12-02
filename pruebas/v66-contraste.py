# Pruebas v66 en Chrome real: contraste. Recorre todo el texto visible de las 7 páginas de la
# tienda (compu y celular) y revisa que se lea contra su fondo: 4:1 para texto normal y 3:1
# para títulos grandes (pauta WCAG). Lo que va sobre foto no se mide.
#   node pruebas/correr.mjs --servidor   (en otra terminal)
#   python3 pruebas/v66-contraste.py
import sys
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8766/'
res = []
def ok(c, m):
    res.append((bool(c), m)); print(('PASS ' if c else 'FAIL ') + m)

JS = r"""() => {
  const rgba = c => { const m = (c || '').match(/[\d.]+/g); if (!m) return null; return m.map(Number).concat(m.length === 3 ? [1] : []); };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const mezcla = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const fondo = el => { const capas = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none' && /url\(/.test(cs.backgroundImage)) return null;   // sobre foto: no se mide
      const c = rgba(cs.backgroundColor); if (c && c[3] > 0) { capas.push(c); if (c[3] >= .99) break; } }
    let f = [11, 12, 16, 1]; for (const c of capas.reverse()) f = mezcla(c, f); return f; };
  const malos = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const vistos = new Set();
  while (w.nextNode()) {
    const t = w.currentNode; if (!t.nodeValue.trim()) continue;
    const el = t.parentElement; if (!el || vistos.has(el)) continue; vistos.add(el);
    if (el.closest('.inm-cortina, script, style, [aria-hidden="true"], .wishlist-panel:not(.open), .an-modal-overlay, .inm-sello, .inm-marca-fondo, .inm-pie-marca')) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; if (op < .05) continue;
    const stroke = parseFloat(cs.webkitTextStrokeWidth) || 0;
    let c = rgba(stroke > 0 && rgba(cs.color)[3] === 0 ? cs.webkitTextStrokeColor : cs.color); if (!c) continue;
    const f = fondo(el); if (!f) continue;
    const col = mezcla([c[0], c[1], c[2], c[3] * op], f);
    const L1 = lum(col), L2 = lum(f); const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const grande = parseFloat(cs.fontSize) >= 24;
    if (ratio < (grande ? 3 : 4.0)) malos.push(`${ratio.toFixed(2)} ${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${t.nodeValue.trim().slice(0, 40)}"`);
  }
  return malos;
}"""
PAGINAS = ['inicio.html', 'tienda.html', 'prenda.html?id=7', 'carrito.html', 'pagar.html?bazar=1', 'cuenta.html', 'terminos.html']

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in (1440, 390):
        ctx = b.new_context(viewport={'width': w, 'height': 900}, is_mobile=w < 600, has_touch=w < 600, reduced_motion='reduce')
        ctx.add_init_script("localStorage.setItem('bazar_wishlist', JSON.stringify([{id:7,bazarId:1},{id:8,bazarId:1}]))")
        for pag in PAGINAS:
            pg = ctx.new_page(); pg.goto(BASE + pag, wait_until='load'); pg.wait_for_timeout(1500)
            malos = sorted(set(pg.evaluate(JS)))
            ok(not malos, f'[{w}px] {pag.split("?")[0]}: todo el texto se lee {malos[:4]}')
            pg.close()
        ctx.close()
    b.close()

pas = sum(1 for r in res if r[0])
print(f'\nRESULTADO v66: {pas} de {len(res)}')
sys.exit(0 if pas == len(res) else 1)
