import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

// Marca grabada de cada archivo vendido. SOLO SERVIDOR.
// Graba en hueco, bajo la base de la figura, el folio de la compra (ej. "PL3D C-7K2Q9").
// Sale al imprimir (es la cara que toca la cama) y no se ve con la figura parada.
// Va en la malla misma de la base (resta booleana con Manifold), no como pieza aparte que se pueda borrar en el slicer.

/** Letras que usamos en los folios (sin 0/O, 1/I ni B/8, que se confunden). */
export const LETRAS_FOLIO = 'ACDEFHJKLMNPRTUVWXY2345679';

// Letra de puntos 5 × 7: cada fila es un número de 5 bits (bit 4 = columna izquierda).
const GLIFOS: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  H: [17, 17, 17, 31, 17, 17, 17],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 17, 25, 21, 19, 17, 17],
  P: [30, 17, 17, 30, 16, 16, 16],
  R: [30, 17, 17, 30, 20, 18, 17],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  '2': [14, 17, 1, 2, 4, 8, 31],
  '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '9': [14, 17, 17, 15, 1, 2, 12],
  '-': [0, 0, 0, 31, 0, 0, 0],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

type Manifold = import('manifold-3d').Manifold;
type Toplevel = import('manifold-3d').ManifoldToplevel;

let motor: Promise<Toplevel> | null = null;
function cargarMotor() {
  if (!motor) {
    motor = import('manifold-3d').then(async (m) => {
      // Le pasamos el .wasm leído del disco (Vercel lo incluye por outputFileTracingIncludes en next.config).
      const { readFile } = await import('node:fs/promises');
      const { join } = await import('node:path');
      const wasmBinary = await readFile(join(process.cwd(), 'node_modules/manifold-3d/manifold.wasm'));
      const w = await (m.default as (o?: object) => Promise<Toplevel>)({ wasmBinary });
      w.setup();
      return w;
    });
    motor.catch(() => (motor = null));
  }
  return motor;
}

/** Puntos encendidos del texto en la letra 5 × 7: [columna, fila] (fila 0 = arriba). */
function puntos(texto: string) {
  const out: [number, number][] = [];
  [...texto.toUpperCase()].forEach((ch, i) => {
    const g = GLIFOS[ch];
    if (!g) throw new Error(`Letra sin dibujo: ${ch}`);
    g.forEach((fila, r) => {
      for (let c = 0; c < 5; c++) if (fila & (1 << (4 - c))) out.push([i * 6 + c, r]);
    });
  });
  return { out, columnas: texto.length * 6 - 1 };
}

const num = (s: string, k: string) => Number(new RegExp(`${k}="([^"]+)"`).exec(s)![1]);

/**
 * Busca, en la cara de abajo, un rectángulo (w × h mm) totalmente plano y libre
 * (sin logos, huecos de imanes ni orillas). Prueba primero el centro y luego se aleja.
 */
function lugarLibre(v: number[], t: number[], z0: number, [x0, y0, x1, y1]: number[], w: number, h: number): [number, number] {
  const r = 0.5; // tamaño de la cuadrícula, mm
  const nx = Math.ceil((x1 - x0) / r);
  const ny = Math.ceil((y1 - y0) / r);
  const plano = new Uint8Array(nx * ny);
  for (let k = 0; k < t.length; k += 3) {
    const [a, b, c] = [t[k], t[k + 1], t[k + 2]].map((i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]);
    if (Math.max(a[2], b[2], c[2]) - z0 > 0.02) continue;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area >= 0) continue; // solo caras que miran hacia abajo
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - x0) / r));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0], c[0]) - x0) / r));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - y0) / r));
    const j1 = Math.min(ny - 1, Math.ceil((Math.max(a[1], b[1], c[1]) - y0) / r));
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const px = x0 + (i + 0.5) * r;
        const py = y0 + (j + 0.5) * r;
        const s1 = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
        const s2 = (c[0] - b[0]) * (py - b[1]) - (c[1] - b[1]) * (px - b[0]);
        const s3 = (a[0] - c[0]) * (py - c[1]) - (a[1] - c[1]) * (px - c[0]);
        if (s1 <= 0 && s2 <= 0 && s3 <= 0) plano[j * nx + i] = 1;
      }
  }
  const libre = (cx: number, cy: number) => {
    const i0 = Math.floor((cx - w / 2 - x0) / r);
    const i1 = Math.ceil((cx + w / 2 - x0) / r);
    const j0 = Math.floor((cy - h / 2 - y0) / r);
    const j1 = Math.ceil((cy + h / 2 - y0) / r);
    if (i0 < 0 || j0 < 0 || i1 >= nx || j1 >= ny) return false;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (!plano[j * nx + i]) return false;
    return true;
  };
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  for (let d = 0; d <= Math.max(x1 - x0, y1 - y0) / 2; d += r)
    for (const [dx, dy] of [
      [0, -d],
      [0, d],
      [-d, 0],
      [d, 0],
      [-d, -d],
      [d, -d],
      [-d, d],
      [d, d],
    ])
      if (libre(mx + dx, my + dy)) return [mx + dx, my + dy];
  throw new Error('No hay espacio plano libre bajo la base para el folio');
}

