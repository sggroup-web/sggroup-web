'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { CATEGORY_LABELS, WORK, workSrc, workSrcSet, type WorkCategory } from '@/lib/work';

type Filter = 'todos' | WorkCategory;
const FILTERS: Filter[] = ['todos', 'negocios', 'personalizados', 'llaveros', 'trofeos'];

export function Gallery() {
  const [filter, setFilter] = useState<Filter>('todos');
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const items = filter === 'todos' ? WORK : WORK.filter((w) => w.category === filter);

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const close = useCallback(() => dialogRef.current?.close(), []);
  const step = useCallback(
    (dir: 1 | -1) => setIndex((i) => (i === null ? i : (i + dir + items.length) % items.length)),
    [items.length],
  );

  // Flechas del teclado dentro del visor.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    d.addEventListener('keydown', onKey);
    return () => d.removeEventListener('keydown', onKey);
  }, [step]);

  // Deslizar con el dedo en móvil.
  const touchX = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => (touchX.current = e.touches[0].clientX);
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  const current = index !== null ? items[index] : null;

  return (
    <section id="trabajos" className="section gallery" aria-labelledby="trabajos-title">
      <div className="section__head reveal">
        <p className="eyebrow eyebrow--light">Trabajos reales</p>
        <h2 id="trabajos-title" className="section__title">
          Salido de nuestra <span className="hl">impresora</span>, no de un banco de imágenes.
        </h2>
      </div>

      <div className="filters reveal" role="group" aria-label="Filtrar trabajos">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className="filter"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === 'todos' ? 'Todos' : CATEGORY_LABELS[f]}
            <span className="filter__count">
              {f === 'todos' ? WORK.length : WORK.filter((w) => w.category === f).length}
            </span>
          </button>
        ))}
      </div>

      <ul className="masonry" key={filter}>
        {items.map((w, i) => (
          <li key={w.slug} className="masonry__item" style={{ '--i': i } as React.CSSProperties}>
            <button type="button" className="work-card" onClick={() => open(i)} aria-label={`Ampliar: ${w.title}`}>
              <img
                src={workSrc(w.slug, 480)}
                srcSet={workSrcSet(w.slug)}
                sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 300px"
                alt={`${w.title}: ${w.detail}`}
                loading="lazy"
                decoding="async"
                style={{ aspectRatio: w.ratio }}
              />
              <span className="work-card__info">
                <span className="tag">{CATEGORY_LABELS[w.category]}</span>
                <strong>{w.title}</strong>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        className="lightbox"
        aria-label="Visor de trabajos"
        onClose={() => setIndex(null)}
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        {current && (
          <figure className="lightbox__figure" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <img src={workSrc(current.slug, 960)} alt={`${current.title}: ${current.detail}`} />
            <figcaption>
              <span className="tag">{CATEGORY_LABELS[current.category]}</span>
              <strong>{current.title}</strong>
              <span>{current.detail}</span>
              <span className="lightbox__count">
                {(index ?? 0) + 1} / {items.length}
              </span>
            </figcaption>
          </figure>
        )}
        <button type="button" className="lightbox__btn lightbox__close" onClick={close} aria-label="Cerrar visor">
          <Icon name="close" />
        </button>
        <button type="button" className="lightbox__btn lightbox__prev" onClick={() => step(-1)} aria-label="Trabajo anterior">
          <Icon name="chevron-left" />
        </button>
        <button type="button" className="lightbox__btn lightbox__next" onClick={() => step(1)} aria-label="Trabajo siguiente">
          <Icon name="chevron-right" />
        </button>
      </dialog>
    </section>
  );
}
