'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { getBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { CODE_PATTERN, formatPin, normalizePin } from '@/lib/links';
import { buildTarget, describeTarget, parseTarget, type Target, type TargetDraft } from '@/lib/destinations';
import { cleanPage, type LinkPage } from '@/lib/link-page';
import { DestinationFields } from './DestinationFields';
import { UploadAuthContext } from './ImageUpload';
import { SITE, WA_DEFAULT, waLink } from '@/lib/site';

type Creds = { code: string; pin: string };
type Info = {
  destination: string | null;
  page: LinkPage | null;
  allowPage: boolean;
  scans: number;
  /** «Ventajas incluidas» que le activó el administrador (null = para siempre). */
  perks: boolean;
  perksMonths: number | null;
  perksOn: boolean;
  /** Ya está en una cuenta / en la cuenta con la que entró en este celular. */
  inAccount: boolean;
  mine: boolean;
};

/** Solo si la persona marca "Recordar en este celular". */
const STORE_KEY = 'paquito-mi-qr';

const MESSAGES: Record<string, string> = {
  not_found: 'No encontramos ese código. Revísalo en tu tarjetita.',
  wrong_pin: 'El PIN no coincide. Revisa tu tarjetita y vuelve a escribirlo.',
  locked: 'Demasiados intentos. Por seguridad, espera 15 minutos y vuelve a intentarlo.',
  paused: 'Este llavero está en pausa. Escríbenos por WhatsApp y lo revisamos.',
  invalid: 'Ese enlace no es válido. Revísalo e intenta de nuevo.',
  not_allowed: 'Este llavero no incluye la página con varios botones. Elige un solo destino.',
};

