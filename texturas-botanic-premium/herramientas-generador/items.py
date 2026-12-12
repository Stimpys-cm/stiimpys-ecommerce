import math
from gen_base import *
from tools import mango

# ---------------------------------------------------------- esencias (gemas)
def gema(mask_fn, ramp, cx, cy, R, brillos=(), destellos=(), inner=2):
    cv = Cv()
    cells = region(mask_fn)
    # tabla interior = erosion
    def ero(c, k):
        cur = set(c)
        for _ in range(k):
            cur = {(x, y) for (x, y) in cur if all((x+dx, y+dy) in cur for dx in (-1, 0, 1) for dy in (-1, 0, 1))}
        return cur
    tabla = ero(cells, inner)
    for (x, y) in cells:
        dx, dy = x + .5 - cx, y + .5 - cy
        k = (dx + dy) / R
        if (x, y) in tabla:
            t = 2 if k < -0.25 else (0 if k > 0.55 else 1)
            if (x, y) in tabla and k < -0.05 and t == 1: t = 2 if (x + y) % 2 == 0 else 1
        else:
            t = 3 if k < -0.5 else (2 if k < -0.12 else (0 if k > 0.15 else 1))
            if k > 0.15 and k < 0.45: t = 1
        cv.put(x, y, (ramp, t))
    for (x, y) in brillos:
        if cv.get(x, y): cv.put(x, y, (ramp, 3))
    for (x, y) in destellos:
        cv.put(x, y, (ramp, 3))
    return cv

def circ(cx, cy, r): return lambda px, py: (px-cx)**2 + (py-cy)**2 <= r*r


def orbe(cx, cy, R, ramp, luz=(-2.2, -2.4), rebote=True):
    cv = Cv()
    for y in range(N):
        for x in range(N):
            dx, dy = x + .5 - cx, y + .5 - cy
            r = math.hypot(dx, dy)
            if r > R: continue
            d = math.hypot(x + .5 - (cx + luz[0]), y + .5 - (cy + luz[1])) / (R * 1.55)
            t = 3 if d < .2 else 2 if d < .46 else 1 if d < .78 else 0
            if rebote and r > R * .72 and dx + dy > 1.5 and t == 0: t = 1
            if (x + y) % 2 == 0 and abs(d - .46) < .06: t = min(3, t + 1)   # tramado suave
            cv.put(x, y, (ramp, t))
    return cv

def esencia_cosecha():
    cv = orbe(8, 8.3, 6.2, 'oro')
    # espiga de trigo grabada
    for p in ((8, 6), (7, 7), (9, 7), (7, 9), (9, 9), (8, 8), (8, 10), (8, 11)):
        cv.put(*p, ('ambar', 1))
    for p in ((8, 7), (8, 9)): cv.put(*p, ('ambar', 2))
    cv.put(6, 4, ('oro', 3)); cv.put(5, 5, ('oro', 3)); cv.put(5, 6, ('oro', 3)); cv.put(6, 5, ('oro', 3))
    return cv

def esencia_mar():
    cv = Cv()
    def f(px, py):
        if py < 7.0: return abs(px - 8) <= (py - 0.8) * 0.85
        return (px - 8) ** 2 + (py - 8.9) ** 2 <= 5.4 ** 2
    for (x, y) in region(f):
        dx, dy = x + .5 - 7.0, y + .5 - 8.0
        d = math.hypot(x + .5 - 6.2, y + .5 - 7.6) / 8.2
        t = 3 if d < .13 else 2 if d < .36 else 1 if d < .68 else 0
        if y + .5 > 11.5 and x + .5 > 8: t = max(t, 1)
        cv.put(x, y, ('mar', t))
    for p in ((5, 9), (5, 10), (6, 8)): cv.put(*p, ('mar', 3))
    cv.put(10, 12, ('mar', 2)); cv.put(9, 12, ('mar', 2))
    cv.put(9, 6, ('mar', 3)) if False else None
    return cv

