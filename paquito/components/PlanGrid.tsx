'use client';

import { useState } from 'react';
import { Icon } from './Icon';
import {
  FIRST_MONTH_OFF,
  PLANS,
  domainExtra,
  firstMonthPrice,
  formatMxn,
  formatMxnCents,
  planById,
  priceOf,
  yearPerMonth,
  yearSaving,
  type Period,
} from '@/lib/plans';

/** Tarjetas de los planes con el cambio «Mensual / Anual». El dominio propio va como extra del plan Negocio. */
export function PlanGrid() {
  const [period, setPeriod] = useState<Period>('month');
  const year = period === 'year';
  const marca = planById('marca')!;
  const pick = (id: string) => `#mi-qr&plan=${id}&periodo=${period}`;

  return (
    <>
      <div className="planes__period" role="radiogroup" aria-label="Cada cuánto pagar">
        <button type="button" role="radio" aria-checked={!year} className={!year ? 'is-on' : ''} onClick={() => setPeriod('month')}>
          Mensual
        </button>
        <button type="button" role="radio" aria-checked={year} className={year ? 'is-on' : ''} onClick={() => setPeriod('year')}>
          Anual <span className="planes__save">3 meses gratis</span>
        </button>
      </div>

      <ul className="planes__grid">
        {PLANS.filter((p) => !p.addon).map((p) => (
          <li key={p.id} className={`plan-card extrude reveal${p.featured ? ' plan-card--featured' : ''}`}>
            {p.featured && <span className="plan-card__badge">Recomendado</span>}
            <h3 className="plan-card__name">{p.name}</h3>
            <p className="plan-card__pitch">{p.pitch}</p>
            <p className="plan-card__price">
              <strong>{formatMxn(priceOf(p, period))}</strong> <span>MXN / {year ? 'año' : 'mes'}</span>
            </p>
            {!year && FIRST_MONTH_OFF > 0 && (
              <p className="plan-card__promo">
                Tu primer mes: <strong>{formatMxnCents(firstMonthPrice(p))}</strong> ({FIRST_MONTH_OFF}% de descuento)
              </p>
            )}
            <p className="plan-card__per">
              {year
                ? `Sale en ${formatMxn(yearPerMonth(p))} al mes · ahorras ${formatMxn(yearSaving(p))}`
                : `O ${formatMxn(p.priceYear)} al año (3 meses gratis)`}
            </p>
            <ul className="plan-card__features">
              {p.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {p.id === 'negocio' && (
              <div className="plan-card__extra">
                <p>
                  <strong>Extra: tu propio dominio</strong> · +{formatMxn(domainExtra(period))} {year ? 'al año' : 'al mes'}
                </p>
                <p className="plan-card__extra-text">Tus clientes ven qr.tunegocio.com al escanear. Si no tienes dominio, te damos uno.</p>
                <a className="plan-card__extra-link" href={pick(marca.id)}>
                  Elegir Negocio + tu dominio ({formatMxn(priceOf(marca, period))} {year ? 'al año' : 'al mes'})
                </a>
              </div>
            )}
            <a className={`btn ${p.featured ? 'btn--primary' : 'btn--ghost'} btn--block`} href={pick(p.id)}>
              Elegir {p.name}
              <Icon name="arrow" />
            </a>
          </li>
        ))}
      </ul>
      <p className="swipe-hint" aria-hidden="true">
        Desliza para ver los demás planes →
      </p>
    </>
  );
}
