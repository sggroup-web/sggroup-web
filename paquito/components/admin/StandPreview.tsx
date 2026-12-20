'use client';

import { useEffect, useRef } from 'react';
import type { MeshData, StandResult } from '@/lib/stand/geometry';
import { PALETTE } from '@/lib/stand/palette';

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
export function StandPreview({ result, view }: { result: StandResult; view: 'armado' | 'piezas' }) {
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
      ch.traverse((o) => (o as import('three').Mesh).geometry?.dispose());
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
      const holder = new T.Group();
      for (const l of p.layers) holder.add(new T.Mesh(geo(l.mesh), mat(PALETTE[l.color])));
      if (p.kind === 'base') {
        // La base queda donde está (en «piezas» también).
      } else if (standing && p.place) {
        holder.matrixAutoUpdate = false;
        const q = p.place;
        holder.matrix.set(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10], q[11], q[12], q[13], q[14], q[15]);
      } else {
        const bb = new T.Box3().setFromObject(holder);
        const w = bb.max.x - bb.min.x,
          h = bb.max.y - bb.min.y;
        if (x + w > dims.W / 2 + 140 && x > -dims.W / 2) {
          x = -dims.W / 2;
          rowY -= rowH + 12;
          rowH = 0;
        }
        holder.position.set(x - bb.min.x, rowY - bb.max.y, -bb.min.z);
        x += w + 10;
        rowH = Math.max(rowH, h);
      }
      group.add(holder);
    }
    const key = `${view}-${dims.W}-${dims.totalH}`;
    if (key !== lastKey.current) {
      lastKey.current = key;
      const size = Math.max(dims.W, dims.totalH * 1.6);
      if (standing) {
        controls.target.set(0, dims.D / 2, dims.totalH * 0.42);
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
  }, [result, view]);

  return <div ref={box} className="stand-preview" />;
}