def prisma(cv, cx, y0, y1, hw, ramp, punta=3, sepa=True):
    for y in range(y0, y1 + 1):
        w = hw if y >= y0 + punta else hw * (y - y0 + 1.2) / (punta + 1.2)
        for x in range(N):
            dx = x + .5 - cx
            if abs(dx) <= w:
                t = 2 if dx < -w * .3 else 1 if dx < w * .3 else 0
                if abs(dx) <= w * .3 and dx < 0: t = 3
                if sepa and dx < -w + 1 and y > y0 + punta: t = 0
                if sepa and dx > w - 1 and y > y0 + punta: t = 0
                cv.put(x, y, (ramp, t))

def esencia_piedra():
    cv = Cv()
    prisma(cv, 4.2, 6, 13, 2.1, 'piedra', 3, False)
    prisma(cv, 11.8, 5, 13, 2.1, 'piedra', 3, False)
    prisma(cv, 8.0, 1, 13, 2.7, 'piedra', 4)
    for x in range(1, 15):
        for y in (13, 14):
            if y == 14 and (x < 3 or x > 12): continue
            cv.put(x, y, ('piedra', 0 if y == 14 else 1))
    for x in (2, 3, 7, 12): cv.put(x, 13, ('moho', 1))
    for x in (3, 12): cv.put(x, 12, ('moho', 2))
    cv.put(2, 13, ('moho', 3)); cv.put(5, 13, ('moho', 2))
    return cv

