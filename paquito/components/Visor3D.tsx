'use client';

import { useEffect, useRef, useState } from 'react';
import './visor3d.css';

/**
 * Visor 3D de un modelo (.glb en public/modelos/). Primero muestra la imagen; al tocar «Ver en 3D» carga three.js
 * (solo entonces, para no hacer pesada la página). Se gira con el dedo o el mouse y se acerca con pellizco o rueda.
 * Si el modelo tiene un nodo «bisagra» (libros), «tapa» (cajas), «carta» (sobres) o «acordeon» (álbum), aparece el botón para abrirlo y cerrarlo y una barra.
 * Bisagra: gira sobre su eje X (0 = cerrado). Tapa: se levanta y se inclina (0 = cerrada, `apertura` = abierta).
 * Acordeón: sus nodos «pliegueN a/b» giran sobre Y alternando lado (cerrado = 90° cada uno) y «faja» se sale primero por abajo.
 * El .glb es una versión simplificada para ver en pantalla, no para imprimir.
 */
export type Visor3DProps = {
  src: string;
  poster: string;
  alt: string;
  width: number;
  height: number;
  /** Texto bajo la imagen, ej. «Render 3D del modelo armado». */
  nota?: string;
  /** Ángulo de apertura máximo de la bisagra, en grados. */
  apertura?: number;
  /** Para el botón: «Abrir el libro», «Abrir la caja»… */
  pieza?: string;
  /** Texto del botón: [abrir, cerrar]. */
  verbos?: [string, string];
  /** Desde dónde se ve al inicio (x, y arriba, z frente). */
  vista?: [number, number, number];
};

type Estado = 'imagen' | 'cargando' | 'listo' | 'error';

