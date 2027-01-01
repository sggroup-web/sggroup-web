'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LIBRARY, LIBRARY_CATEGORIES, LIBRARY_SORTED, formats, isNew, type LibraryModel } from '@/lib/library';
import { SITE, SOCIALS, waLink } from '@/lib/site';
import { Icon } from '@/components/Icon';
import { ComprarArchivo } from './ComprarArchivo';
import { ComprarFisico, productosFisicos } from './ComprarFisico';
import { Visor3D } from '@/components/Visor3D';
import './hub.css';

const STORE = 'biblioteca';
type View = { kind: 'store' } | { kind: 'model'; model: LibraryModel } | null;

function viewFromHash(): View {
  const id = window.location.hash.slice(1);
  if (id === STORE) return { kind: 'store' };
  const model = LIBRARY.find((m) => m.id === id);
  return model ? { kind: 'model', model } : null;
}

/** Biblioteca STL como tienda: #biblioteca muestra todos los archivos y #<id> abre la ficha de cada uno. */
export function LibraryDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>(null);

  useEffect(() => {
    const check = () => setView(viewFromHash());
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  const key = view ? (view.kind === 'store' ? STORE : view.model.id) : '';
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (key && !d.open) d.showModal();
    if (!key && d.open) d.close();
    if (key) {
      d.scrollTop = 0;
      document.documentElement.style.overflow = 'hidden';
    } else if (!d.ownerDocument.querySelector('dialog[open]')) {
      document.documentElement.style.overflow = '';
    }
  }, [key]);

  const close = useCallback(() => {
    setView(null);
    if (viewFromHash()) window.history.replaceState(null, '', `${window.location.pathname}#stl`);
  }, []);

  return (
    <dialog ref={ref} className="hub" aria-labelledby="lib-title" onClose={() => key && close()}>
      {view && (
        <>
          <header className="hub__top">
            <img src="/brand/logo.webp" alt="" width={921} height={402} />
            <span id="lib-title" className="hub__title">
              {view.kind === 'store' ? 'Biblioteca STL' : <a href={`#${STORE}`}>Biblioteca STL</a>}
            </span>
            <button type="button" className="hub__close" onClick={close} aria-label="Cerrar y volver a la página">
              ×
            </button>
          </header>
          {view.kind === 'store' ? <Store /> : <Detail model={view.model} />}
        </>
      )}
    </dialog>
  );
}

function Store() {
  const [cat, setCat] = useState<string>('Todos');
  const [q, setQ] = useState('');
  const inCat = (m: LibraryModel, c: string) => m.category === c || (m.alsoIn ?? []).some((x) => x === c);
  const cats = ['Todos', ...LIBRARY_CATEGORIES.filter((c) => LIBRARY.some((m) => inCat(m, c)))];
  const list = useMemo(() => {
    const words = q
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\s+/)
      .filter(Boolean);
    return LIBRARY_SORTED.filter((m) => {
      if (cat !== 'Todos' && !inCat(m, cat)) return false;
      const text = [m.title, m.tagline, m.summary, m.category, m.keywords, ...m.specs]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return words.every((w) => text.includes(w));
    });
  }, [cat, q]);

  return (
    <div className="shop">
      <section className="shop__hero">
        <div>
          <span className="tag tag--yellow">Descargas gratis</span>
          <h2>
            Archivos para imprimir en <span className="hl">3D</span>
          </h2>
          <p>Modelos listos para descargar, con el material recomendado y cómo imprimirlos. Elige uno para ver sus archivos e instrucciones.</p>
        </div>
        <p className="shop__count">
          <strong>{LIBRARY.length}</strong> {LIBRARY.length === 1 ? 'modelo' : 'modelos'}
        </p>
      </section>

      <div className="shop__bar">
        <label className="shop__search">
          <span className="sr-only">Buscar modelo</span>
          <input type="search" placeholder="Buscar: esfera, benchy, navidad…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="shop__cats" role="group" aria-label="Filtrar por categoría">
          {cats.map((c) => (
            <button key={c} type="button" className="shop__chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <p className="shop__empty">
          No encontramos «{q}».{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setQ('');
              setCat('Todos');
            }}
          >
            Ver todos
          </button>
        </p>
      ) : (
        <ul className="shop__grid">
          {list.map((m) => (
            <li key={m.id}>
              <a className="shop-card" href={`#${m.id}`}>
                <span className="shop-card__img">
                  <img src={m.thumb} alt="" width={480} height={414} loading="lazy" decoding="async" />
                  {isNew(m) && <span className="shop-card__new">Nuevo</span>}
                </span>
                <span className="shop-card__body">
                  <span className="shop-card__cat">{m.category}</span>
                  <strong>{m.title}</strong>
                  <span className="shop-card__line">{m.tagline}</span>
                  <span className="shop-card__formats">
                    {formats(m).map((f) => (
                      <span key={f}>{f}</span>
                    ))}
                    {m.makerworld && <span className="shop-card__mw">MakerWorld</span>}
                  </span>
                  <span className="shop-card__foot">
                    <span className="shop-card__price">{m.price}</span>
                    <span className="shop-card__cta">Ver archivo →</span>
                  </span>
                </span>
              </a>
            </li>
          ))}
          <li>
            <a
              className="shop-card shop-card--ask"
              href={waLink(`Hola ${SITE.name}, me gustaría que subieran a la biblioteca este modelo: `)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="shop-card__body">
                <strong>¿Qué modelo quieres?</strong>
                <span className="shop-card__line">Cuéntanos por WhatsApp qué te gustaría imprimir y lo consideramos para los próximos archivos.</span>
                <span className="shop-card__cta">Pedir un modelo →</span>
              </span>
            </a>
          </li>
        </ul>
      )}
    </div>
  );
}

