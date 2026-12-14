'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { WA_DEFAULT, waLink } from '@/lib/site';
import {
  FIRST_MONTH_OFF,
  FREE_QR_LIMIT,
  PLANS,
  firstMonthPrice,
  formatMxn,
  formatMxnCents,
  isPeriod,
  perLabel,
  planById,
  priceOf,
  yearSaving,
  type Period,
  type PlanId,
} from '@/lib/plans';
import { UpgradePromo } from './UpgradePromo';
import type { LinkRow, LinkStats } from '@/lib/links';
import { NotifyPrefs } from './NotifyPrefs';
import { QrPanel, type CustomerLink } from './QrPanel';
import { KeychainPanel, readPendingKeychain, type Keychain, type KeychainCreds } from './KeychainPanel';
import { DomainPanel, type DomainRow } from './DomainPanel';
import { api } from './api';

export type Subscription = {
  plan_id: PlanId;
  status: 'pending' | 'authorized' | 'paused' | 'cancelled';
  /** 'stripe' (tarjeta), 'mercadopago', o null si el plan lo activó el administrador. */
  provider: 'stripe' | 'mercadopago' | null;
  next_payment_at: string | null;
  /** 'month' (cada mes) o 'year' (una vez al año). */
  period: Period;
  /** Pidió cancelar: sigue activo hasta next_payment_at y ya no se cobra. */
  cancel_at_period_end: boolean;
  /** No se pudo cobrar: el plan sigue completo hasta esta fecha (días de gracia). */
  grace_until: string | null;
};

const PLAN_KEY = 'paquito-plan-elegido';
const PERIOD_KEY = 'paquito-periodo-elegido';
const storedPeriod = (): Period => {
  const v = typeof window !== 'undefined' ? sessionStorage.getItem(PERIOD_KEY) : null;
  return isPeriod(v) ? v : 'month';
};

type AccountProps = {
  /** Plan elegido en la sección de planes (se recuerda hasta pagar). */
  plan?: string | null;
  /** Cada cuánto quiere pagar ('month' o 'year'), elegido en la sección de planes. */
  period?: string | null;
  /** Viene de regresar del pago: revisamos unos segundos hasta que llegue el aviso. */
  paid?: boolean;
  /** Abrió el enlace de "olvidé mi contraseña". */
  recovery?: boolean;
  /** Abre «Tengo un llavero» con ese código y PIN (para cambiar a dónde lleva un llavero de su cuenta). */
  onEditKeychain?: (c: KeychainCreds) => void;
};

/** Contenido de "Mi cuenta / planes" dentro del panel «Mi QR» de la página principal. */
export function AccountApp({ plan = null, period = null, paid = false, recovery = false, onEditKeychain }: AccountProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<'loading' | 'out' | 'in' | 'recovery'>(recovery ? 'recovery' : 'loading');

  useEffect(() => {
    if (planById(plan) || plan === 'gratis') sessionStorage.setItem(PLAN_KEY, plan!);
    if (isPeriod(period)) sessionStorage.setItem(PERIOD_KEY, period);

    const supabase = getBrowserSupabase();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setState((s) => (s === 'recovery' ? s : data.session ? 'in' : 'out'));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setState('recovery');
      else setState((prev) => (prev === 'recovery' && s ? prev : s ? 'in' : 'out'));
    });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = () => getBrowserSupabase()?.auth.signOut();

  return (
    <div className="myqr__main account__main">
      {session && state === 'in' && (
        <div className="hub__bar">
          <span>{session.user.email}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>
            Salir
          </button>
        </div>
      )}

      {!isSupabaseConfigured ? (
        <div className="myqr-card">
          <h2>Esta función aún no está disponible</h2>
          <a className="btn btn--primary" href={WA_DEFAULT} target="_blank" rel="noopener noreferrer">
            Escribir por WhatsApp
          </a>
        </div>
      ) : state === 'loading' ? (
        <p className="myqr__muted">Cargando…</p>
      ) : state === 'recovery' ? (
        <NewPassword onDone={() => setState('in')} />
      ) : state === 'in' && session ? (
        <Account session={session} paid={paid} onEditKeychain={onEditKeychain} />
      ) : (
        <>
          <PendingKeychainNote />
          <AuthForm />
        </>
      )}
    </div>
  );
}

