"""Prepara fotos para litofanías: recorta a la proporción pedida, pasa a grises y guarda una cuadrícula.
Uso: python3 lito-fotos.py salida.json ancho_mm alto_mm foto1 [foto2 ...]  (res 0.2 mm)
Para recortar distinto: foto.jpg@cx,cy (centro del recorte en 0..1, por defecto 0.5,0.5)
"""
import sys, json
import numpy as np
from PIL import Image, ImageOps, ImageFilter
out, W, H = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
RES = 0.2
nx, ny = int(W / RES) + 1, int(H / RES) + 1
res = []
for arg in sys.argv[4:]:
    f, _, c = arg.partition('@'); cx, cy = (map(float, c.split(','))) if c else (0.5, 0.5)
    im = Image.open(f).convert('RGB')
    iw, ih = im.size; ar = W / H
    if iw / ih > ar: cw, ch = ih * ar, ih
    else: cw, ch = iw, iw / ar
    x0 = min(max(cx * iw - cw / 2, 0), iw - cw); y0 = min(max(cy * ih - ch / 2, 0), ih - ch)
    im = im.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch))).resize((nx, ny), Image.LANCZOS)
    g = ImageOps.autocontrast(im.convert('L'), cutoff=1).filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
    a = np.asarray(g, np.float32) / 255
    res.append([round(float(v), 3) for v in a.ravel()])
    print(f, '→', nx, '×', ny)
json.dump({'nx': nx, 'ny': ny, 'w': W, 'h': H, 'fotos': res}, open(out, 'w'))
