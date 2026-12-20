'use client';

import { useEffect, useRef } from 'react';
import type { MeshData, StandResult } from '@/lib/stand/geometry';

export type PreviewColors = { base: string; body: string; detail: string };

type Three = typeof import('three');
type Scene = {
  T: Three;
  renderer: import('three').WebGLRenderer;
  scene: import('three').Scene;
  camera: import('three').PerspectiveCamera;
  controls: import('three/examples/jsm/controls/OrbitControls.js').OrbitControls;
  group: import('three').Group;
};

/** Vista 3D del stand: armado (como queda en el escritorio) o con las piezas acostadas como se imprimen. */
export function StandPreview({ result, view, colors }: { result: StandResult; view: 'armado' | 'piezas'; colors: PreviewColors }) {
  const box = useRef<HTMLDivElement>(null);
  const sc = useRef<Scene | null>(null);
  const lastKey = useRef('');

  useEffect(() => {
    let disposed = false;
    let raf = 0;
    let ro: ResizeObserver | null = null;
    (async () => {
      const T = await import('three');
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
      if (disposed || !box.current) return;
      const el = box.current;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
      el.appendChild(renderer.domElement);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xffffff, 0x8a8f99, 1.6));
      const sun = new T.DirectionalLight(0xffffff, 2.2);
      sun.position.set(-120, -200, 260);
      scene.add(sun);
      const fill = new T.DirectionalLight(0xffffff, 0.8);
      fill.position.set(200, 100, 120);
      scene.add(fill);
      const camera = new T.PerspectiveCamera(32, 1, 1, 5000);
      camera.up.set(0, 0, 1);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      const group = new T.Group();
      scene.add(group);
      sc.current = { T, renderer, scene, camera, controls, group };
      const resize = () => {
        const w = el.clientWidth,
          h = el.clientHeight;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();
      const loop = () => {
        controls.update();
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
      };
      loop();
      lastKey.current = '';
      draw();
    })();
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      if (sc.current) {
        sc.current.renderer.dispose();
        sc.current.renderer.domElement.remove();
        sc.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draw = () => {
    const s = sc.current;
    if (!s) return;
    const { T, group, camera, controls } = s;
    for (const ch of [...group.children]) {
      group.remove(ch);
      (ch as import('three').Mesh).geometry?.dispose();
    }
    const geo = (m: MeshData) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(m.pos, 3));
      g.setIndex(new T.BufferAttribute(m.idx, 1));
      const ng = g.toNonIndexed();
      ng.computeVertexNormals();
      g.dispose();
      return ng;
    };
    const mat = (c: string) => new T.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.02 });
    const { dims, parts } = result;
    const standing = view === 'armado';
    let x = -dims.W / 2;
    let rowY = -12;
    let rowH = 0;
    for (const p of parts) {
      const isQr = p.kind === 'qr';
      const bodyC = p.kind === 'base' ? colors.base : isQr ? '#ffffff' : colors.body;
      const detC = isQr ? '#1c1c1c' : p.kind === 'base' ? colors.body : colors.detail;
      const holder = new T.Group();
      holder.add(new T.Mesh(geo(p.body), mat(bodyC)));
      if (p.detail) holder.add(new T.Mesh(geo(p.detail), mat(detC)));
      if (p.kind === 'base') {
        // La base queda donde está (en «piezas» también).
      } else if (standing && p.stand) {
        // Acostada → parada: x = x, y (alto) → z, z (grosor) → hacia el frente.
        holder.matrixAutoUpdate = false;
        holder.matrix.set(1, 0, 0, p.stand.x, 0, 0, -1, p.stand.slotY + dims.tp / 2, 0, 1, 0, dims.tb, 0, 0, 0, 1);
      } else {
        const w = p.size[0];
        if (x + w > dims.W / 2 + 120 && x > -dims.W / 2) {
          x = -dims.W / 2;
          rowY -= rowH + 12;
          rowH = 0;
        }
        holder.position.set(x + w / 2, rowY - p.size[1] + (dims.tb - 0.6), 0);
        x += w + 10;
        rowH = Math.max(rowH, p.size[1]);
      }
      group.add(holder);
    }
    const key = `${view}-${dims.W}-${dims.panelH}`;
    if (key !== lastKey.current) {
      lastKey.current = key;
      const size = Math.max(dims.W, dims.panelH * 1.6);
      if (standing) {
        controls.target.set(0, dims.D / 2, dims.panelH * 0.42);
        camera.position.set(size * 0.35, -size * 1.55, size * 0.8);
      } else {
        controls.target.set(0, -dims.D * 0.6, 0);
        camera.position.set(0, -size * 1.4, size * 1.7);
      }
      controls.update();
    }
  };

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, view, colors]);

  return <div ref={box} className="stand-preview" />;
}
