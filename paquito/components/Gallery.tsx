'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { CATEGORY_LABELS, WORK, workSrc, workSrcSet, workVideo, type WorkCategory } from '@/lib/work';

type Filter = 'todos' | WorkCategory;
const FILTERS: Filter[] = ['todos', 'negocios', 'personalizados', 'llaveros', 'trofeos', 'mayoreo'];

export function Gallery() {
  const [filter, setFilter] = useState<Filter>('todos');
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const items = filter === 'todos' ? WORK : WORK.filter((w) => w.category === filter);

  // Carrusel: avanza solo cada pocos segundos; se pausa al tocarlo, al pasar el mouse, con el visor abierto o fuera de pantalla.
  const trackRef = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(0);
  const slide = useCallback((dir: 1 | -1) => {
    const t = trackRef.current;
    if (!t || !t.firstElementChild) return;
    const card = (t.firstElementChild as HTMLElement).offsetWidth + 14;
    const atEnd = t.scrollLeft + t.clientWidth >= t.scrollWidth - 8;
    if (dir === 1 && atEnd) t.scrollTo({ left: 0, behavior: 'smooth' });
    else if (dir === -1 && t.scrollLeft <= 8) t.scrollTo({ left: t.scrollWidth, behavior: 'smooth' });
    else t.scrollBy({ left: dir * card, behavior: 'smooth' });
  }, []);
  const onTrackScroll = () => {
    const t = trackRef.current;
    if (!t || !t.firstElementChild) return;
    const card = (t.firstElementChild as HTMLElement).offsetWidth + 14;
    const atEnd = t.scrollLeft + t.clientWidth >= t.scrollWidth - 8;
    setActive(atEnd ? items.length - 1 : Math.round(t.scrollLeft / card));
  };
  useEffect(() => {
    const t = trackRef.current;
    if (!t) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(t);
    return () => io.disconnect();
  }, [filter]);
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
    setActive(0);
  }, [filter]);
  useEffect(() => {
    if (paused || !visible || index !== null) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => slide(1), 3200);
    return () => window.clearInterval(timer);
  }, [paused, visible, index, slide]);

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const close = useCallback(() => dialogRef.current?.close(), []);
  const step = useCallback((dir: 1 | -1) => setIndex((i) => (i === null ? i : (i + dir + items.length) % items.length)), [items.length]);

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
          <button key={f} type="button" className="filter" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === 'todos' ? 'Todos' : CATEGORY_LABELS[f]}
            <span className="filter__count">{f === 'todos' ? WORK.length : WORK.filter((w) => w.category === f).length}</span>
          </button>
        ))}
      </div>

      <div
        className="carousel"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        <ul className="carousel__track" ref={trackRef} key={filter} onScroll={onTrackScroll} aria-label="Trabajos">
          {items.map((w, i) => (
            <li key={w.slug} className="carousel__item">
              <button type="button" className="work-card" onClick={() => open(i)} aria-label={`${w.video ? 'Ver video' : 'Ampliar'}: ${w.title}`}>
                <img
                  src={workSrc(w.slug, 480)}
                  srcSet={workSrcSet(w.slug)}
                  sizes="(max-width: 640px) 75vw, 320px"
                  alt={`${w.title}: ${w.detail}`}
                  loading={i < 4 ? 'eager' : 'lazy'}
                  decoding="async"
                />
                {w.video && (
                  <span className="work-card__play" aria-hidden="true">
                    <Icon name="play" />
                  </span>
                )}
                <span className="work-card__info">
                  <span className="tag">{CATEGORY_LABELS[w.category]}</span>
                  <strong>{w.title}</strong>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="carousel__btn carousel__btn--prev" onClick={() => slide(-1)} aria-label="Ver trabajos anteriores">
          <Icon name="chevron-left" />
        </button>
        <button type="button" className="carousel__btn carousel__btn--next" onClick={() => slide(1)} aria-label="Ver más trabajos">
          <Icon name="chevron-right" />
        </button>
      </div>
      <div className="carousel__dots" aria-hidden="true">
        {items.map((w, i) => (
          <span key={w.slug} className={i === active ? 'is-on' : ''} />
        ))}
      </div>

      <dialog
        ref={dialogRef}
        className="lightbox"
        aria-label="Visor de trabajos"
        onClose={() => setIndex(null)}
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        {current && (
          <figure className="lightbox__figure" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            {current.video ? (
              <video
                key={current.slug}
                className="lightbox__video"
                poster={workSrc(current.slug, 960)}
                autoPlay
                muted
                loop
                playsInline
                controls
                aria-label={`${current.title}: ${current.detail}`}
              >
                <source src={workVideo(current.slug).webm} type="video/webm" />
                <source src={workVideo(current.slug).mp4} type="video/mp4" />
              </video>
            ) : (
              <img src={workSrc(current.slug, 960)} alt={`${current.title}: ${current.detail}`} />
            )}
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
