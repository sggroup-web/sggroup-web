"""Lámpara con foto escondida (litofanía cilíndrica) + base para vela LED de 38 mm.

Uso: python3 scripts/productos/lampara.py foto.jpg carpeta-salida [--alto 100] [--diam 81]

Genera:
  pantalla.stl  → el cilindro con la foto en relieve (imprimir de pie, 100 % relleno, blanco)
  base.stl      → base con hueco para vela LED de 38 mm (cualquier color)
  lampara.3mf   → ambas piezas
"""
import sys, struct, math, zipfile, argparse
import numpy as np
from PIL import Image, ImageOps

ap = argparse.ArgumentParser()
ap.add_argument('foto'); ap.add_argument('out')
ap.add_argument('--alto', type=float, default=100)  # alto de la pantalla
ap.add_argument('--rin', type=float, default=37.6)  # radio interior (entra en la base)
ap.add_argument('--tmin', type=float, default=0.8)  # grosor en partes claras
ap.add_argument('--tmax', type=float, default=3.0)  # grosor en partes oscuras
ap.add_argument('--tfondo', type=float, default=1.3)  # grosor del resto (brilla parejo)
ap.add_argument('--res', type=float, default=0.25)  # tamaño de celda en mm
ap.add_argument('--arco', type=float, default=0)  # grados que ocupa la foto (0 = automático)
a = ap.parse_args()
import os; os.makedirs(a.out, exist_ok=True)

H, RIN = a.alto, a.rin
RIM_B, RIM_T, TRIM = 5.0, 3.0, 3.0  # aros sólidos abajo/arriba y su grosor
IMG_Z0, IMG_Z1 = RIM_B + 3, H - RIM_T - 3

# ── Foto → mapa de grosor ──
im = Image.open(a.foto)
if im.mode in ('RGBA', 'LA', 'P'):
    im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg
g = ImageOps.autocontrast(im.convert('L'), cutoff=0.5)
gray = np.asarray(g, dtype=np.float32) / 255.0
ih, iw = gray.shape
img_h = IMG_Z1 - IMG_Z0
rmid = RIN + 1.5
arc = math.radians(a.arco) if a.arco else min(img_h * iw / ih / rmid, math.radians(300))
img_w = arc * rmid
# Si la foto queda más ancha que lo permitido, se recorta el alto para conservar proporción.
eff_h = min(img_h, img_w * ih / iw)
zc = (IMG_Z0 + IMG_Z1) / 2
z0i, z1i = zc - eff_h / 2, zc + eff_h / 2

C = int(round(2 * math.pi * rmid / a.res / 4)) * 4
Z = int(round(H / a.res)) + 1
th = np.linspace(0, 2 * math.pi, C, endpoint=False)
zz = np.linspace(0, H, Z)
TH, ZZ = np.meshgrid(th, zz)  # (Z, C)

# Ángulo relativo al frente (−Y = −90°), positivo hacia la derecha del espectador
rel = (TH - (-math.pi / 2) + math.pi) % (2 * math.pi) - math.pi
u = (rel / arc) + 0.5  # 0..1 de izquierda a derecha
v = (z1i - ZZ) / (z1i - z0i)  # 0 arriba de la foto
inside = (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)

def sample(u, v):
    x = np.clip(u, 0, 1) * (iw - 1); y = np.clip(v, 0, 1) * (ih - 1)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    x1 = np.minimum(x0 + 1, iw - 1); y1 = np.minimum(y0 + 1, ih - 1)
    fx, fy = x - x0, y - y0
    return (gray[y0, x0] * (1 - fx) * (1 - fy) + gray[y0, x1] * fx * (1 - fy) + gray[y1, x0] * (1 - fx) * fy + gray[y1, x1] * fx * fy)

b = sample(u, v)
t_img = a.tmin + (1 - b ** 1.0) * (a.tmax - a.tmin)
T = np.where(inside, t_img, a.tfondo)
# Marco delgado alrededor de la foto (se ve oscuro al prender)
du = np.minimum(np.abs(u * img_w), np.abs((1 - u) * img_w)); dv = np.minimum(np.abs(v * eff_h), np.abs((1 - v) * eff_h))
outside_d = np.where(inside, 0, np.hypot(np.where((u < 0) | (u > 1), np.minimum(np.abs(u), np.abs(u - 1)) * img_w, 0), np.where((v < 0) | (v > 1), np.minimum(np.abs(v), np.abs(v - 1)) * eff_h, 0)))
frame = (~inside) & (outside_d > 1.0) & (outside_d < 2.2)
T = np.where(frame, a.tmax, T)
# Aros sólidos
T = np.where((ZZ <= RIM_B) | (ZZ >= H - RIM_T), TRIM, T)
ROUT = RIN + T

