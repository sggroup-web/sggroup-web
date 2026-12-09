'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { getBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { CODE_PATTERN, formatPin, normalizePin } from '@/lib/links';
import { buildDestination, describeDestination, parseDestination, type DestinationDraft } from '@/lib/destinations';
import { DestinationFields } from './DestinationFields';
import { SITE, WA_DEFAULT, waLink } from '@/lib/site';

type Creds = { code: string; pin: string };
type Info = { destination: string | null; scans: number };

/** Solo si la persona marca "Recordar en este celular". */
const STORE_KEY = 'paquito-mi-qr';

const MESSAGES: Record<string, string> = {
  not_found: 'No encontramos ese código. Revísalo en tu tarjetita.',
  wrong_pin: 'El PIN no coincide. Revisa tu tarjetita y vuelve a escribirlo.',
  locked: 'Demasiados intentos. Por seguridad, espera 15 minutos y vuelve a intentarlo.',
  paused: 'Este llavero está en pausa. Escríbenos por WhatsApp y lo revisamos.',
  invalid: 'Ese enlace no es válido. Revísalo e intenta de nuevo.',
};

export function MyQrApp() {
  const [creds, setCreds] = useState<Creds | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [initialCode, setInitialCode] = useState('');
  const [booting, setBooting] = useState(true);

  // Lee ?c=código (viene del QR) y, si la persona lo pidió, sus datos guardados en este celular.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('c') ?? '').toLowerCase();
    setIsNew(params.has('nuevo'));
    setInitialCode(fromUrl);

    let saved: Creds | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null');
    } catch {
      saved = null;
    }
    if (saved && (!fromUrl || saved.code === fromUrl)) {
      getInfo(saved).then((res) => {
        if ('info' in res) {
          setCreds(saved);
          setInfo(res.info);
        } else {
          localStorage.removeItem(STORE_KEY);
        }
        setBooting(false);
      });
    } else {
      setBooting(false);
    }
  }, []);

  const signOut = () => {
    localStorage.removeItem(STORE_KEY);
    setCreds(null);
    setInfo(null);
    setIsNew(false);
  };

  return (
    <div className="myqr">
      <header className="myqr__top">
        <a href="/" aria-label="Ir a Paquito life 3D">
          <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} />
        </a>
        {creds && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>
            Salir
          </button>
        )}
      </header>

      <main id="contenido" className="myqr__main">
        {!isSupabaseConfigured ? (
          <div className="myqr-card">
            <h1>Esta función aún no está disponible</h1>
            <p>Escríbenos por WhatsApp y configuramos tu llavero por ti.</p>
            <a className="btn btn--primary" href={WA_DEFAULT} target="_blank" rel="noopener noreferrer">
              Escribir por WhatsApp
            </a>
          </div>
        ) : booting ? (
          <p className="myqr__muted">Cargando…</p>
        ) : creds && info ? (
          <Editor creds={creds} info={info} onSaved={(destination) => setInfo({ ...info, destination })} />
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
      </main>
    </div>
  );
}

async function getInfo(c: Creds): Promise<{ status: 'ok'; info: Info } | { status: string }> {
  const supabase = getBrowserSupabase();
  if (!supabase) return { status: 'error' };
  const { data, error } = await supabase.rpc('self_link_get', { p_code: c.code, p_pin: c.pin });
  if (error) return { status: 'error' };
  const row = Array.isArray(data) ? data[0] : null;
  if (!row || row.status !== 'ok') return { status: row?.status ?? 'error' };
  return { status: 'ok', info: { destination: row.destination ?? null, scans: row.scans ?? 0 } };
}

function Login({
  initialCode,
  isNew,
  onEnter,
}: {
  initialCode: string;
  isNew: boolean;
  onEnter: (c: Creds, info: Info, remember: boolean) => void;
}) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const code = String(fd.get('code') ?? '').trim().toLowerCase();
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
        <h1>Configura tu llavero QR</h1>
        <p>Tú eliges a dónde lleva cuando alguien lo escanea o lo acerca a su celular. Puedes cambiarlo las veces que quieras.</p>
        <ol className="myqr-steps">
          <li>
            <strong>Escribe tu código y PIN.</strong> Vienen en la tarjetita de tu llavero.
          </li>
          <li>
            <strong>Elige a dónde lleva:</strong> tu WhatsApp, Instagram, TikTok, Facebook o cualquier enlace.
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

function Editor({ creds, info, onSaved }: { creds: Creds; info: Info; onSaved: (destination: string) => void }) {
  const [draft, setDraft] = useState<DestinationDraft>(() => parseDestination(info.destination));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const okRef = useRef<HTMLParagraphElement>(null);

  // Al guardar, el foco pasa al mensaje de éxito (lectores de pantalla y teclado).
  useEffect(() => {
    if (saved) okRef.current?.focus();
  }, [saved]);

  const update = (patch: Partial<DestinationDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved(false);
    setError('');
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = buildDestination(draft);
    if ('error' in result) return setError(result.error);
    setBusy(true);
    const supabase = getBrowserSupabase()!;
    const { data, error } = await supabase.rpc('self_link_set', { p_code: creds.code, p_pin: creds.pin, p_destination: result.url });
    setBusy(false);
    if (error) return setError('No pudimos guardar. Revisa tu internet e intenta de nuevo.');
    if (data !== 'ok') return setError(MESSAGES[data as string] ?? 'No pudimos guardar. Intenta de nuevo.');
    setSaved(true);
    onSaved(result.url);
  };

  return (
    <>
      <section className="myqr-intro">
        <p className="myqr-code">
          Llavero <strong>{creds.code}</strong> · PIN {formatPin(creds.pin)}
        </p>
        <h1>{info.destination ? 'Cambia a dónde lleva tu llavero' : '¿A dónde quieres que lleve tu llavero?'}</h1>
        <dl className="myqr-now">
          <div>
            <dt>Ahora lleva a</dt>
            <dd>{describeDestination(info.destination)}</dd>
          </div>
          <div>
            <dt>Escaneos</dt>
            <dd>{info.scans}</dd>
          </div>
        </dl>
      </section>

      <form className="myqr-card" onSubmit={save} noValidate>
        <DestinationFields draft={draft} onChange={update} />

        {error && (
          <p className="myqr-error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="myqr-ok" role="status" tabIndex={-1} ref={okRef}>
            ¡Listo! Tu llavero ya lleva a <strong>{describeDestination(info.destination)}</strong>. Escanéalo con tu celular para probarlo.
          </p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={busy || !draft.value.trim()}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </form>

      <p className="myqr__muted myqr__small myqr__center">
        Guarda tu tarjetita: con tu código y PIN puedes cambiarlo cuando quieras en <strong>{SITE.domain}/mi-qr</strong>.
      </p>
    </>
  );
}
