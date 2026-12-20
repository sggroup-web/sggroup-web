// Convierte el atributo «d» de un <path> SVG en contornos (listas de puntos), aplanando curvas y arcos.
// Sirve para los íconos del generador de stands; no necesita navegador.

export type Pt = [number, number];

function tokenize(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) out.push(m[1] ?? parseFloat(m[2]));
  return out;
}

export function pathToPolys(d: string, seg = 10): Pt[][] {
  // Las banderas de los arcos (A) deben ir separadas por espacios.
  const t = tokenize(d);
  const polys: Pt[][] = [];
  let cur: Pt[] = [];
  let x = 0,
    y = 0,
    sx = 0,
    sy = 0;
  let lcx = 0,
    lcy = 0,
    lqx = 0,
    lqy = 0;
  let prev = '';
  let i = 0;
  let cmd = '';
  const num = () => t[i++] as number;
  const close = () => {
    if (cur.length > 2) polys.push(cur);
    cur = [];
  };
  const lineTo = (nx: number, ny: number) => {
    x = nx;
    y = ny;
    cur.push([x, y]);
  };
  const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    const x0 = x,
      y0 = y;
    for (let k = 1; k <= seg; k++) {
      const s = k / seg,
        u = 1 - s;
      cur.push([
        u * u * u * x0 + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * x3,
        u * u * u * y0 + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y3,
      ]);
    }
    x = x3;
    y = y3;
    lcx = x2;
    lcy = y2;
  };
  const quad = (x1: number, y1: number, x2: number, y2: number) => {
    const x0 = x,
      y0 = y;
    for (let k = 1; k <= seg; k++) {
      const s = k / seg,
        u = 1 - s;
      cur.push([u * u * x0 + 2 * u * s * x1 + s * s * x2, u * u * y0 + 2 * u * s * y1 + s * s * y2]);
    }
    x = x2;
    y = y2;
    lqx = x1;
    lqy = y1;
  };
  const arc = (rx: number, ry: number, rot: number, large: number, sweep: number, x2: number, y2: number) => {
    const x1 = x,
      y1 = y;
    if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return lineTo(x2, y2);
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    const phi = (rot * Math.PI) / 180;
    const cos = Math.cos(phi),
      sin = Math.sin(phi);
    const dx = (x1 - x2) / 2,
      dy = (y1 - y2) / 2;
    const xp = cos * dx + sin * dy,
      yp = -sin * dx + cos * dy;
    const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
    if (lam > 1) {
      rx *= Math.sqrt(lam);
      ry *= Math.sqrt(lam);
    }
    const num2 = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
    const den = rx * rx * yp * yp + ry * ry * xp * xp;
    let co = Math.sqrt(Math.max(0, num2 / den));
    if (large === sweep) co = -co;
    const cxp = (co * rx * yp) / ry,
      cyp = (-co * ry * xp) / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
    const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const ang = (ux: number, uy: number, vx: number, vy: number) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
    let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    const n = Math.max(4, Math.ceil((Math.abs(dt) / (2 * Math.PI)) * 48));
    for (let k = 1; k <= n; k++) {
      const a = t1 + (dt * k) / n;
      const ex = rx * Math.cos(a),
        ey = ry * Math.sin(a);
      cur.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
    }
    x = x2;
    y = y2;
  };

  while (i < t.length) {
    if (typeof t[i] === 'string') cmd = t[i++] as string;
    else if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0,
      oy = rel ? y : 0;
    switch (C) {
      case 'M': {
        close();
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        cur.push([x, y]);
        break;
      }
      case 'L':
        lineTo(ox + num(), oy + num());
        break;
      case 'H':
        lineTo((rel ? x : 0) + num(), y);
        break;
      case 'V':
        lineTo(x, (rel ? y : 0) + num());
        break;
      case 'C': {
        const a = [num(), num(), num(), num(), num(), num()];
        cubic(ox + a[0], oy + a[1], ox + a[2], oy + a[3], ox + a[4], oy + a[5]);
        break;
      }
      case 'S': {
        const a = [num(), num(), num(), num()];
        const rx1 = prev === 'C' || prev === 'S' ? 2 * x - lcx : x;
        const ry1 = prev === 'C' || prev === 'S' ? 2 * y - lcy : y;
        cubic(rx1, ry1, ox + a[0], oy + a[1], ox + a[2], oy + a[3]);
        break;
      }
      case 'Q': {
        const a = [num(), num(), num(), num()];
        quad(ox + a[0], oy + a[1], ox + a[2], oy + a[3]);
        break;
      }
      case 'T': {
        const a = [num(), num()];
        const qx = prev === 'Q' || prev === 'T' ? 2 * x - lqx : x;
        const qy = prev === 'Q' || prev === 'T' ? 2 * y - lqy : y;
        quad(qx, qy, ox + a[0], oy + a[1]);
        break;
      }
      case 'A': {
        const a = [num(), num(), num(), num(), num(), num(), num()];
        arc(a[0], a[1], a[2], a[3], a[4], ox + a[5], oy + a[6]);
        break;
      }
      case 'Z':
        x = sx;
        y = sy;
        close();
        break;
      default:
        i++;
    }
    prev = C;
  }
  close();
  return polys;
}
