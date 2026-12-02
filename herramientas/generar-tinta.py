#!/usr/bin/env python3
# ─────────────────────────────────────────────────────────────────────
#  herramientas/generar-tinta.py — genera css/tienda/tinta-auto.css · v65
#
#  La tienda pública (catálogo, ficha, carrito, pago, cuenta, términos e
#  inicio) usa el tema "tinta" (html.tinta): fondo casi negro y letras
#  crema, igual que el inicio. Las hojas originales tienen cientos de
#  colores claros fijos (#fff, #f7f4ef, #1a1f2e…). En lugar de reescribirlas,
#  este script las lee en el orden de sus paquetes (herramientas/paquetes.json)
#  y, por cada regla con colores, escribe la misma regla con prefijo
#  html.tinta y los colores volteados:
#    · neutros: claro ↔ oscuro (un botón negro con texto blanco pasa a crema
#      con texto tinta; una tarjeta blanca pasa a gris tinta),
#    · pasteles de fondo → el mismo tono, oscuro,
#    · textos oscuros con color (verde, azul marino…) → el mismo tono, claro,
#    · el azul de la marca, los rojos, verdes y amarillos fuertes se quedan.
#  Las variables (--black, --pm-ink, --card…) también se voltean, así que lo
#  que usa var(...) cambia solo. No se toca ningún archivo original.
#
#  Uso:  pip install tinycss2   →   python3 herramientas/generar-tinta.py
#  Hay que volver a correrlo si cambian los .css de la tienda, y después:
#  npm run construir. Los retoques a mano van en css/tienda/tinta.css (manda).
# ─────────────────────────────────────────────────────────────────────
import re, os, json, math
import tinycss2

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SALIDA = os.path.join(RAIZ, 'css', 'tienda', 'tinta-auto.css')
PAQUETES = ['css/dist/inicio.css', 'css/dist/tienda.css', 'css/dist/prenda.css', 'css/dist/carrito.css',
            'css/dist/pagar.css', 'css/dist/cuenta.css', 'css/dist/sencilla.css']
NO_PROCESAR = {'css/comun/fuentes.css', 'css/tienda/inmersivo.css', 'css/tienda/tinta.css', 'css/tienda/tinta-auto.css'}
# Clases que van en <html>: un selector que empieza con ellas se pega a html.tinta
CLASES_HTML = {'home', 'js-mov', 'motion-pro', 'motion-loaded', 'motion-pointer', 'multi-bazar', 'lenis',
               'lenis-smooth', 'inm', 'inm-js', 'inm-rv', 'inm-listo', 'inm-gsap', 'tinta'}

# ── Color ────────────────────────────────────────────────────────────
NOMBRES = {'white': (255, 255, 255), 'black': (0, 0, 0)}
RE_COLOR = re.compile(r'#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\(\s*[\d.]+%?\s*[, ]\s*[\d.]+%?\s*[, ]\s*[\d.]+%?\s*(?:[,/]\s*[\d.]+%?\s*)?\)|(?<![\w-])(?:white|black)(?![\w-])', re.I)

def parsear(txt):
    t = txt.lower()
    if t in NOMBRES: return (*NOMBRES[t], 1.0)
    if t.startswith('#'):
        h = t[1:]
        if len(h) in (3, 4): h = ''.join(c * 2 for c in h)
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(h[6:8], 16) / 255 if len(h) == 8 else 1.0)
    n = re.findall(r'[\d.]+%?', t)
    v = lambda x, i: float(x[:-1]) * (2.55 if i < 3 else 0.01) if x.endswith('%') else float(x)
    vals = [v(x, i) for i, x in enumerate(n)]
    return (round(vals[0]), round(vals[1]), round(vals[2]), vals[3] if len(vals) > 3 else 1.0)

def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def delin(c):
    c = max(0.0, min(1.0, c))
    return round(255 * (12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055))
def oklch(r, g, b):
    r, g, b = lin(r), lin(g), lin(b)
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
    A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return L, math.hypot(A, B), math.degrees(math.atan2(B, A)) % 360
def rgb(L, C, H):
    A, B = C * math.cos(math.radians(H)), C * math.sin(math.radians(H))
    l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
    m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
    s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3
    return (delin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
            delin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            delin(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s))
def texto_color(r, g, b, a):
    return f'#{r:02x}{g:02x}{b:02x}' if a >= 0.999 else f'rgba({r},{g},{b},{round(a, 3)})'

# Neutros: claro ↔ oscuro. Blanco → gris tinta (tarjeta); casi negro → crema.
def voltear_L(L):
    return max(0.155, min(0.955, 1.14 - L * 0.95))
TINTA = (11, 12, 16)      # --i-ink
CREMA = (243, 239, 231)   # --i-cream

def papel_prop(p):
    if p in ('background', 'background-color', 'background-image'): return 'fondo'
    if p in ('color', 'fill', 'stroke', 'caret-color', 'text-decoration-color', '-webkit-text-fill-color', 'accent-color', 'column-rule-color'): return 'texto'
    if p.startswith('border') or p.startswith('outline'): return 'borde'
    return None   # las sombras se quedan: sobre tinta casi no se ven y no estorban
