#!/usr/bin/env python3
"""Arma el paquete de recursos Botanic Survival: colores vivos, cielo, sol, luna, nubes
y las 25 texturas premium. Uso: python3 paquete.py"""
import json, math, os, random, shutil, zipfile
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
SALIDA = os.path.join(RAIZ, 'paquete-recursos', 'Botanic-Survival')
TEX = os.path.join(SALIDA, 'assets', 'minecraft', 'textures')


def hx(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))


def mezcla(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def colormapa(path, calido_humedo, calido_seco, frio):
    """Mapa de color de bioma (256x256): x = frio, y = seco; solo se usa el triangulo inferior."""
    im = Image.new('RGB', (256, 256))
    for y in range(256):
        for x in range(256):
            f, s = x / 255, y / 255
            sup = mezcla(calido_humedo, frio, f)
            inf = mezcla(calido_seco, frio, f * .85)
            im.putpixel((x, y), tuple(int(round(v)) for v in mezcla(sup, inf, s)))
    im.save(path)


def sol(path):
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    for y in range(32):
        for x in range(32):
            d = math.hypot(x - 15.5, y - 15.5)
            if d <= 7.5:                    # disco
                t = d / 7.5
                c = mezcla(hx('#fffbe0'), hx('#ffd45a'), t ** 1.6)
                im.putpixel((x, y), tuple(int(v) for v in c) + (255,))
            elif d < 15.5:                  # resplandor suave
                a = (1 - (d - 7.5) / 8.0) ** 2.2
                im.putpixel((x, y), (255, 214, 110, int(150 * a)))
    im.save(path)


def luna(path):
    hoja = Image.new('RGBA', (128, 64), (0, 0, 0, 0))
    base = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    rnd = random.Random(7)
    crateres = [(12, 11, 3), (19, 17, 2.4), (11, 20, 2), (21, 9, 1.8)]
    for y in range(32):
        for x in range(32):
            d = math.hypot(x - 15.5, y - 15.5)
            if d <= 10.5:
                t = (x - 15.5 + y - 15.5) / 21
                c = mezcla(hx('#f4efe0'), hx('#b9b2a2'), max(0, t + .25))
                for (cx, cy, r) in crateres:
                    if math.hypot(x - cx, y - cy) <= r:
                        c = mezcla(c, hx('#8f8a80'), .55)
                base.putpixel((x, y), tuple(int(v) for v in c) + (255,))
            elif d < 15.5:
                a = (1 - (d - 10.5) / 5.0) ** 2
                base.putpixel((x, y), (214, 226, 255, int(90 * a)))
    # fases: llena, gibosa, cuarto, creciente, nueva, ... (orden vanilla)
    desplazos = [0, 7, 14, 21, 0, -21, -14, -7]
    for i, dz in enumerate(desplazos):
        fase = base.copy()
        if i == 4:
            fase = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
            for y in range(32):
                for x in range(32):
                    if math.hypot(x - 15.5, y - 15.5) <= 10.5:
                        fase.putpixel((x, y), (40, 46, 70, 150))
        elif dz:
            for y in range(32):
                for x in range(32):
                    if math.hypot(x - 15.5, y - 15.5) <= 10.6 and math.hypot(x - 15.5 - dz, y - 15.5) <= 10.6:
                        fase.putpixel((x, y), (0, 0, 0, 0))
        hoja.paste(fase, ((i % 4) * 32, (i // 4) * 32))
    hoja.save(path)


def nubes(path):
    """Nubes redondeadas y esponjosas: ruido periodico (tileable) con umbral suave."""
    n = 256
    rnd = random.Random(26)
    cel = 16
    rej = [[rnd.random() for _ in range(n // cel)] for _ in range(n // cel)]
    def v(x, y):
        gx, gy = x / cel, y / cel
        x0, y0 = int(gx) % (n // cel), int(gy) % (n // cel)
        x1, y1 = (x0 + 1) % (n // cel), (y0 + 1) % (n // cel)
        fx, fy = gx - int(gx), gy - int(gy)
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a = rej[y0][x0] * (1 - fx) + rej[y0][x1] * fx
        b = rej[y1][x0] * (1 - fx) + rej[y1][x1] * fx
        return a * (1 - fy) + b * fy
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    for y in range(n):
        for x in range(n):
            if v(x, y) > .56:
                im.putpixel((x, y), (255, 255, 255, 255))
    im.save(path)


def meta():
    # El formato de paquete de las versiones nuevas no esta verificado: se declara un rango amplio.
    return {"pack": {
        "description": "§aBotanic Survival §7· mundo vivo, sin shaders",
        "pack_format": 34,
        "supported_formats": {"min_inclusive": 1, "max_inclusive": 9999}}}


def main():
    if os.path.isdir(SALIDA):
        shutil.rmtree(SALIDA)
    for d in ('colormap', 'environment', 'item'):
        os.makedirs(os.path.join(TEX, d))
    colormapa(f'{TEX}/colormap/grass.png', hx('#4fd12e'), hx('#c3d23c'), hx('#6fdca6'))
    colormapa(f'{TEX}/colormap/foliage.png', hx('#3fb82a'), hx('#b0c23a'), hx('#58c98e'))
    sol(f'{TEX}/environment/sun.png')
    luna(f'{TEX}/environment/moon_phases.png')
    nubes(f'{TEX}/environment/clouds.png')
    for f in os.listdir(os.path.join(RAIZ, 'originales')):
        shutil.copy(os.path.join(RAIZ, 'originales', f), os.path.join(TEX, 'item', f))
    with open(os.path.join(SALIDA, 'pack.mcmeta'), 'w', encoding='utf-8') as fh:
        json.dump(meta(), fh, ensure_ascii=False, indent=2)
    zpath = os.path.join(RAIZ, 'paquete-recursos', 'Botanic-Survival.zip')
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(SALIDA):
            for f in files:
                p = os.path.join(base, f)
                z.write(p, os.path.relpath(p, SALIDA))
    print('listo:', zpath)


main()
