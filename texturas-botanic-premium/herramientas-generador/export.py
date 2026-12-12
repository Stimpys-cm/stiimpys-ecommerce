import os, sys
sys.path.insert(0, '.')
import items as I, tools as T, prev
from PIL import Image
OUT = '/home/user/stiimpys-ecommerce/texturas-botanic-premium'
os.makedirs(OUT + '/originales', exist_ok=True); os.makedirs(OUT + '/vista-grande', exist_ok=True)
L = {}
for nombre, f in (('martillo', T.martillo), ('pala', T.pala), ('hacha', T.hacha), ('azada', T.azada)):
    for t in (1, 2, 3): L[f'{nombre}_{t}'] = f(t)
L['varita'] = I.varita()
for k in ('piedra', 'bosque', 'cosecha', 'mar', 'sombra', 'estrella'): L['esencia_' + k] = getattr(I, 'esencia_' + k)()
L['accesorio_amuleto-minero'] = I.amuleto_minero(); L['accesorio_pluma-viento'] = I.amuleto_pluma()
L['accesorio_ojo-noche'] = I.amuleto_ojo(); L['accesorio_concha-mar'] = I.amuleto_concha()
L['accesorio_corazon-raiz'] = I.amuleto_corazon(); L['accesorio_trebol'] = I.amuleto_trebol()
orden = ['accesorio_amuleto-minero', 'accesorio_pluma-viento', 'accesorio_corazon-raiz', 'accesorio_ojo-noche', 'accesorio_concha-mar',
         'accesorio_trebol', 'azada_1', 'azada_2', 'azada_3', 'esencia_bosque',
         'esencia_cosecha', 'esencia_estrella', 'esencia_mar', 'esencia_piedra', 'esencia_sombra',
         'martillo_1', 'martillo_2', 'martillo_3', 'hacha_1', 'hacha_2',
         'hacha_3', 'pala_1', 'pala_2', 'pala_3', 'varita']
assert sorted(orden) == sorted(L), set(L) ^ set(orden)
imgs = []
for k in orden:
    im = L[k].render(); assert im.size == (16, 16)
    im.save(f'{OUT}/originales/{k}.png')
    im.resize((256, 256), Image.NEAREST).save(f'{OUT}/vista-grande/{k}.png')
    imgs.append(im)
prev.sheet(imgs, 5, 28, f'{OUT}/hoja-todas.png')
print(len(imgs), 'texturas')