/** Viene de «Agregarlo a mi cuenta»: le recordamos qué llavero se va a agregar al entrar. */
function PendingKeychainNote() {
  const [code, setCode] = useState('');
  useEffect(() => setCode(readPendingKeychain()?.code ?? ''), []);
  if (!code) return null;
  return (
    <p className="account-keys__done" role="status">
      Crea tu cuenta gratis o entra, y tu llavero <strong>{code}</strong> se agrega solo a tu cuenta.
    </p>
  );
}

// ——— Entrar / crear cuenta / olvidé mi contraseña ———

function authMessage(msg: string) {
  if (/invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(msg)) return 'Primero confirma tu correo: abre el enlace que te enviamos.';
  if (/signups? not allowed|signup.*disabled/i.test(msg))
    return 'Por ahora no se pueden crear cuentas nuevas. Escríbenos por WhatsApp y te ayudamos.';
  if (/already registered|already been registered/i.test(msg)) return 'Ya existe una cuenta con ese correo. Entra con tu contraseña.';
  if (/rate limit|too many|security purposes/i.test(msg)) return 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.';
  if (/password/i.test(msg)) return 'La contraseña debe tener al menos 8 caracteres.';
  return 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.';
}

function AuthForm() {
  const id = useId();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const stored = typeof window !== 'undefined' ? sessionStorage.getItem(PLAN_KEY) : null;
  const chosen = planById(stored);
  const free = stored === 'gratis';

  useEffect(() => {
    if (chosen || free) setMode('signup');
    // Solo al abrir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get('email') ?? '').trim();
    const password = String(fd.get('password') ?? '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Escribe un correo válido.');
    if (mode !== 'forgot' && password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');

    const supabase = getBrowserSupabase()!;
    const back = `${window.location.origin}/?cuenta=1`;
    setBusy(true);
    setError('');
    setInfo('');
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(authMessage(error.message));
    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: back } });
      if (error) setError(authMessage(error.message));
      else if (!data.session) setInfo(`¡Listo! Te enviamos un correo a ${email}. Ábrelo y confirma tu cuenta para continuar.`);
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: back });
      if (error) setError(authMessage(error.message));
      else setInfo(`Si existe una cuenta con ${email}, te llegará un correo para crear una nueva contraseña.`);
    }
    setBusy(false);
  };

  const titles = { login: 'Entra a tu cuenta', signup: 'Crea tu cuenta', forgot: 'Recupera tu contraseña' };

  return (
    <>
      <section className="myqr-intro">
        <h2>Tus QR editables</h2>
        <p>Crea tus códigos QR, ponlos donde quieras y cambia a dónde llevan cuando quieras, sin volver a imprimirlos.</p>
        {free && <p className="myqr-badge">Plan gratis: {FREE_QR_LIMIT} QR editables, sin tarjeta</p>}
        {!free && !chosen && <p className="myqr__muted myqr__small">Al crear tu cuenta tienes {FREE_QR_LIMIT} QR gratis.</p>}
        {chosen && (
          <p className="myqr-badge">
            Elegiste el plan {chosen.name} · {formatMxn(priceOf(chosen, storedPeriod()))} {perLabel(storedPeriod())}
          </p>
        )}
      </section>

      <form className="myqr-card" onSubmit={submit} noValidate>
        <div className="account__tabs" role="tablist" aria-label="Qué quieres hacer">
          <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>
            Ya tengo cuenta
          </button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')}>
            Crear cuenta
          </button>
        </div>
        <h2 className="account__h2">{titles[mode]}</h2>
        <div className="field">
          <label htmlFor={`${id}-email`}>Correo</label>
          <input id={`${id}-email`} name="email" type="email" autoComplete="email" inputMode="email" required />
        </div>
        {mode !== 'forgot' && (
          <div className="field">
            <label htmlFor={`${id}-pass`}>Contraseña</label>
            <input
              id={`${id}-pass`}
              name="password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              minLength={8}
              required
            />
            {mode === 'signup' && <span className="field__hint">Mínimo 8 caracteres.</span>}
          </div>
        )}
        {error && (
          <p className="myqr-error" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="myqr-ok" role="status">
            {info}
          </p>
        )}
        {mode === 'signup' && (
          <p className="myqr__muted myqr__small">
            Al crear tu cuenta aceptas los <a href="#terminos">Términos y condiciones</a> y el <a href="#privacidad">Aviso de privacidad</a>.
          </p>
        )}
        <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
          {busy ? 'Un momento…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Crear cuenta' : 'Enviarme el correo'}
        </button>
        <p className="myqr__muted myqr__small myqr__center">
          {mode === 'forgot' ? (
            <button type="button" className="account__link" onClick={() => setMode('login')}>
              Volver a entrar
            </button>
          ) : (
            <button type="button" className="account__link" onClick={() => setMode('forgot')}>
              Olvidé mi contraseña
            </button>
          )}
        </p>
      </form>
    </>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password') ?? '');
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    setBusy(true);
    const { error } = await getBrowserSupabase()!.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(authMessage(error.message));
    onDone();
  };

  return (
    <form className="myqr-card" onSubmit={submit} noValidate>
      <h2>Crea tu nueva contraseña</h2>
      <div className="field">
        <label htmlFor={`${id}-pass`}>Nueva contraseña</label>
        <input id={`${id}-pass`} name="password" type="password" autoComplete="new-password" minLength={8} required />
        <span className="field__hint">Mínimo 8 caracteres.</span>
      </div>
      {error && (
        <p className="myqr-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
        {busy ? 'Guardando…' : 'Guardar contraseña'}
      </button>
    </form>
  );
}

// ——— Cuenta del cliente ———

function Account({ session, paid, onEditKeychain }: { session: Session; paid: boolean; onEditKeychain?: (c: KeychainCreds) => void }) {
  const supabase = getBrowserSupabase()!;
  const uid = session.user.id;
  const [sub, setSub] = useState<Subscription | null>(null);
  const [links, setLinks] = useState<CustomerLink[]>([]);
  const [keychains, setKeychains] = useState<Keychain[]>([]);
  const [domain, setDomain] = useState<DomainRow | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [waitingPayment, setWaitingPayment] = useState(false);
  // Lista de planes abierta. Se abre sola si viene de «Elegir plan» o si su plan se pausó/canceló.
  const [picking, setPicking] = useState(false);
  const pickerRef = useRef<HTMLElement>(null);
  const showPlans = useCallback(() => {
    setPicking(true);
    requestAnimationFrame(() => pickerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, []);

  const load = useCallback(async () => {
    const [s, l, st, d, k] = await Promise.all([
      supabase
        .from('subscriptions')
        .select('plan_id, status, provider, next_payment_at, period, cancel_at_period_end, grace_until')
        .eq('user_id', uid)
        .maybeSingle(),
      supabase.from('links').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
      supabase.from('link_stats').select('*'),
      supabase.from('custom_domains').select('domain, verified').eq('user_id', uid).maybeSingle(),
      supabase.rpc('my_keychains'),
    ]);
    const err = s.error ?? l.error ?? st.error ?? d.error ?? k.error;
    if (err) {
      setLoadError('No pudimos cargar tu cuenta. Revisa tu internet y recarga la página.');
    } else {
      const stats = new Map((st.data as LinkStats[]).map((x) => [x.link_id, x]));
      setSub(s.data as Subscription | null);
      setLinks((l.data as LinkRow[]).map((x) => ({ ...x, stats: stats.get(x.id) ?? null })));
      setDomain(d.data as DomainRow | null);
      setKeychains((k.data ?? []) as Keychain[]);
      setLoadError('');
    }
    setLoaded(true);
    return s.data as Subscription | null;
  }, [supabase, uid]);

  useEffect(() => {
    load().then((s) => {
      const wantsPlan = Boolean(planById(sessionStorage.getItem(PLAN_KEY)));
      if (s?.status !== 'authorized' && (wantsPlan || s)) setPicking(true);
    });
  }, [load]);

  // Al volver de Mercado Pago (?pago=1) el aviso de pago puede tardar unos segundos: revisamos varias veces.
  useEffect(() => {
    if (!paid) return;
    setWaitingPayment(true);
    let tries = 0;
    const timer = setInterval(async () => {
      tries++;
      const s = await load();
      if (s?.status === 'authorized' || tries >= 15) {
        clearInterval(timer);
        setWaitingPayment(false);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [load, paid]);

  if (!loaded) return <p className="myqr__muted">Cargando tu cuenta…</p>;
  if (loadError)
    return (
      <p className="myqr-error" role="alert">
        {loadError}
      </p>
    );

  const plan = sub ? planById(sub.plan_id) : null;
  const active = sub?.status === 'authorized' && plan ? plan : null;

  return (
    <>
      <PlanStatus
        ref={pickerRef}
        session={session}
        sub={sub}
        count={links.length}
        waiting={waitingPayment}
        picking={picking}
        setPicking={setPicking}
        onChanged={load}
      />
      <QrPanel
        uid={uid}
        links={links}
        limit={active ? active.qrLimit : FREE_QR_LIMIT}
        free={!active}
        welcome={!sub}
        domain={active?.customDomain && domain?.verified ? domain.domain : null}
        allowPage={Boolean(active?.linkPage)}
        onShowPlans={showPlans}
        onChanged={load}
      />
      <KeychainPanel keychains={keychains} paid={Boolean(active)} onShowPlans={showPlans} onEdit={(c) => onEditKeychain?.(c)} onChanged={load} />
      {(links.length > 0 || keychains.length > 0) && <NotifyPrefs uid={uid} paid={Boolean(active) || keychains.some((x) => x.perks_on)} />}
      {!(active?.linkPage && active.customDomain) && <UpgradePromo plan={active?.id ?? null} onShowPlans={showPlans} />}
      {active?.customDomain && <DomainPanel session={session} initial={domain} onChanged={load} />}
    </>
  );
}

function PlanStatus({
  ref,
  session,
  sub,
  count,
  waiting,
  picking,
  setPicking,
  onChanged,
}: {
  ref: React.Ref<HTMLElement>;
  session: Session;
  sub: Subscription | null;
  count: number;
  waiting: boolean;
  picking: boolean;
  setPicking: (v: boolean | ((v: boolean) => boolean)) => void;
  onChanged: () => void;
}) {
  const plan = sub ? planById(sub.plan_id) : null;
  const active = sub?.status === 'authorized' && plan;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const cancel = async () => {
    const until = sub?.next_payment_at
      ? new Date(sub.next_payment_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
      : '';
    const keep =
      sub?.provider === 'stripe' && until
        ? `Tu plan sigue activo hasta el ${until}. Después solo seguirán funcionando tus ${FREE_QR_LIMIT} primeros QR (plan gratis).`
        : `Solo seguirán funcionando tus ${FREE_QR_LIMIT} primeros QR (plan gratis).`;
    if (!confirm(`¿Seguro que quieres cancelar tu plan? Ya no se te cobrará. ${keep}`)) return;
    setBusy(true);
    setError('');
    const r = await api(session, '/api/suscripcion', { method: 'DELETE' });
    setBusy(false);
    if (r.ok) return onChanged();
    if (r.body.error === 'manual') return setError('Tu plan lo activamos nosotros. Escríbenos por WhatsApp para cancelarlo.');
    setError('No pudimos cancelar en este momento. Intenta de nuevo en unos minutos.');
  };

  const changeCard = async () => {
    setBusy(true);
    setError('');
    const r = await api(session, '/api/stripe/portal', { method: 'POST' });
    if (r.ok && typeof r.body.url === 'string') {
      window.location.href = r.body.url;
      return;
    }
    setBusy(false);
    setError('No pudimos abrir la página de tu tarjeta. Intenta de nuevo en unos minutos.');
  };

  return (
    <section ref={ref} className="myqr-card account-plan" aria-labelledby="plan-title">
      {active ? (
        <>
          <p className="eyebrow">Tu plan</p>
          <h2 id="plan-title">
            {plan.name} <span className="account-plan__state account-plan__state--ok">Activo</span>
          </h2>
          {sub!.grace_until && (
            <p className="account-plan__grace" role="alert">
              <strong>No pudimos cobrar tu plan.</strong> Tus QR siguen funcionando hasta el{' '}
              {new Date(sub!.grace_until).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}.{' '}
              {sub!.provider === 'stripe'
                ? 'Actualiza tu tarjeta antes de esa fecha para no perder nada.'
                : 'Revisa tu forma de pago antes de esa fecha para no perder nada.'}{' '}
              Si no, solo seguirán funcionando tus {FREE_QR_LIMIT} primeros QR.
            </p>
          )}
          <dl className="myqr-now">
            <div>
              <dt>Códigos QR</dt>
              <dd>
                {count} de {plan.qrLimit}
              </dd>
            </div>
            <div>
              <dt>
                {sub!.cancel_at_period_end
                  ? 'Activo hasta'
                  : sub!.next_payment_at
                    ? 'Próximo cobro'
                    : sub!.period === 'year'
                      ? 'Anualidad'
                      : 'Mensualidad'}
              </dt>
              <dd className="account-plan__small">
                {sub!.next_payment_at
                  ? new Date(sub!.next_payment_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
                  : formatMxn(priceOf(plan, sub!.period ?? 'month'))}
              </dd>
            </div>
          </dl>
          <div className="account__row">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
              {picking ? 'Cerrar' : 'Cambiar de plan'}
            </button>
            {sub!.provider === 'stripe' && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={changeCard} disabled={busy}>
                Cambiar mi tarjeta
              </button>
            )}
            {sub!.provider && !sub!.cancel_at_period_end && (
              <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={cancel} disabled={busy}>
                Cancelar plan
              </button>
            )}
          </div>
          <p className="myqr__muted myqr__small">
            {sub!.cancel_at_period_end
              ? 'Cancelaste tu plan: ya no se te cobrará. Puedes volver a elegir un plan cuando quieras.'
              : sub!.provider === 'stripe'
                ? `Se cobra ${sub!.period === 'year' ? 'una vez al año' : 'cada mes'} a tu tarjeta.`
                : sub!.provider === 'mercadopago'
                  ? `Se cobra ${sub!.period === 'year' ? 'una vez al año' : 'cada mes'} con Mercado Pago.`
                  : 'Plan activado por Paquito life 3D.'}
          </p>
        </>
      ) : (
        <>
          {waiting ? (
            <h2 id="plan-title">Estamos confirmando tu pago…</h2>
          ) : (
            <>
              <p className="eyebrow">Tu plan</p>
              <h2 id="plan-title">
                Gratis <span className="account-plan__state account-plan__state--ok">Activo</span>
              </h2>
              <dl className="myqr-now">
                <div>
                  <dt>Códigos QR</dt>
                  <dd>
                    {Math.min(count, FREE_QR_LIMIT)} de {FREE_QR_LIMIT}
                  </dd>
                </div>
                <div>
                  <dt>Mensualidad</dt>
                  <dd className="account-plan__small">$0</dd>
                </div>
              </dl>
            </>
          )}
          {waiting ? (
            <p className="myqr__muted">Esto tarda unos segundos. No cierres esta página.</p>
          ) : sub?.status === 'pending' ? (
            <p className="myqr__muted">Tu pago todavía está pendiente. Si ya pagaste, espera unos minutos y recarga la página.</p>
          ) : sub && plan ? (
            <p className="myqr__muted">
              Tu plan {plan.name} está {sub.status === 'paused' ? 'en pausa (no se pudo cobrar)' : 'cancelado'}: solo funcionan tus {FREE_QR_LIMIT}{' '}
              primeros QR.{' '}
              {sub.status === 'paused' && sub.provider === 'stripe'
                ? 'Actualiza tu tarjeta y todos tus QR vuelven a funcionar en cuanto pase el cobro.'
                : 'Elige un plan para volver a activar todos.'}
            </p>
          ) : (
            <p className="myqr__muted">Un destino por QR. ¿Necesitas más QR, una página con varios botones o tu propio dominio? Elige un plan.</p>
          )}
          {!waiting && (
            <div className="account__row">
              {sub?.status === 'paused' && sub.provider === 'stripe' && (
                <button type="button" className="btn btn--primary btn--sm" onClick={changeCard} disabled={busy}>
                  Actualizar mi tarjeta
                </button>
              )}
              <button
                type="button"
                className={`btn ${sub?.status === 'paused' && sub.provider === 'stripe' ? 'btn--ghost' : 'btn--primary'} btn--sm`}
                onClick={() => setPicking((v) => !v)}
                aria-expanded={picking}
              >
                {picking ? 'Cerrar planes' : 'Ver planes'}
              </button>
            </div>
          )}
        </>
      )}

      {error && (
        <p className="myqr-error" role="alert">
          {error}
        </p>
      )}
      {picking && !waiting && (
        <PlanPicker
          session={session}
          current={active ? plan.id : null}
          currentPeriod={active ? (sub!.period ?? 'month') : null}
          welcome={!sub && FIRST_MONTH_OFF > 0}
        />
      )}
    </section>
  );
}

type Providers = { stripe: boolean; mercadopago: boolean };

function PlanPicker({
  session,
  current,
  currentPeriod,
  welcome,
}: {
  session: Session;
  current: PlanId | null;
  currentPeriod: Period | null;
  /** Nunca ha tenido plan: el primer mes (pagando con tarjeta) lleva el descuento de bienvenida. */
  welcome: boolean;
}) {
  const stored = typeof window !== 'undefined' ? sessionStorage.getItem(PLAN_KEY) : null;
  const [choice, setChoice] = useState<PlanId>(() => {
    const pre = planById(stored)?.id;
    return pre && pre !== current ? pre : (PLANS.find((p) => p.id !== current)?.id ?? 'basico');
  });
  const [period, setPeriod] = useState<Period>(storedPeriod);
  const [providers, setProviders] = useState<Providers | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<keyof Providers | null>(null);
  const chosen = planById(choice)!;

  // Qué formas de pago están activadas en el servidor.
  useEffect(() => {
    fetch('/api/suscripcion')
      .then((r) => r.json())
      .then((p: Providers) => setProviders(p))
      .catch(() => setProviders({ stripe: false, mercadopago: false }));
  }, []);

  const pay = async (provider: keyof Providers) => {
    setBusy(provider);
    setError('');
    const r = await api(session, '/api/suscripcion', { method: 'POST', body: JSON.stringify({ plan: choice, provider, period }) });
    if (r.ok && typeof r.body.url === 'string') {
      sessionStorage.removeItem(PLAN_KEY);
      sessionStorage.removeItem(PERIOD_KEY);
      window.location.href = r.body.url;
      return;
    }
    setBusy(null);
    if (r.body.error === 'same_plan') setError('Ya tienes ese plan.');
    else if (r.body.error === 'payments_off') setProviders((p) => (p ? { ...p, [provider]: false } : p));
    else setError('No pudimos abrir la página de pago. Intenta de nuevo en unos minutos.');
  };

  const whatsapp = waLink(
    `Hola Paquito life 3D, quiero el plan ${chosen.name} de QR (${formatMxn(priceOf(chosen, period))} ${perLabel(period)}). Mi cuenta es ${session.user.email}.`,
  );
  const none = providers && !providers.stripe && !providers.mercadopago;
  // La promoción se cobra con un cupón de Stripe: solo con tarjeta y en plan mensual.
  const promo = welcome && period === 'month' && Boolean(providers?.stripe);
  const same = (id: PlanId) => id === current && period === currentPeriod;
  const disabled = busy !== null || same(choice);

  return (
    <div className="account-picker">
      <div className="account-picker__period" role="radiogroup" aria-label="Cada cuánto pagar">
        <button
          type="button"
          role="radio"
          aria-checked={period === 'month'}
          className={period === 'month' ? 'is-on' : ''}
          onClick={() => setPeriod('month')}
        >
          Cada mes
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={period === 'year'}
          className={period === 'year' ? 'is-on' : ''}
          onClick={() => setPeriod('year')}
        >
          Una vez al año <span>3 meses gratis</span>
        </button>
      </div>
      <fieldset className="account-picker__list">
        <legend className="sr-only">Planes</legend>
        {PLANS.map((p) => (
          <label key={p.id} className={`account-picker__opt${choice === p.id ? ' is-on' : ''}`}>
            <input type="radio" name="plan" value={p.id} checked={choice === p.id} disabled={same(p.id)} onChange={() => setChoice(p.id)} />
            <span className="account-picker__name">
              {p.name}
              {same(p.id) && <em> (tu plan)</em>}
            </span>
            <span className="account-picker__price">
              {formatMxn(priceOf(p, period))}/{period === 'year' ? 'año' : 'mes'}
            </span>
            <span className="account-picker__desc">
              {p.qrLimit} QR editables · página con botones{p.customDomain ? ' · con tu propio dominio' : ''}
              {period === 'year' && ` · ahorras ${formatMxn(yearSaving(p))}`}
            </span>
          </label>
        ))}
      </fieldset>
      {error && (
        <p className="myqr-error" role="alert">
          {error}
        </p>
      )}

      {!providers ? (
        <p className="myqr__muted">Cargando formas de pago…</p>
      ) : none ? (
        <p className="myqr-error" role="status">
          Los pagos en línea se activan muy pronto. Mientras tanto,{' '}
          <a href={whatsapp} target="_blank" rel="noopener noreferrer">
            escríbenos por WhatsApp
          </a>{' '}
          y activamos el plan {chosen.name} en tu cuenta.
        </p>
      ) : (
        <div className="account-pay">
          {promo ? (
            <p className="account-pay__total">
              Primer mes: <strong>{formatMxnCents(firstMonthPrice(chosen))} MXN</strong> <s>{formatMxn(chosen.price)}</s>
              <span className="account-pay__promo">
                {FIRST_MONTH_OFF}% de descuento de bienvenida. Después {formatMxn(chosen.price)} al mes.
              </span>
            </p>
          ) : (
            <p className="account-pay__total">
              Total:{' '}
              <strong>
                {formatMxn(priceOf(chosen, period))} MXN {perLabel(period)}
              </strong>
            </p>
          )}
          {providers.stripe && (
            <button type="button" className="btn btn--primary btn--block" onClick={() => pay('stripe')} disabled={disabled}>
              {busy === 'stripe' ? 'Abriendo pago seguro…' : 'Pagar con tarjeta'}
            </button>
          )}
          {providers.mercadopago && (
            <button
              type="button"
              className={`btn ${providers.stripe ? 'btn--ghost' : 'btn--primary'} btn--block`}
              onClick={() => pay('mercadopago')}
              disabled={disabled}
            >
              {busy === 'mercadopago' ? 'Abriendo Mercado Pago…' : 'Pagar con Mercado Pago'}
            </button>
          )}
          <p className="myqr__muted myqr__small">
            {providers.stripe && 'Con tarjeta de crédito o débito, Apple Pay o Google Pay, sin crear otra cuenta. '}
            Pago seguro: nosotros nunca vemos los datos de tu tarjeta.
          </p>
        </div>
      )}
      {current && !none && (
        <p className="myqr__muted myqr__small">Al pagar el nuevo plan, el anterior se cancela solo para que no se te cobre doble.</p>
      )}
    </div>
  );
}
