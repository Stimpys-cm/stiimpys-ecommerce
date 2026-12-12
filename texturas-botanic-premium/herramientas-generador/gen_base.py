#!/usr/bin/env python3
"""Generador de texturas 16x16 premium para Botanic Survival."""
import math, sys, os
from PIL import Image

N = 16
S2 = math.sqrt(2)


def hx(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


# ------------------------------------------------------------------ rampas
RAMPS = {
    # oscuro, medio, claro, brillo
    'acero':   ['#454d5e', '#78839a', '#b3bece', '#f0f4fa'],
    'diam':    ['#17697f', '#27aec4', '#74e6e2', '#eafffd'],
    'neth':    ['#2a2333', '#4b4058', '#74688a', '#b9aed2'],
    'oro':     ['#a9650f', '#e0a221', '#f7d04e', '#fff6b8'],
    'madera':  ['#4a2e1a', '#7e5030', '#ad7640', '#d79d5a'],
    'maderaN': ['#3a272b', '#5c4247', '#82616a', '#aa8790'],
    'verde':   ['#1f5133', '#3b8a55', '#6fc486', '#d3ffdc'],
    'cuero':   ['#2e5e3a', '#4a8b5c', '#6fb283', '#b6e3c2'],
    'piedra':  ['#40454f', '#6b727e', '#9aa2ae', '#dde2ea'],
    'mar':     ['#18577e', '#349acd', '#7bd0ee', '#e3f9ff'],
    'somb':    ['#26134a', '#55329c', '#9568dc', '#e0cdff'],
    'cielo':   ['#2f6b8c', '#5a9fc2', '#7EB8D4', '#d6efff'],
    'crema':   ['#b8ad92', '#e0d6bb', '#F5F0E6', '#ffffff'],
    'rojo':    ['#6e1424', '#b82c3c', '#e8596a', '#ffc2c8'],
    'moho':    ['#2a4a2a', '#4a7a3a', '#7aa84a', '#c0e070'],
    'lila':    ['#5a3a9a', '#9a6ee0', '#c9a8ff', '#f3eaff'],
    'selva':   ['#12301d', '#1c442b', '#2E5E3A', '#3f7c50'],
    'ambar':   ['#8a4a12', '#c8761c', '#eda83a', '#ffe08a'],
}
for k in RAMPS:
    RAMPS[k] = [hx(c) for c in RAMPS[k]]


class Cv:
    def __init__(self):
        self.m = [[None] * N for _ in range(N)]  # (rampa, tono) o color directo

    def put(self, x, y, mat):
        if 0 <= x < N and 0 <= y < N:
            self.m[y][x] = mat

    def get(self, x, y):
        if 0 <= x < N and 0 <= y < N:
            return self.m[y][x]
        return None

    def color(self, mat):
        if mat is None:
            return None
        if isinstance(mat[0], str):
            return RAMPS[mat[0]][mat[1]]
        return mat

    def render(self, outline=True):
        img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
        cols = [[self.color(self.m[y][x]) for x in range(N)] for y in range(N)]
        for y in range(N):
            for x in range(N):
                if cols[y][x]:
                    img.putpixel((x, y), cols[y][x])
        if outline:
            for y in range(N):
                for x in range(N):
                    if cols[y][x]:
                        continue
                    best = None
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < N and 0 <= ny < N and cols[ny][nx]:
                            c = cols[ny][nx]
                            lum = c[0] * .3 + c[1] * .59 + c[2] * .11
                            if best is None or lum < best[0]:
                                best = (lum, c)
                    if best:
                        c = best[1]
                        # contorno: color vecino muy oscurecido, empujado a violeta frio
                        o = (int(c[0] * .22 + 14), int(c[1] * .2 + 9), int(c[2] * .24 + 20), 255)
                        img.putpixel((x, y), o)
        return img


def shade_mask(cv, cells, ramp, extra=None):
    """Sombrea un conjunto de celdas por bordes (luz arriba-izquierda)."""
    cells = set(cells)
    for (x, y) in cells:
        up = (x, y - 1) not in cells
        lf = (x - 1, y) not in cells
        dn = (x, y + 1) not in cells
        rt = (x + 1, y) not in cells
        t = 1
        if (up or lf) and not (dn or rt):
            t = 2
        elif (dn or rt) and not (up or lf):
            t = 0
        elif (dn and rt):
            t = 0
        elif (up and lf):
            t = 2
        cv.put(x, y, (ramp, t))


def uv(px, py, cx, cy):
    """u a lo largo de (1,1) abajo-der, s a lo largo de (1,-1) arriba-der."""
    dx, dy = px - cx, py - cy
    return (dx + dy) / S2, (dx - dy) / S2


def region(fn):
    return {(x, y) for x in range(N) for y in range(N) if fn(x + .5, y + .5)}