def esencia_bosque():
    cv = Cv()
    cells = region(lambda px, py: abs(px - 8) <= 5.2 and abs(py - 8) <= 6.4 and abs(px - 8) + abs(py - 8) * .8 <= 7.2)
    prof = {}
    cur = set(cells); d = 0
    while cur:
        for c in cur: prof[c] = d
        cur = {(x, y) for (x, y) in cur if all((x + dx, y + dy) in cur for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
        d += 1
        cur = {c for c in cur if True}
        cur = {c for c in cur if c not in prof}
        # (erosion progresiva)
        if d > 6: break
    # recalcular profundidad por erosion real
    prof = {}
    cur = set(cells); d = 0
    while cur:
        nxt = {(x, y) for (x, y) in cur if all((x + dx, y + dy) in cur for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
        for c in cur - nxt: prof[c] = d
        cur = nxt; d += 1
    for (x, y) in cells:
        dx, dy = x + .5 - 8, y + .5 - 8
        p = prof[(x, y)]
        lado = ('arr' if dy < 0 else 'aba') if abs(dy) * .85 > abs(dx) else ('izq' if dx < 0 else 'der')
        if p == 0:   t = {'arr': 2, 'izq': 1, 'der': 0, 'aba': 0}[lado]
        elif p == 1: t = {'arr': 3, 'izq': 2, 'der': 1, 'aba': 1}[lado]
        else:        t = 2 if dx + dy < -1 else 1 if dx + dy < 2.5 else 0
        cv.put(x, y, ('verde', t))
    for q, t in (((8, 5), 3), ((8, 6), 3), ((8, 7), 2), ((8, 8), 2), ((8, 9), 1), ((7, 6), 3), ((9, 6), 2), ((7, 8), 3), ((9, 8), 2), ((8, 10), 1)):
        cv.put(q[0], q[1], ('verde', t))
    cv.put(4, 3, ('verde', 3)); cv.put(5, 3, ('verde', 3)); cv.put(4, 4, ('verde', 3))
    return cv

def esencia_sombra():
    cv = Cv()
    def f(px, py):
        y = py - 8.0
        if abs(y) > 6.8: return False
        w = 4.6 * (1 - ((y + 1.4) / (6.4 if y > -1.4 else 5.6)) ** 2) ** .8 if abs(y + 1.4) < 6.4 else 0
        return abs(px - 8) <= w
    for (x, y) in region(f):
        dx = x + .5 - 8
        t = 2 if dx < -.6 else 1 if dx < .6 else 0
        if y < 6 and dx < 0: t = 3 if y < 4 or dx > -2.2 else 2
        if dx > 1.2: t = 0 if y > 6 else 1
        if abs(dx) < .6: t = 3 if y < 7 else 2
        cv.put(x, y, ('somb', t))
    for p in ((8, 7), (8, 8), (7, 8), (8, 9)): cv.put(*p, ('lila', 3))
    cv.put(7, 7, ('lila', 2)); cv.put(9, 8, ('lila', 2)); cv.put(8, 10, ('lila', 2))
    return cv

def esencia_estrella():
    cv = Cv()
    cx, cy = 8.0, 8.5
    pts = []
    for i in range(10):
        r = 7.3 if i % 2 == 0 else 3.2
        a = -math.pi / 2 + i * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    def inside(px, py):
        c = False; j = len(pts) - 1
        for i in range(len(pts)):
            xi, yi = pts[i]; xj, yj = pts[j]
            if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi) + xi): c = not c
            j = i
        return c
    L = (-math.sqrt(.5), -math.sqrt(.5))
    for (x, y) in region(inside):
        dx, dy = x + .5 - cx, y + .5 - cy
        r = math.hypot(dx, dy)
        a = math.atan2(dy, dx) + math.pi / 2
        k = round(a / (2 * math.pi / 5)); eje = k * 2 * math.pi / 5 - math.pi / 2
        delta = math.atan2(math.sin(math.atan2(dy, dx) - eje), math.cos(math.atan2(dy, dx) - eje))
        n = eje + (math.pi / 2 if delta > 0 else -math.pi / 2)
        dot = math.cos(n) * L[0] + math.sin(n) * L[1]
        t = 3 if dot > .75 else 2 if dot > .1 else 1 if dot > -.55 else 0
        if r < 2.4: t = 3 if dx + dy < 1 else 2
        cv.put(x, y, ('oro', t))
    return cv

# ---------------------------------------------------------- amuletos
def cadena(cv):
    for i in range(5):
        c = 2 if i % 2 == 0 else 1
        cv.put(1+i, 0+i, ('oro', c)); cv.put(14-i, 0+i, ('oro', c))
        cv.put(2+i, 0+i, ('oro', 0)) if i in (0,) else None
    # anilla
    for p in ((7, 3, 2), (8, 3, 1), (7, 4, 1), (8, 4, 0)): cv.put(p[0], p[1], ('oro', p[2]))

def medallion(fondo, emblema, simbolo):
    cv = Cv()
    cadena(cv)
    cx, cy = 8.0, 10.0
    disco = region(lambda px, py: (px-cx)**2 + (py-cy)**2 <= 5.3**2)
    interior = {(x, y) for (x, y) in disco if all((x+dx, y+dy) in disco for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)))}
    for (x, y) in disco:
        if (x, y) in interior:
            dx, dy = x+.5-cx, y+.5-cy; k = (dx+dy)/5
            t = 0 if k > 0.45 else (2 if k < -0.45 else 1)
            cv.put(x, y, (fondo, t))
        else:
            dx, dy = x+.5-cx, y+.5-cy; k = (dx+dy)/5.3
            cv.put(x, y, ('oro', 3 if k < -0.75 else 2 if k < -0.2 else 0 if k > 0.45 else 1))
    # remaches de oro opuestos
    cv.put(5, 6, ('oro', 3)) if False else None
    for (x, y, ch) in simbolo:
        pass
    return cv, interior

def pintar(cv, filas, ox, oy, paleta, fondo=None):
    pts = {}
    for j, fila in enumerate(filas):
        for i, ch in enumerate(fila):
            if ch != '.':
                pts[(ox+i, oy+j)] = paleta[ch]
    if fondo:
        for (x, y) in pts:
            if (x+1, y+1) not in pts and cv.get(x+1, y+1) and cv.get(x+1, y+1)[0] == fondo:
                cv.put(x+1, y+1, (fondo, 0))
    for (x, y), m in pts.items():
        cv.put(x, y, m)