export function Visor3D({
  src,
  poster,
  alt,
  width,
  height,
  nota,
  apertura = 180,
  pieza = 'el libro',
  verbos = ['Abrir', 'Cerrar'],
  vista = [0.75, 0.95, 0.45],
}: Visor3DProps) {
  const [estado, setEstado] = useState<Estado>('imagen');
  const [conBisagra, setConBisagra] = useState(false);
  const [angulo, setAngulo] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const api = useRef<{ irA: (g: number) => void; fijar: (g: number) => void } | null>(null);
  // Colores elegidos en la tienda (evento «visor3d-colores»: color original del archivo → color nuevo).
  const colores = useRef<Record<string, string>>({});
  const pintar = useRef<() => void>(() => {});
  useEffect(() => {
    const oir = (e: Event) => {
      colores.current = (e as CustomEvent<Record<string, string>>).detail ?? {};
      pintar.current();
    };
    window.addEventListener('visor3d-colores', oir);
    return () => window.removeEventListener('visor3d-colores', oir);
  }, []);

  useEffect(() => {
    if (estado !== 'cargando' || !caja.current) return;
    const el = caja.current;
    let vivo = true;
    let limpiar = () => {};
    (async () => {
      try {
        const THREE = await import('three');
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
        const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
        const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(src);
        if (!vivo) return;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        el.appendChild(renderer.domElement);
        renderer.domElement.className = 'visor3d__lienzo';

        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xfff8ef, 0x6b5a52, 1.5));
        const sol = new THREE.DirectionalLight(0xffffff, 2.0);
        sol.position.set(-0.6, 1.2, 0.9);
        scene.add(sol);
        const relleno = new THREE.DirectionalLight(0xffffff, 0.6);
        relleno.position.set(0.8, 0.4, -0.6);
        scene.add(relleno);

        // El modelo viene con Z hacia arriba (como en la impresora): lo paramos con Y hacia arriba.
        const modelo = gltf.scene;
        modelo.rotation.x = -Math.PI / 2;
        scene.add(modelo);
        const giro = modelo.getObjectByName('bisagra') ?? null;
        const tapa = giro ? null : (modelo.getObjectByName('tapa') ?? null);
        const carta = giro || tapa ? null : (modelo.getObjectByName('carta') ?? null);
        const acordeon = giro || tapa || carta ? null : (modelo.getObjectByName('acordeon') ?? null);
        const faja = acordeon ? (modelo.getObjectByName('faja') ?? null) : null;
        const pliegues: { n: import('three').Object3D; lado: number }[] = [];
        acordeon?.traverse((n) => {
          const m = /^pliegue\d+([ab])/.exec(n.name);
          if (m) pliegues.push({ n, lado: m[1] === 'a' ? 1 : -1 });
        });
        const cajaAcordeon = new THREE.Box3();
        let acercar = 1;
        const bisagra = giro ?? tapa ?? carta ?? acordeon;
        // Los materiales se llaman como el color del filamento en el archivo (#B3202C…).
        const mats = new Map<string, import('three').MeshStandardMaterial>();
        modelo.traverse((n) => {
          const m = (n as import('three').Mesh).material as import('three').MeshStandardMaterial | undefined;
          if (m && !Array.isArray(m) && /^#[0-9A-F]{6}$/i.test(m.name)) mats.set(m.name.toUpperCase(), m);
        });
        pintar.current = () => {
          for (const [orig, m] of mats) m.color.set(colores.current[orig] ?? orig);
        };
        pintar.current();
        setConBisagra(!!bisagra);
        const zTapa = tapa?.position.z ?? 0;
        const yTapa = tapa?.position.y ?? 0;
        const zCarta = carta?.position.z ?? 0;
        /** Pone la pieza móvil en el punto g (grados de la bisagra, o 0…apertura de la tapa). */
        const mover = (g: number) => {
          if (giro) giro.rotation.x = (g * Math.PI) / 180;
          if (tapa) {
            const t = g / apertura;
            // Se levanta, se hace hacia atrás y se inclina, para que se vea lo de adentro.
            tapa.position.z = zTapa + t * 45;
            tapa.position.y = yTapa + t * 70;
            tapa.rotation.x = t * 0.9;
          }
          // Carta: sale del sobre hacia arriba (g en milímetros).
          if (carta) carta.position.z = zCarta + g;
          if (acordeon) {
            const t = g / apertura;
            const tramo = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
            // Primero sale la fajilla (baja, avanza y se queda al frente); luego se estira el álbum.
            faja?.position.set(0, -62 * tramo(0, 0.25) + 35 * tramo(0.45, 0.6), 120 * tramo(0.25, 0.5));
            // Cerrado es mucho más chico que abierto: se acerca la cámara.
            acercar = 2.4 - 1.15 * tramo(0.3, 1);
            const grados = 90 - 65 * tramo(0.35, 1);
            for (const { n, lado } of pliegues) n.rotation.set(0, (lado * grados * Math.PI) / 180, 0);
            // Siempre centrado, aunque al abrirse crezca hacia un lado.
            acordeon.position.x = 0;
            acordeon.updateWorldMatrix(true, true);
            cajaAcordeon.setFromObject(acordeon);
            acordeon.position.x = 31 - (cajaAcordeon.min.x + cajaAcordeon.max.x) / 2;
          }
        };

        // Encuadre: caja del modelo abierto y cerrado, para que no se salga al abrirlo.
        const caja3 = new THREE.Box3();
        const medir = (g: number) => {
          mover(g);
          modelo.updateMatrixWorld(true);
          caja3.union(new THREE.Box3().setFromObject(modelo));
        };
        medir(0);
        if (bisagra) medir(apertura);
        medir(0);
        const centro = caja3.getCenter(new THREE.Vector3());
        const radio = caja3.getSize(new THREE.Vector3()).length() / 2;

        const camara = new THREE.PerspectiveCamera(35, 1, radio / 50, radio * 20);
        const dist = radio / Math.sin(((35 / 2) * Math.PI) / 180);
        camara.position.copy(centro).add(new THREE.Vector3(...vista).normalize().multiplyScalar(dist * 0.78));
        const controles = new OrbitControls(camara, renderer.domElement);
        controles.target.copy(centro);
        controles.enableDamping = true;
        controles.enablePan = false;
        controles.minDistance = radio * 0.9;
        controles.maxDistance = dist * 2;
        controles.autoRotate = true;
        controles.autoRotateSpeed = 1.2;
        const parar = () => (controles.autoRotate = false);
        renderer.domElement.addEventListener('pointerdown', parar);
        renderer.domElement.addEventListener('wheel', parar, { passive: true });

        const medida = () => {
          const w = el.clientWidth;
          const h = el.clientHeight;
          renderer.setSize(w, h, false);
          camara.aspect = w / h;
          camara.updateProjectionMatrix();
        };
        medida();
        const ro = new ResizeObserver(medida);
        ro.observe(el);

        // Animación de la bisagra
        let actual = 0;
        let meta = 0;
        const fijar = (g: number) => {
          actual = meta = g;
        };
        const irA = (g: number) => {
          meta = g;
          parar();
        };
        api.current = { irA, fijar };

        let raf = 0;
        let antes = performance.now();
        const cuadro = (t: number) => {
          const dt = Math.min(0.05, (t - antes) / 1000);
          antes = t;
          if (bisagra) {
            if (Math.abs(meta - actual) > 0.05) {
              actual += (meta - actual) * Math.min(1, dt * 4);
              setAngulo(Math.round(actual));
            } else if (actual !== meta) {
              actual = meta;
              setAngulo(Math.round(actual));
            }
            mover(actual);
          }
          if (camara.zoom !== acercar) {
            camara.zoom = acercar;
            camara.updateProjectionMatrix();
          }
          controles.update();
          renderer.render(scene, camara);
          raf = requestAnimationFrame(cuadro);
        };
        raf = requestAnimationFrame(cuadro);
        setEstado('listo');
        // Se abre solo una vez al cargar, para que se note que se puede.
        if (bisagra) window.setTimeout(() => vivo && (meta = apertura), 700);

        limpiar = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          controles.dispose();
          renderer.dispose();
          scene.traverse((o) => {
            const m = o as import('three').Mesh;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
            mats.forEach((x) => x.dispose());
          });
          renderer.domElement.remove();
          api.current = null;
        };
      } catch (e) {
        console.error('visor 3d', e);
        if (vivo) setEstado('error');
      }
    })();
    return () => {
      vivo = false;
      limpiar();
    };
  }, [estado === 'cargando' || estado === 'listo' ? 'activo' : estado, src, apertura]); // eslint-disable-line react-hooks/exhaustive-deps

  const abierto = angulo > apertura / 2;
  return (
    <figure className="visor3d">
      <div className="visor3d__caja" ref={caja} style={{ aspectRatio: `${width} / ${height}` }}>
        {estado !== 'listo' && <img src={poster} alt={alt} width={width} height={height} className="visor3d__poster" />}
        {estado === 'imagen' && (
          <button type="button" className="visor3d__ver" onClick={() => setEstado('cargando')}>
            <span aria-hidden="true">🔄</span> Ver en 3D
          </button>
        )}
        {estado === 'cargando' && <span className="visor3d__msg">Cargando modelo 3D…</span>}
        {estado === 'error' && <span className="visor3d__msg">Tu navegador no pudo abrir el modelo 3D.</span>}
        {estado === 'listo' && <span className="visor3d__ayuda">Arrastra para girar · pellizca para acercar</span>}
      </div>
      {estado === 'listo' && conBisagra && (
        <div className="visor3d__controles">
          <button type="button" className="btn btn--primary" onClick={() => api.current?.irA(abierto ? 0 : apertura)}>
            {abierto ? `${verbos[1]} ${pieza}` : `${verbos[0]} ${pieza}`}
          </button>
          <label className="visor3d__barra">
            <span>{verbos[0]}</span>
            <input
              type="range"
              min={0}
              max={apertura}
              value={angulo}
              onChange={(e) => {
                const g = Number(e.target.value);
                setAngulo(g);
                api.current?.fijar(g);
              }}
              aria-label="Qué tanto se abre"
            />
          </label>
        </div>
      )}
      {nota && <figcaption className="visor3d__nota">{nota}</figcaption>}
    </figure>
  );
}