def papel_var(nombre, L):
    n = nombre.lower()
    if re.search(r'border|line|sep|rejilla', n): return 'borde'
    if re.search(r'paper|papel|card|white|surface|gray|mid|bg|fondo|cream|soft', n): return 'fondo'
    if re.search(r'ink|text|black|dark|muted|txt', n): return 'texto'
    return 'fondo' if L > 0.7 else 'texto'

def mapear(txt, papel, ctx=None):
    r, g, b, a = parsear(txt)
    if a <= 0.001: return txt
    L, C, H = oklch(r, g, b)
    neutro = C < 0.03 or (L < 0.3 and C < 0.06)
    if not neutro:
        # Texto de color (azul de enlaces, verde de descuentos, rojo): más claro para que se lea sobre tinta
        if papel == 'texto' and L < 0.74 and C >= 0.06 and not (ctx or {}).get('fondo_color') and not (ctx or {}).get('es_var'): return texto_color(*rgb(0.8, min(C, 0.14), H), a)
        if 0.42 <= L <= 0.8 and C >= 0.08: return txt                   # colores fuertes (azul, rojo, verde): igual
        if papel == 'fondo' and L > 0.8: return texto_color(*rgb(0.27, min(max(C * 1.4, 0.03), 0.06), H), a)   # pastel → tinte oscuro
        if papel in ('texto', 'borde') and L < 0.55: return texto_color(*rgb(0.8, min(C, 0.13), H), a)        # tono oscuro → claro
        if papel == 'borde' and L > 0.8: return texto_color(*rgb(0.36, min(C, 0.06), H), a)
        return txt
    if a < 0.999:
        if L < 0.45:   # negro transparente
            if papel == 'fondo': return f'rgba(0,0,0,{round(min(0.75, a + 0.2), 3)})' if a > 0.3 else f'rgba(243,239,231,{round(min(0.1, a * 1.2), 3)})'
            return f'rgba(243,239,231,{round(min(0.9, a * 1.15), 3)})'
        # blanco transparente: como texto o borde casi siempre va sobre algo oscuro → se queda
        if papel == 'fondo': return f'rgba(18,20,26,{round(a, 3)})' if a > 0.4 else f'rgba(243,239,231,{round(a * 0.2, 3)})'
        return txt
    # Texto blanco: va sobre algo oscuro o de color (botón, etiqueta, foto) → se queda,
    # salvo que el fondo de la misma regla sea una variable "tinta" (var(--black)…),
    # que en este tema es crema: ahí el texto pasa a tinta.
    if papel == 'texto' and L > 0.93:
        return 'var(--i-ink, #0b0c10)' if (ctx or {}).get('fondo_var_tinta') else txt
    # Fondos negros (botones, barras, etiquetas oscuras): gris tinta un poco elevado,
    # para que su texto blanco se siga leyendo
    if papel == 'fondo' and L < 0.35: return '#1d2029'
    if papel == 'borde':
        if L > 0.6: return 'rgba(243,239,231,0.14)'
        if L < 0.35: return 'rgba(243,239,231,0.85)'
        return 'rgba(243,239,231,0.3)'
    nL = voltear_L(L)
    if papel == 'texto' and nL >= 0.86: return 'var(--i-cream, #f3efe7)'
    if nL >= 0.94: return 'var(--i-cream, #f3efe7)'
    if nL <= 0.16: return 'var(--i-ink, #0b0c10)'
    return texto_color(*rgb(nL, 0.012, 266), 1.0)   # grises fríos, como la tinta del inicio

def reemplazar(valor, papel, ctx=None):
    return RE_COLOR.sub(lambda m: mapear(m.group(0), papel, ctx), valor)

# ── Selectores ───────────────────────────────────────────────────────
def prefijo(s):
    s = s.strip()
    if s.startswith(':root'): return 'html.tinta' + s[5:]
    if re.match(r'^html\b', s): return re.sub(r'^html', 'html.tinta', s, count=1)
    m = re.match(r'^((?:\.[\w-]+|:not\([^)]*\))+)(.*)$', s, re.S)
    if m:
        clases = re.findall(r'\.([\w-]+)', m.group(1))
        if clases and all(c in CLASES_HTML for c in clases):
            return 'html.tinta' + m.group(1) + m.group(2)
    if s.startswith('body'): return 'html.tinta ' + s
    return 'html.tinta ' + s

def selectores(prelude):
    s = tinycss2.serialize(prelude).strip()
    partes, prof, act = [], 0, ''
    for ch in s:
        if ch == '(': prof += 1
        elif ch == ')': prof -= 1
        if ch == ',' and prof == 0: partes.append(act); act = ''
        else: act += ch
    partes.append(act)
    return [p.strip() for p in partes if p.strip()]

