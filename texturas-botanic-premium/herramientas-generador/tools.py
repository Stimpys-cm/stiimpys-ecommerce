import math
from gen_base import *

def mango(cv, madera, n=9, bandas=(), cinta=None, virola=None, pomo=None):
    for i in range(n):
        x, y = 1 + i, 14 - i
        cv.put(x, y, (madera, 2 if i % 2 == 0 else 1))
        cv.put(x + 1, y, (madera, 1 if i % 2 == 0 else 0))
        if i in bandas and cinta:
            cv.put(x, y, (cinta, 2)); cv.put(x + 1, y, (cinta, 1))
    if pomo:
        cv.put(1, 14, (pomo, 2)); cv.put(2, 14, (pomo, 1)); cv.put(1, 15, (pomo, 0)) if False else None
    if virola:
        x, y = 1 + (n - 1), 14 - (n - 1)
        cv.put(x, y, (virola, 2)); cv.put(x + 1, y, (virola, 1))

TIER = {
 1: dict(m='acero', w='madera', cinta='cuero', bandas=(2, 3), virola=None, pomo=None),
 2: dict(m='diam', w='madera', cinta='oro', bandas=(2,), virola='oro', pomo='oro'),
 3: dict(m='neth', w='maderaN', cinta='oro', bandas=(2,), virola='oro', pomo='oro'),
}

def base(t, n=9):
    T = TIER[t]; cv = Cv()
    mango(cv, T['w'], n=n, bandas=T['bandas'], cinta=T['cinta'], virola=T['virola'], pomo=T['pomo'])
    return T, cv

def glint(cv, head, ramp):
    for (x, y) in head:
        if (x, y-1) not in head and (x-1, y) not in head and (x+1, y-1) not in head:
            cv.put(x, y, (ramp, 3))

def martillo(t):
    T, cv = base(t)
    cx, cy = 11.0, 5.5
    def f(px, py):
        u, s = uv(px, py, cx, cy)
        return abs(u) <= 4.4 and abs(s) <= 2.1 and abs(u)/4.4 + abs(s)/2.1 <= 1.65
    head = region(f)
    shade_mask(cv, head, T['m'])
    for (x, y) in head:
        u, s = uv(x+.5, y+.5, cx, cy); b = cv.get(x, y)[1]
        if abs(u) >= 3.1: cv.put(x, y, (T['m'], 2 if b < 2 else 3))
        elif abs(u) >= 2.3: cv.put(x, y, (T['m'], 0))
        if t >= 2 and abs(u) < 1.05: cv.put(x, y, ('oro', b))
    if t == 1:
        cv.put(11, 5, ('cuero', 2)); cv.put(10, 4, ('cuero', 1))
    else:
        cv.put(11, 5, ('verde', 1)); cv.put(10, 4, ('verde', 3)); cv.put(11, 4, ('verde', 2)); cv.put(10, 5, ('verde', 2))
    if t == 3:
        for p in ((8, 3), (13, 7)):
            if cv.get(*p): cv.put(*p, ('oro', 2))
    return cv

def pala(t):
    T, cv = base(t, 8)
    cx, cy = 10.6, 5.9
    def f(px, py):
        u, s = uv(px, py, cx, cy)
        s0 = s - 0.6
        if abs(s0) > 4.0: return False
        w = 2.6 * math.sqrt(max(0, 1 - (s0/4.0)**2)) * (1 - 0.15*(s0/4.0))
        return abs(u) <= w + 0.1
    head = region(f)
    shade_mask(cv, head, T['m'])
    for (x, y) in head:
        u, s = uv(x+.5, y+.5, cx, cy); b = cv.get(x, y)[1]
        if abs(u) < 0.55 and s > -1.2: cv.put(x, y, (T['m'], 3 if 0.3 < s < 2.0 else max(0, b-1) if s > 2.6 else 2))
        if t >= 2 and s < -2.0: cv.put(x, y, ('oro', b))
    if t >= 2:
        cv.put(10, 5, ('verde', 1)); cv.put(10, 4, ('verde', 3)) if False else None
    if t == 3:
        for p in ((12, 3), (13, 4)):
            if cv.get(*p): cv.put(*p, ('oro', 2))
    return cv

def hacha(t):
    T, cv = base(t)
    cx, cy = 11.0, 5.5
    def f(px, py):
        u, s = uv(px, py, cx, cy)
        if abs(s) > 3.6 or u < -1.8: return False
        return u <= 2.2 + 2.3 * (s/3.6)**2
    head = region(f)
    shade_mask(cv, head, T['m'])
    for (x, y) in head:
        u, s = uv(x+.5, y+.5, cx, cy); b = cv.get(x, y)[1]
        if u < -0.6: cv.put(x, y, (T['m'], max(0, b-1)))
        if u > 3.2 - 1.6*abs(s)/3.6 and u > 1.9: cv.put(x, y, (T['m'], 3))
        if t >= 2 and -0.6 <= u < 0.4: cv.put(x, y, ('oro', b))
    if t == 1: cv.put(11, 5, ('cuero', 2))
    else: cv.put(11, 5, ('verde', 1)); cv.put(11, 6, ('verde', 2)) if False else None
    if t == 3:
        for p in ((13, 6), (12, 3)):
            if cv.get(*p): cv.put(*p, ('oro', 2))
    return cv

def azada(t):
    T, cv = base(t)
    cx, cy = 11.0, 5.5
    def f(px, py):
        u, s = uv(px, py, cx, cy)
        barra = -1.3 <= u <= 4.6 and abs(s) <= 1.15
        hoja = 2.0 <= u <= 4.7 and -3.6 <= s <= 1.15
        return barra or hoja
    head = region(f)
    shade_mask(cv, head, T['m'])
    for (x, y) in head:
        u, s = uv(x+.5, y+.5, cx, cy); b = cv.get(x, y)[1]
        if u > 3.7 and s < 0.6: cv.put(x, y, (T['m'], 3))
        if t >= 2 and -1.3 <= u < -0.1: cv.put(x, y, ('oro', b))
    if t >= 2: cv.put(11, 5, ('verde', 1))
    if t == 3:
        for p in ((13, 5),):
            if cv.get(*p): cv.put(*p, ('oro', 2))
    return cv