def amuleto_minero():
    cv, _ = medallion('piedra', None, [])
    P = {'a': ('crema', 3), 'b': ('madera', 2), 'c': ('madera', 1), 'd': ('crema', 2), 'e': ('crema', 1)}
    pica = [
    "..addd..",
    ".aa..ee.",
    "aa.bb.ee",
    "...bb...",
    "...bc...",
    "...bc...",
    "...cc...",
    ]
    pintar(cv, pica, 4, 6, P, 'piedra')
    for p in ((5, 12), (10, 8), (6, 6)): cv.put(*p, ('piedra', 2))
    return cv

def amuleto_pluma():
    cv, _ = medallion('mar', None, [])
    P = {'a': ('cielo', 3), 'b': ('cielo', 2), 'c': ('verde', 1), 'u': ('verde', 3), 'd': ('crema', 3), 'e': ('verde', 2), 'f': ('crema', 2)}
    pluma = [
    "......ua",
    "....bbeu",
    "...bbecc",
    "..abbdcc",
    ".abbdecc",
    "abbdcc..",
    ".fdc....",
    "fd......",
    ]
    pintar(cv, pluma, 4, 6, P, 'mar')
    return cv

def amuleto_ojo():
    cv, _ = medallion('somb', None, [])
    P = {'a': ('lila', 1), 'b': ('lila', 3), 'c': ('somb', 2), 'd': ('somb', 0), 'e': ('crema', 3), 'f': ('lila', 2), 'g': ('somb', 1)}
    ojo = [
    "..aaaa..",
    ".abbfba.",
    "abcccfba",
    "abcdecba",
    "abcddcba",
    ".abfbba.",
    "..aaaa..",
    ]
    pintar(cv, ojo, 4, 6, P, 'somb')
    return cv

def amuleto_concha():
    cv, _ = medallion('mar', None, [])
    P = {'a': ('crema', 3), 'b': ('crema', 2), 'c': ('crema', 1), 'd': ('crema', 0), 'e': ('mar', 3)}
    concha = [
    "..bbbb..",
    ".babbab.",
    "bcbabcbb",
    "bcbabcbb",
    ".bcbbcb.",
    "..bccb..",
    "...dd...",
    ]
    pintar(cv, concha, 4, 6, P, 'mar')
    return cv

def amuleto_corazon():
    cv, _ = medallion('selva', None, [])
    P = {'a': ('rojo', 1), 'b': ('rojo', 2), 'c': ('rojo', 0), 'd': ('rojo', 3), 'r': ('madera', 3), 's': ('cuero', 3), 't': ('madera', 2)}
    corazon = [
    ".bb..bb.",
    "bdbaabaa",
    "baaaaaac",
    ".aaaaaac",
    "..aaaac.",
    "...ac...",
    "..r.t.r.",
    ".r..r..t",
    ]
    pintar(cv, corazon, 4, 6, P, 'selva')
    return cv

def amuleto_trebol():
    cv, _ = medallion('selva', None, [])
    P = {'a': ('verde', 1), 'b': ('verde', 2), 'c': ('verde', 0), 'd': ('verde', 3), 'e': ('oro', 3), 's': ('oro', 2)}
    trebol = [
    ".bb..bb.",
    "bddaabdd",
    "baaaabaa",
    ".baeeab.",
    ".baeeab.",
    "baaaabaa",
    "bcaabcaa",
    ".cc..cc.",
    ]
    pintar(cv, trebol, 4, 6, P, 'selva')
    return cv

def varita():
    cv = Cv()
    mango(cv, 'madera', n=9, bandas=(2, 5), cinta='oro', virola='oro', pomo='oro')
    cabeza = [
    "..S..",
    ".YJY.",
    "YJGGy",
    "YGGgy",
    ".ygy.",
    "..y..",
    ]
    P = {'Y': ('oro', 2), 'y': ('oro', 0), 'J': ('verde', 3), 'G': ('verde', 1), 'g': ('verde', 0), 'S': ('oro', 3)}
    pintar(cv, cabeza, 10, 2, P)
    return cv