function Detail({ model }: { model: LibraryModel }) {
  const [copied, setCopied] = useState(false);
  const link = `${SITE.url}/#${model.id}`;
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const extras = (
    <>
      {model.makerworld && (
        <a className="lib-mw" href={model.makerworld} target="_blank" rel="noopener noreferrer">
          <span className="lib-mw__tag">También en MakerWorld</span>
          <strong>Descárgalo desde MakerWorld y apóyame con un like ❤️</strong>
          <span>Ahí lo puedes mandar directo a tu impresora Bambu Lab y ver las impresiones de otros.</span>
        </a>
      )}

      <div className="lib__actions">
        {model.guide?.view && (
          <a className="btn btn--ghost" href={model.guide.view}>
            Leer la guía aquí, sin descargar
          </a>
        )}
        <button type="button" className="btn btn--ghost" onClick={copy}>
          {copied ? '¡Enlace copiado!' : 'Copiar enlace para compartir'}
        </button>
        {!productosFisicos(model).length && (
          <a
            className="btn btn--ghost"
            href={waLink(`Hola ${SITE.name}, vi el modelo ${model.title} en la biblioteca y quiero que me lo impriman.`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            ¿Sin impresora? Te lo imprimimos
          </a>
        )}
      </div>
    </>
  );

  return (
    <div className="lib">
      <a className="lib__back" href={`#${STORE}`}>
        ← Todos los archivos
      </a>
      <div className="lib__media">
        <div className="lib__hero">
          <span className="lib__price">{model.price}</span>
          {model.modelo3d ? (
            <Visor3D
              key={model.id}
              src={model.modelo3d.src}
              poster={model.modelo3d.poster}
              alt={`Modelo 3D: ${model.title}`}
              width={model.modelo3d.width}
              height={model.modelo3d.height}
              pieza={model.modelo3d.pieza}
              apertura={model.modelo3d.apertura}
              verbos={model.modelo3d.verbos}
              vista={model.modelo3d.vista}
              nota={model.imageNote}
            />
          ) : (
            <img src={model.image} alt={`Modelo 3D: ${model.title}`} width={model.imageWidth} height={model.imageHeight} />
          )}
          {model.imageNote && !model.modelo3d && <span className="lib__note-img">{model.imageNote}</span>}
        </div>
        {model.gallery?.map((g) => (
          <img key={g.src} className="lib__gallery" src={g.src} alt={g.alt} width={g.width} height={g.height} loading="lazy" decoding="async" />
        ))}
        <ul className="lib__specs" aria-label="Datos del modelo">
          {model.specs.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <div className="lib__extras lib__extras--side">{extras}</div>
        <section className="lib__social" aria-labelledby="lib-social-title">
          <h3 id="lib-social-title">Sígueme para más modelos gratis</h3>
          <p>Subo los diseños nuevos primero en mis redes.</p>
          <div>
            {SOCIALS.map((so) => (
              <a key={so.id} className={`lib__soc lib__soc--${so.id}`} href={so.href} target="_blank" rel="noopener noreferrer">
                <Icon name={so.id} />
                <span>
                  <strong>{so.label}</strong>
                  <small>{so.handle}</small>
                </span>
              </a>
            ))}
          </div>
        </section>
      </div>

      <div className="lib__info">
        <span className="shop-card__cat">{model.category}</span>
        <h2 className="lib__name">{model.title}</h2>
        <p className="lib__summary">{model.summary}</p>

        {model.venta && <ComprarArchivo key={model.id} model={model} />}

        <div className="lib__files">
          {model.files.map((f) => (
            <a key={f.href} className="lib-file" href={f.href} download={f.download}>
              <span className="lib-file__ext">{f.download.split('.').pop()?.toUpperCase()}</span>
              <span className="lib-file__text">
                <strong>
                  {f.label} <small>· {f.size}</small>
                </strong>
                <span>{f.hint}</span>
              </span>
            </a>
          ))}
        </div>

        <ComprarFisico key={model.id} model={model} />

        {model.guide && model.venta && (
          <div className="lib-guide lib-guide--paga">
            <img src={model.guide.cover} alt="" width={816} height={1056} loading="lazy" decoding="async" />
            <span className="lib-file__text">
              <span className="lib-guide__tag">Incluida con tu compra</span>
              <strong>{model.guide.title}</strong>
              <span>{model.guide.text}</span>
            </span>
          </div>
        )}
        {model.guide && !model.venta && (
          <a className="lib-guide" href={model.guide.href} download={model.guide.download}>
            <img src={model.guide.cover} alt="" width={816} height={1056} loading="lazy" decoding="async" />
            <span className="lib-file__text">
              <span className="lib-guide__tag">Incluye guía gratis</span>
              <strong>
                {model.guide.title} <small>· {model.guide.size}</small>
              </strong>
              <span>{model.guide.text}</span>
              <span className="lib-guide__cta">Descargar guía →</span>
            </span>
          </a>
        )}

        {model.steps && (
          <section className="lib-steps" aria-labelledby="lib-steps-title">
            <h3 id="lib-steps-title">Cómo imprimirlo</h3>
            <ol>
              {model.steps.map((st) => (
                <li key={st.title}>
                  <strong>{st.title}</strong>
                  <span>{st.text}</span>
                </li>
              ))}
            </ol>
            {model.stepsNote && <p>{model.stepsNote}</p>}
          </section>
        )}

        <div className="lib__extras lib__extras--main">{extras}</div>
        <p className="guide__note">{model.credit}</p>
      </div>
    </div>
  );
}