cuenta = {'reglas': 0, 'decl': 0}
def procesar(reglas, salida):
    for r in reglas:
        if r.type == 'at-rule':
            if r.lower_at_keyword in ('media', 'supports') and r.content is not None:
                hijo = []
                procesar(tinycss2.parse_rule_list(r.content, skip_comments=True, skip_whitespace=True), hijo)
                if hijo: salida.append(f'@{r.lower_at_keyword} {tinycss2.serialize(r.prelude).strip()} {{\n' + '\n'.join(hijo) + '\n}')
            continue
        if r.type != 'qualified-rule': continue
        sels = selectores(r.prelude)
        if not sels or any('inm' in s.split(' ')[0] or s.startswith('html.inm') for s in sels): continue
        decls = [d for d in tinycss2.parse_declaration_list(r.content, skip_comments=True, skip_whitespace=True) if d.type == 'declaration']
        nuevas = []
        ctx = {}
        for d in decls:
            if papel_prop(d.lower_name) == 'fondo' and re.search(r'var\(--(black|text-dark|pm-ink|tp-tinta|ink)\b', tinycss2.serialize(d.value)):
                ctx['fondo_var_tinta'] = True
            if papel_prop(d.lower_name) == 'fondo':
                for m in RE_COLOR.finditer(tinycss2.serialize(d.value)):
                    rr, gg, bb, aa = parsear(m.group(0)); L, C, _ = oklch(rr, gg, bb)
                    if aa > 0.6 and C >= 0.06: ctx['fondo_color'] = True   # botón o etiqueta de color: su texto se queda
            if papel_prop(d.lower_name) == 'fondo':
                for m in RE_COLOR.finditer(tinycss2.serialize(d.value)):
                    rr, gg, bb, aa = parsear(m.group(0)); L, C, _ = oklch(rr, gg, bb)
                    if aa > 0.9 and L < 0.35 and C < 0.06: ctx['fondo_negro'] = True
        for d in decls:
            nombre = d.name if d.name.startswith('--') else d.lower_name
            valor = tinycss2.serialize(d.value).strip()
            imp = ' !important' if d.important else ''
            # Letras: Bebas Neue → Anton (var(--i-disp)); Playfair → Instrument Serif; DM Sans/Poppins → Geist
            if nombre in ('font-family', 'font') and re.search(r'Bebas|Playfair|DM Sans|Poppins', valor):
                nuevo = re.sub(r"['\"]?Bebas Neue['\"]?", 'var(--i-disp)', valor)
                nuevo = re.sub(r"['\"]?Playfair Display['\"]?", 'var(--i-serif)', nuevo)
                nuevo = re.sub(r"['\"]?(DM Sans|Poppins)['\"]?", 'var(--i-sans)', nuevo)

                nuevas.append(f'  {nombre}: {nuevo}{imp};')
                if 'Bebas' in valor:
                    nuevas.append(f'  font-weight: 400{imp};')
                    nuevas.append(f'  letter-spacing: .01em{imp};')
                continue
            if not RE_COLOR.search(valor): continue
            if nombre.startswith('--'):
                ctx = {**ctx, 'es_var': True}   # una variable puede ser fondo de un botón: el azul se queda
                rr, gg, bb, _ = parsear(RE_COLOR.search(valor).group(0))
                papel = papel_var(nombre, oklch(rr, gg, bb)[0])
            else:
                papel = papel_prop(nombre)
                if not papel: continue
            nuevo = reemplazar(valor, papel, ctx)
            ctx.pop('es_var', None)
            if nuevo != valor:
                nuevas.append(f'  {nombre}: {nuevo}{" !important" if d.important else ""};')
        if nuevas:
            cuenta['reglas'] += 1; cuenta['decl'] += len(nuevas)
            salida.append(', '.join(prefijo(s) for s in sels) + ' {\n' + '\n'.join(nuevas) + '\n}')

paquetes = json.load(open(os.path.join(RAIZ, 'herramientas', 'paquetes.json'), encoding='utf-8'))
fuentes = []
for p in PAQUETES:
    for f in paquetes[p]:
        if f not in fuentes and f not in NO_PROCESAR: fuentes.append(f)
bloques = []
for f in fuentes:
    css = open(os.path.join(RAIZ, f), encoding='utf-8').read()
    hijo = []
    procesar(tinycss2.parse_stylesheet(css, skip_comments=True, skip_whitespace=True), hijo)
    if hijo: bloques.append(f'/* ── {f} ── */\n' + '\n'.join(hijo))
cab = ('/* GENERADO por herramientas/generar-tinta.py: no editar a mano (los retoques van en css/tienda/tinta.css).\n'
       '   Los colores claros fijos de la tienda, volteados para el tema tinta (html.tinta). */\n')
open(SALIDA, 'w', encoding='utf-8').write(cab + '\n\n'.join(bloques) + '\n')
print(f'✔ {SALIDA}: {cuenta["reglas"]} reglas, {cuenta["decl"]} colores, de {len(fuentes)} hojas')