# ── Malla cerrada: superficie exterior + interior + tapas ──
def ring_idx(r, c, base): return base + r * C + (c % C)
VO = np.stack([ROUT * np.cos(TH), ROUT * np.sin(TH), ZZ], -1).reshape(-1, 3)
# Interior liso: solo un anillo abajo y otro arriba (mucho menos triángulos)
VI = np.stack([RIN * np.cos(TH[[0, -1]]), RIN * np.sin(TH[[0, -1]]), ZZ[[0, -1]]], -1).reshape(-1, 3)
V = np.concatenate([VO, VI]).astype(np.float32)
NO = Z * C
r, c = np.meshgrid(np.arange(Z - 1), np.arange(C), indexing='ij'); r = r.ravel(); c = c.ravel()
a00 = r * C + c; a01 = r * C + (c + 1) % C; a10 = (r + 1) * C + c; a11 = (r + 1) * C + (c + 1) % C
tris = [np.stack([a00, a01, a11], 1), np.stack([a00, a11, a10], 1)]  # exterior (normal hacia afuera)
cc = np.arange(C); cn = (cc + 1) % C
i0, i1 = NO + cc, NO + C + cc; i0n, i1n = NO + cn, NO + C + cn
tris += [np.stack([i0, i1n, i0n], 1), np.stack([i0, i1, i1n], 1)]  # interior
top, bot = (Z - 1) * C, 0
tris += [np.stack([top + cc, i1n, i1], 1), np.stack([top + cc, top + cn, i1n], 1)]
tris += [np.stack([bot + cc, i0n, bot + cn], 1), np.stack([bot + cc, i0, i0n], 1)]
F = np.concatenate(tris)

def write_stl(path, V, F, name):
    p = V[F]; n = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    rec = np.zeros(len(F), dtype=[('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
    rec['n'] = n; rec['v'] = p
    with open(path, 'wb') as f:
        f.write(name.encode()[:80].ljust(80, b' ')); f.write(struct.pack('<I', len(F))); f.write(rec.tobytes())

# ── Base: sólido de revolución ──
RB = RIN + TRIM + 2.4
prof = [(0, 0), (RB - 1, 0), (RB, 1), (RB, 17), (RB - 1, 18), (RIN - 0.3, 18), (RIN - 0.3, 23.5), (RIN - 0.8, 24), (20.2, 24), (20.2, 6), (0, 6)]
def revolve(prof, seg=256):
    verts, idx = [], []
    for (rr, z) in prof:
        if rr == 0: idx.append([len(verts)] * seg); verts.append((0, 0, z))
        else:
            idx.append(list(range(len(verts), len(verts) + seg)))
            for k in range(seg): t = 2 * math.pi * k / seg; verts.append((rr * math.cos(t), rr * math.sin(t), z))
    F = []
    n = len(prof)
    for i in range(n):
        A, B = idx[i], idx[(i + 1) % n]
        for k in range(seg):
            k2 = (k + 1) % seg
            q = [A[k], B[k], B[k2], A[k2]]
            # perfil recorrido en sentido antihorario en (r,z) → normales hacia afuera con este orden
            t1, t2 = (q[0], q[2], q[1]), (q[0], q[3], q[2])
            for t in (t1, t2):
                if len(set(t)) == 3: F.append(t)
    return np.array(verts, np.float32), np.array(F)
BV, BF = revolve(prof)

write_stl(f'{a.out}/pantalla.stl', V, F, 'Paquito life 3D - pantalla litofania')
write_stl(f'{a.out}/base.stl', BV, BF, 'Paquito life 3D - base lampara')

# Pantalla armada sobre la base (z +18) para el 3MF del render; en impresión van separadas.
def mesh_xml(oid, name, V, F, dx, dy, dz=0):
    vs = ''.join(f'<vertex x="{x + dx:.3f}" y="{y + dy:.3f}" z="{z + dz:.3f}"/>' for x, y, z in V)
    ts = ''.join(f'<triangle v1="{i}" v2="{j}" v3="{k}"/>' for i, j, k in F)
    return f'<object id="{oid}" name="{name}" type="model"><mesh><vertices>{vs}</vertices><triangles>{ts}</triangles></mesh></object>'
model = ('<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
         '<metadata name="Title">Lampara con foto - Paquito life 3D</metadata><metadata name="Designer">Paquito life 3D</metadata><resources>'
         + mesh_xml(1, 'Pantalla con foto (blanco, 100% relleno)', V, F, 75, 128) + mesh_xml(2, 'Base', BV, BF, 175, 128)
         + '</resources><build><item objectid="1"/><item objectid="2"/></build></model>')
with zipfile.ZipFile(f'{a.out}/lampara.3mf', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
    z.writestr('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    z.writestr('3D/3dmodel.model', model)

# Revisión: malla cerrada (cada arista compartida por exactamente 2 triángulos)
def closed(F):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
    _, cnt = np.unique(e, axis=0, return_counts=True); return bool((cnt == 2).all())
print('pantalla: tri', len(F), 'cerrada', closed(F), f'diámetro {2 * (RIN + a.tmax):.1f} alto {H:.0f}', f'foto {img_w:.0f}×{eff_h:.0f} mm ({math.degrees(arc):.0f}°)')
print('base: tri', len(BF), 'cerrada', closed(BF), f'diámetro {2 * RB:.1f} alto 24')
def vol(V, F):
    p = V[F].astype(np.float64); return float(np.einsum('ij,ij->i', p[:, 0], np.cross(p[:, 1], p[:, 2])).sum() / 6)
print(f'volumen pantalla {vol(V, F) / 1000:.1f} cm³, base {vol(BV, BF) / 1000:.1f} cm³ (positivo = caras bien orientadas)')