/**
 * Devuelve una copia del 3MF con el texto grabado bajo la base.
 * Busca la pieza cuyo nombre empieza con `pieza` (por omisión «Base…») en Metadata/model_settings.config
 * y graba en su cara de abajo (la que va sobre la cama).
 */
export async function grabarMarca(archivo: Uint8Array, texto: string, pieza = 'Base'): Promise<Uint8Array> {
  const zip = unzipSync(archivo);
  const ajustes = strFromU8(zip['Metadata/model_settings.config']);
  const modelo = strFromU8(zip['3D/3dmodel.model']);

  // 1) ¿Qué objeto es la base y en qué archivo está su malla?
  const objs = [...ajustes.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/g)];
  const prefijo = pieza.toLowerCase();
  const base = objs.find((o) => (/<metadata key="name" value="([^"]*)"/.exec(o[2])?.[1] ?? '').toLowerCase().startsWith(prefijo));
  if (!base) throw new Error(`No encontré la pieza «${pieza}» en el archivo`);
  const comp = new RegExp(`<object id="${base[1]}"[^>]*>\\s*<components>\\s*<component p:path="([^"]+)" objectid="(\\d+)"`).exec(modelo);
  if (!comp) throw new Error('No encontré la malla de la base');
  const ruta = comp[1].replace(/^\//, '');
  const xml = strFromU8(zip[ruta]);
  const malla = new RegExp(`(<object id="${comp[2]}"[^>]*>\\s*)<mesh>[\\s\\S]*?</mesh>`).exec(xml);
  if (!malla) throw new Error('Malla de la base no legible');

  // 2) Leer vértices y triángulos.
  const verts: number[] = [];
  for (const v of malla[0].matchAll(/<vertex [^>]*\/>/g)) verts.push(num(v[0], 'x'), num(v[0], 'y'), num(v[0], 'z'));
  const tris: number[] = [];
  for (const t of malla[0].matchAll(/<triangle [^>]*\/>/g)) tris.push(num(t[0], 'v1'), num(t[0], 'v2'), num(t[0], 'v3'));

  const w = await cargarMotor();
  const { Manifold, Mesh } = w;
  const mesh = new Mesh({ numProp: 3, vertProperties: Float32Array.from(verts), triVerts: Uint32Array.from(tris) });
  mesh.merge();
  const solido = new Manifold(mesh);
  const caja = solido.boundingBox();
  const [x0, y0, z0] = caja.min;
  const [x1, y1] = caja.max;

  // 3) El texto: puntos de 1 mm (más chicos si no cabe), 0.4 mm de hondo, centrado y en espejo
  //    para que se lea bien al voltear la figura.
  const { out, columnas } = puntos(texto);
  const ancho = x1 - x0;
  const p = Math.min(1, (ancho * 0.8) / columnas);
  if (p < 0.6) throw new Error('La base es muy chica para el texto');
  const hondo = 0.4;
  const [cx, cy] = lugarLibre(verts, tris, z0, [x0, y0, x1, y1], columnas * p + 3, 7 * p + 3);
  const cajas: Manifold[] = out.map(([c, r]) =>
    Manifold.cube([p * 1.02, p * 1.02, hondo + 1]).translate([cx + (columnas / 2 - c - 1) * p, cy + (3.5 - r - 1) * p, z0 - 1]),
  );
  const letras = Manifold.union(cajas);
  const grabado = solido.subtract(letras);
  const res = grabado.getMesh();

  // 4) Escribir la malla nueva en el mismo archivo.
  const n = res.numProp;
  const vp = res.vertProperties;
  const partes: string[] = ['<mesh>\n     <vertices>\n'];
  for (let i = 0; i < vp.length / n; i++)
    partes.push(`      <vertex x="${+vp[i * n].toFixed(5)}" y="${+vp[i * n + 1].toFixed(5)}" z="${+vp[i * n + 2].toFixed(5)}"/>\n`);
  partes.push('     </vertices>\n     <triangles>\n');
  const tv = res.triVerts;
  for (let i = 0; i < tv.length; i += 3) partes.push(`      <triangle v1="${tv[i]}" v2="${tv[i + 1]}" v3="${tv[i + 2]}"/>\n`);
  partes.push('     </triangles>\n    </mesh>');
  zip[ruta] = strToU8(xml.replace(malla[0], malla[1] + partes.join('')));

  // Que Bambu Studio no se queje por el número de caras.
  const caras = tv.length / 3;
  const nuevoObj = base[0].replace(/face_count="\d+"/g, `face_count="${caras}"`);
  let aj = ajustes.replace(base[0], nuevoObj);
  // La marca también va escrita en los datos del proyecto.
  zip['Metadata/model_settings.config'] = strToU8(aj);
  aj = '';
  zip['3D/3dmodel.model'] = strToU8(
    modelo.replace(/<metadata name="Copyright">[^<]*<\/metadata>/, `<metadata name="Copyright">PAQUITOLIFE3D · ${texto}</metadata>`),
  );

  [solido, letras, grabado, ...cajas].forEach((m) => m.delete());
  return zipSync(
    Object.fromEntries(Object.entries(zip).map(([k, v]) => [k, [v, { level: /\.(png|jpg|jpeg|webp)$/i.test(k) ? 0 : 6 }]])),
  ) as Uint8Array;
}
