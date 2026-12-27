"""Descarga alturas reales (AWS Terrain Tiles, datos abiertos) de una zona y las guarda como cuadrícula.
Uso: python3 scripts/productos/relieve-datos.py lat_sur lat_norte lon_oeste lon_este salida.json [zoom] [celdas]
"""
import sys, math, io, json, urllib.request
import numpy as np
from PIL import Image
s, n, w, e = map(float, sys.argv[1:5]); out = sys.argv[5]
z = int(sys.argv[6]) if len(sys.argv) > 6 else 12
cells = int(sys.argv[7]) if len(sys.argv) > 7 else 300
def tile(lat, lon):
    x = (lon + 180) / 360 * 2 ** z
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * 2 ** z
    return x, y
x0, y0 = tile(n, w); x1, y1 = tile(s, e)
tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
mos = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
for ty in range(ty0, ty1 + 1):
    for tx in range(tx0, tx1 + 1):
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png'
        im = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=30).read())).convert('RGB'), np.float32)
        h = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
        mos[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = h
# recorte en píxeles del mosaico
px0, py0, px1, py1 = (x0 - tx0) * 256, (y0 - ty0) * 256, (x1 - tx0) * 256, (y1 - ty0) * 256
# tamaño real en km (para mantener proporción)
lat_c = (s + n) / 2
wkm = (e - w) * 111.32 * math.cos(math.radians(lat_c)); hkm = (n - s) * 110.57
nx = cells if wkm >= hkm else int(cells * wkm / hkm); ny = int(nx * hkm / wkm)
xs = np.linspace(px0, px1, nx); ys = np.linspace(py0, py1, ny)
X, Y = np.meshgrid(xs, ys)
xi, yi = np.clip(X.astype(int), 0, mos.shape[1] - 2), np.clip(Y.astype(int), 0, mos.shape[0] - 2)
fx, fy = X - xi, Y - yi
H = mos[yi, xi] * (1 - fx) * (1 - fy) + mos[yi, xi + 1] * fx * (1 - fy) + mos[yi + 1, xi] * (1 - fx) * fy + mos[yi + 1, xi + 1] * fx * fy
json.dump({'nx': nx, 'ny': ny, 'wkm': wkm, 'hkm': hkm, 'h': [round(float(v), 1) for v in H.ravel()]}, open(out, 'w'))
print(f'{nx}×{ny} celdas, {wkm:.1f}×{hkm:.1f} km, altura {H.min():.0f}–{H.max():.0f} m')