/** Contenido de "Tengo un llavero" dentro del panel «Mi QR» de la página principal. */
export function MyQrApp({
  code = '',
  isNew: isNewProp = false,
  creds: givenCreds = null,
  onAddToAccount,
  onOpenAccount,
}: {
  code?: string;
  isNew?: boolean;
  /** Viene de «Mi cuenta» (botón «Cambiar a dónde lleva»): entra directo con ese código y PIN. */
  creds?: Creds | null;
  /** «Agregarlo a mi cuenta»: pasa a la pestaña de la cuenta. */
  onAddToAccount?: (c: Creds) => void;
  onOpenAccount?: () => void;
}) {
  const [creds, setCreds] = useState<Creds | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [isNew, setIsNew] = useState(isNewProp);
  const initialCode = code.toLowerCase();
  const [booting, setBooting] = useState(true);

  // Código que viene del QR (?c=) y, si la persona lo pidió, sus datos guardados en este celular.
  useEffect(() => {
    const fromUrl = initialCode;

    let saved: Creds | null = givenCreds;
    if (!saved) {
      try {
        saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null');
      } catch {
        saved = null;
      }
    }
    if (saved && (!fromUrl || saved.code === fromUrl)) {
      getInfo(saved).then((res) => {
        if ('info' in res) {
          setCreds(saved);
          setInfo(res.info);
        } else if (!givenCreds) {
          localStorage.removeItem(STORE_KEY);
        }
        setBooting(false);
      });
    } else {
      setBooting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = () => {
    localStorage.removeItem(STORE_KEY);
    setCreds(null);
    setInfo(null);
    setIsNew(false);
  };

  return (
    <div className="myqr__main">
      {creds && (
        <div className="hub__bar">
          <span>
            Llavero <strong>{creds.code}</strong>
          </span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>
            Salir
          </button>
        </div>
      )}

      {!isSupabaseConfigured ? (
        <div className="myqr-card">
          <h2>Esta función aún no está disponible</h2>
          <p>Escríbenos por WhatsApp y configuramos tu llavero por ti.</p>
          <a className="btn btn--primary" href={WA_DEFAULT} target="_blank" rel="noopener noreferrer">
            Escribir por WhatsApp
          </a>
        </div>
      ) : booting ? (
        <p className="myqr__muted">Cargando…</p>
      ) : creds && info ? (
        <>
          <AccountPromo info={info} onAdd={onAddToAccount ? () => onAddToAccount(creds) : undefined} onOpen={onOpenAccount} />
          <Editor creds={creds} info={info} onSaved={(t) => setInfo({ ...info, ...t })} />
        </>
      ) : (
        <Login
          initialCode={initialCode}
          isNew={isNew}
          onEnter={(c, i, remember) => {
            if (remember) localStorage.setItem(STORE_KEY, JSON.stringify(c));
            setCreds(c);
            setInfo(i);
          }}
        />
      )}
    </div>
  );
}

async function getInfo(c: Creds): Promise<{ status: 'ok'; info: Info } | { status: string }> {
  const supabase = getBrowserSupabase();
  if (!supabase) return { status: 'error' };
  const { data, error } = await supabase.rpc('self_link_get', {
    p_code: c.code,
    p_pin: c.pin,
  });
  if (error) return { status: 'error' };
  const row = Array.isArray(data) ? data[0] : null;
  if (!row || row.status !== 'ok') return { status: row?.status ?? 'error' };
  return {
    status: 'ok',
    info: {
      destination: row.destination ?? null,
      page: cleanPage(row.page),
      allowPage: row.allow_page === true,
      scans: row.scans ?? 0,
      perks: row.perks === true,
      perksMonths: typeof row.perks_months === 'number' ? row.perks_months : null,
      perksOn: row.perks_on === true,
      inAccount: row.in_account === true,
      mine: row.mine === true,
    },
  };
}

/** Invita a agregar el llavero a su cuenta (ahí ve sus estadísticas). */
function AccountPromo({ info, onAdd, onOpen }: { info: Info; onAdd?: () => void; onOpen?: () => void }) {
  if (info.mine) {
    return (
      <section className="myqr-promo">
        <p>
          ✅ Este llavero está en tu cuenta.
          {info.perksOn && ' Ahí ves sus estadísticas completas.'}
        </p>
        {onOpen && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={onOpen}>
            Ir a mi cuenta
          </button>
        )}
      </section>
    );
  }
  if (!onAdd) return null;
  return (
    <section className={`myqr-promo${info.perksOn ? ' is-gift' : ''}`}>
      {info.perksOn ? (
        <>
          <p className="myqr-promo__title">
            🎁 Tu llavero incluye estadísticas completas {info.perksMonths ? `por ${info.perksMonths} meses` : 'para siempre'}
          </p>
          <p>
            Cuántas veces lo escanean cada día, desde qué ciudad, con qué celular, tu mejor día y hora, descarga en Excel y un resumen cada semana en
            tu correo. Crea tu cuenta gratis y agrégalo{info.perksMonths ? ' (los meses empiezan a contar ese día)' : ''}.
          </p>
        </>
      ) : (
        <>
          <p className="myqr-promo__title">📊 ¿Quieres saber cuántas personas escanean tu llavero?</p>
          <p>Agrégalo a tu cuenta gratis. Con un plan ves sus estadísticas completas: ciudades, días, horas y más.</p>
        </>
      )}
      {info.inAccount && <p className="myqr__muted myqr__small">Este llavero está en otra cuenta. Si lo agregas a la tuya, se quita de la otra.</p>}
      <div>
        <button type="button" className="btn btn--primary btn--sm" onClick={onAdd}>
          Agregarlo a mi cuenta
        </button>
      </div>
    </section>
  );
}

function Login({ initialCode, isNew, onEnter }: { initialCode: string; isNew: boolean; onEnter: (c: Creds, info: Info, remember: boolean) => void }) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const code = String(fd.get('code') ?? '')
      .trim()
      .toLowerCase();
    const pin = normalizePin(String(fd.get('pin') ?? ''));
    if (!CODE_PATTERN.test(code)) return setError('Escribe el código de tu tarjetita.');
    if (pin.length !== 8) return setError('El PIN tiene 8 letras y números, por ejemplo K7M2-QA9P.');

    setBusy(true);
    setError('');
    const res = await getInfo({ code, pin });
    setBusy(false);
    if (res.status === 'ok' && 'info' in res) return onEnter({ code, pin }, res.info, fd.get('remember') === 'on');
    setError(MESSAGES[res.status] ?? 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.');
  };

  const lostPin = waLink(`Hola Paquito life 3D, perdí el PIN de mi llavero${initialCode ? ` (código ${initialCode})` : ''}.`);

  return (
    <>
      <section className="myqr-intro">
        {isNew && <p className="myqr-badge">¡Tu llavero todavía no está configurado!</p>}
        <h2>Configura tu llavero QR</h2>
        <p>Tú eliges a dónde lleva cuando alguien lo escanea o lo acerca a su celular. Puedes cambiarlo las veces que quieras.</p>
        <ol className="myqr-steps">
          <li>
            <strong>Escribe tu código y PIN.</strong> Vienen en la tarjetita de tu llavero.
          </li>
          <li>
            <strong>Elige a dónde lleva:</strong> tu WhatsApp, Instagram, TikTok, Facebook, cualquier enlace o una página con varios botones.
          </li>
          <li>
            <strong>Guarda y pruébalo</strong> escaneándolo con la cámara de tu celular.
          </li>
        </ol>
      </section>

      <form className="myqr-card" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={`${id}-code`}>Código</label>
          <input
            id={`${id}-code`}
            name="code"
            defaultValue={initialCode}
            placeholder="Ej. k7m2qa"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-pin`}>PIN</label>
          <input
            id={`${id}-pin`}
            name="pin"
            placeholder="Ej. K7M2-QA9P"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
            autoFocus={Boolean(initialCode)}
          />
        </div>
        <label className="myqr-check">
          <input type="checkbox" name="remember" /> Recordar en este celular
        </label>
        {error && (
          <p className="myqr-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
          {busy ? 'Revisando…' : 'Entrar'}
        </button>
        <p className="myqr__muted myqr__small">
          ¿Perdiste tu tarjetita?{' '}
          <a href={lostPin} target="_blank" rel="noopener noreferrer">
            Escríbenos por WhatsApp
          </a>
          .
        </p>
      </form>
    </>
  );
}

function Editor({ creds, info, onSaved }: { creds: Creds; info: Info; onSaved: (target: Target) => void }) {
  const [draft, setDraft] = useState<TargetDraft>(() => parseTarget(info.destination, info.page));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const okRef = useRef<HTMLParagraphElement>(null);

  // Al guardar, el foco pasa al mensaje de éxito (lectores de pantalla y teclado).
  useEffect(() => {
    if (saved) okRef.current?.focus();
  }, [saved]);

  const update = (patch: Partial<TargetDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved(false);
    setError('');
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = buildTarget(draft);
    if ('error' in result) return setError(result.error);
    setBusy(true);
    const supabase = getBrowserSupabase()!;
    const { data, error } = result.page
      ? await supabase.rpc('self_link_set_page', {
          p_code: creds.code,
          p_pin: creds.pin,
          p_page: result.page,
        })
      : await supabase.rpc('self_link_set', {
          p_code: creds.code,
          p_pin: creds.pin,
          p_destination: result.destination,
        });
    setBusy(false);
    // P0001 = aviso de la base de datos ya escrito en español (ej. «Ese enlace no está permitido…»).
    if (error) return setError(error.code === 'P0001' ? error.message : 'No pudimos guardar. Revisa tu internet e intenta de nuevo.');
    if (data !== 'ok') return setError(MESSAGES[data as string] ?? 'No pudimos guardar. Intenta de nuevo.');
    setSaved(true);
    onSaved(result);
  };

  return (
    <>
      <section className="myqr-intro">
        <p className="myqr-code">
          Llavero <strong>{creds.code}</strong> · PIN {formatPin(creds.pin)}
        </p>
        <h2>{info.destination || info.page ? 'Cambia a dónde lleva tu llavero' : '¿A dónde quieres que lleve tu llavero?'}</h2>
        <dl className="myqr-now">
          <div>
            <dt>Ahora lleva a</dt>
            <dd>{describeTarget(info.destination, info.page)}</dd>
          </div>
          <div>
            <dt>Escaneos</dt>
            <dd>{info.scans}</dd>
          </div>
        </dl>
      </section>

      <form className="myqr-card" onSubmit={save} noValidate>
        <UploadAuthContext.Provider value={{ kind: 'pin', code: creds.code, pin: creds.pin }}>
          <DestinationFields draft={draft} onChange={update} allowPage={info.allowPage} />
        </UploadAuthContext.Provider>

        {error && (
          <p className="myqr-error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="myqr-ok" role="status" tabIndex={-1} ref={okRef}>
            ¡Listo! Tu llavero ya lleva a <strong>{describeTarget(info.destination, info.page)}</strong>. Escanéalo con tu celular para probarlo.
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={busy || (draft.kind !== 'page' && !draft.value.trim())}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </form>

      <p className="myqr__muted myqr__small myqr__center">
        Guarda tu tarjetita: con tu código y PIN puedes cambiarlo cuando quieras en <strong>{SITE.domain}</strong> (botón «Mi QR»).
      </p>
    </>
  );
}
