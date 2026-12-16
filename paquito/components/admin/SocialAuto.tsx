'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import {
  BUTTON_LIMITS,
  PLATFORM_LABEL,
  hasButtons,
  matchRule,
  parseKeywords,
  type SocialEvent,
  type SocialPlatform,
  type SocialRule,
} from '@/lib/social-match';

/*
 * Respuestas automáticas (solo admin): cuando alguien comenta una palabra clave en Instagram o Facebook,
 * le llega tu mensaje privado (y, si quieres, una respuesta pública a su comentario).
 */

type Counts = { rule_id: string; sent: number; errors: number; clicks: number; last_at: string | null };
type Status = {
  env: { appId: boolean; appSecret: boolean; verifyToken: boolean; pageToken: boolean };
  webhookUrl: string;
  page: { id: string; name: string } | null;
  instagram: { id: string; username?: string } | null;
  subscribed: boolean | null;
  error?: string;
};
type Draft = {
  id: string | null;
  name: string;
  keywords: string;
  platforms: SocialPlatform[];
  dm_text: string;
  public_replies: string;
  active: boolean;
  buttons: boolean;
  open_button: string;
  reply_text: string;
  link_title: string;
  link_url: string;
};

const EMPTY: Draft = {
  id: null,
  name: '',
  keywords: '',
  platforms: ['instagram', 'facebook'],
  dm_text: '',
  public_replies: '',
  active: true,
  buttons: true,
  open_button: 'Obtener GUÍA ✅',
  reply_text: '¡Aquí la tienes! Muchas gracias por el apoyo ❤️',
  link_title: 'Abrir',
  link_url: 'https://paquitolife3d.com.mx/#benchy',
};
const STATUS_LABEL: Record<SocialEvent['status'], string> = {
  pending: 'Enviando…',
  sent: '✓ Enviado',
  partial: '⚠ Enviado a medias',
  repeat: 'Repetido (ya lo tenía)',
  error: '✕ No se pudo',
};

async function api(method: 'GET' | 'POST', body?: unknown) {
  const { data } = await getBrowserSupabase()!.auth.getSession();
  const res = await fetch('/api/redes', {
    method,
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { ok: res.ok, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

export function SocialAuto() {
  const supabase = getBrowserSupabase()!;
  const id = useId();
  const [rules, setRules] = useState<SocialRule[]>([]);
  const [events, setEvents] = useState<SocialEvent[]>([]);
  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [tryText, setTryText] = useState('');
  const [tryNet, setTryNet] = useState<SocialPlatform>('instagram');

  const load = useCallback(async () => {
    const [r, e, c] = await Promise.all([
      supabase.from('social_rules').select('*').order('created_at'),
      supabase.from('social_events').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('social_rule_counts').select('*'),
    ]);
    if (r.error || e.error || c.error) setError((r.error ?? e.error ?? c.error)!.message);
    setRules((r.data ?? []) as SocialRule[]);
    setEvents((e.data ?? []) as SocialEvent[]);
    setCounts(Object.fromEntries(((c.data ?? []) as Counts[]).map((x) => [x.rule_id, x])));
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!draft) return;
    setError('');
    const keywords = parseKeywords(draft.keywords);
    const public_replies = draft.public_replies
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    if (!keywords.length) return setError('Escribe al menos una palabra clave.');
    if (!draft.platforms.length) return setError('Elige al menos una red.');
    if (!draft.dm_text.trim()) return setError('Escribe el mensaje privado que les llegará.');
    const b = draft.buttons;
    if (b) {
      if (draft.dm_text.trim().length > BUTTON_LIMITS.text)
        return setError(`Con botones, el primer mensaje puede tener hasta ${BUTTON_LIMITS.text} letras.`);
      if (!draft.open_button.trim() || !draft.link_title.trim()) return setError('Escribe el texto de los dos botones.');
      if (!draft.reply_text.trim()) return setError('Escribe el segundo mensaje.');
      if (!/^https:\/\/\S+$/.test(draft.link_url.trim())) return setError('El enlace debe empezar con https:// y no llevar espacios.');
    }
    const row = {
      name: draft.name.trim() || keywords[0],
      keywords,
      platforms: draft.platforms,
      dm_text: draft.dm_text.trim(),
      public_replies,
      active: draft.active,
      open_button: b ? draft.open_button.trim() : null,
      reply_text: b ? draft.reply_text.trim() : null,
      link_title: b ? draft.link_title.trim() : null,
      link_url: b ? draft.link_url.trim() : null,
      updated_at: new Date().toISOString(),
    };
    const { error } = draft.id ? await supabase.from('social_rules').update(row).eq('id', draft.id) : await supabase.from('social_rules').insert(row);
    if (error) return setError(`No se pudo guardar: ${error.message}`);
    setMsg(draft.id ? 'Regla actualizada.' : `Listo: cuando comenten «${keywords[0]}» les llegará tu mensaje.`);
    setDraft(null);
    await load();
  };

  const toggle = async (r: SocialRule) => {
    const { error } = await supabase.from('social_rules').update({ active: !r.active, updated_at: new Date().toISOString() }).eq('id', r.id);
    if (error) return setError(error.message);
    await load();
  };
  const remove = async (r: SocialRule) => {
    if (!window.confirm(`¿Borrar la regla «${r.name}»? Ya no se contestarán esos comentarios.`)) return;
    const { error } = await supabase.from('social_rules').delete().eq('id', r.id);
    if (error) return setError(error.message);
    await load();
  };
  const edit = (r: SocialRule) =>
    setDraft({
      id: r.id,
      name: r.name,
      keywords: r.keywords.join(', '),
      platforms: r.platforms,
      dm_text: r.dm_text,
      public_replies: r.public_replies.join('\n'),
      active: r.active,
      buttons: hasButtons(r),
      open_button: r.open_button ?? EMPTY.open_button,
      reply_text: r.reply_text ?? EMPTY.reply_text,
      link_title: r.link_title ?? EMPTY.link_title,
      link_url: r.link_url ?? EMPTY.link_url,
    });

  const tryMatch = useMemo(() => (tryText.trim() ? matchRule(tryText, tryNet, rules) : undefined), [tryText, tryNet, rules]);
  const ruleName = (rid: string | null) => rules.find((r) => r.id === rid)?.name ?? '—';

  return (
    <div className="sec social">
      {msg && (
        <p className="sec__ok" role="status">
          {msg}
        </p>
      )}
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}

      <Connection />

      <div className="admin-card">
        <div className="social__head">
          <h2 className="admin-card__title">Palabras clave ({rules.length})</h2>
          {!draft && (
            <button type="button" className="btn btn--primary btn--sm" onClick={() => (setMsg(''), setDraft({ ...EMPTY }))}>
              + Nueva regla
            </button>
          )}
        </div>
        <p className="admin__muted">
          Si alguien comenta la palabra (con o sin mayúsculas o acentos), le llega tu mensaje privado. A cada persona solo se le manda una vez al día
          por regla, y Meta solo permite contestar comentarios de los últimos 7 días.
        </p>

        {draft && (
          <form className="link-form social__form" onSubmit={save}>
            <div className="field">
              <label htmlFor={`${id}-kw`}>Palabras clave</label>
              <input
                id={`${id}-kw`}
                value={draft.keywords}
                onChange={(e) => setDraft({ ...draft, keywords: e.target.value })}
                placeholder="benchy, barquito"
                autoCapitalize="off"
                required
              />
              <p className="field__hint">Sepáralas con comas. Cuenta si la palabra aparece completa en el comentario.</p>
            </div>
            <div className="field">
              <label htmlFor={`${id}-name`}>
                Nombre <span className="opt">(solo para ti)</span>
              </label>
              <input
                id={`${id}-name`}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                maxLength={80}
                placeholder="Video del Benchy"
              />
            </div>
            <fieldset className="field field--wide social__nets">
              <legend>Redes</legend>
              {(['instagram', 'facebook'] as const).map((p) => (
                <label key={p} className="social__check">
                  <input
                    type="checkbox"
                    checked={draft.platforms.includes(p)}
                    onChange={(e) =>
                      setDraft({ ...draft, platforms: e.target.checked ? [...draft.platforms, p] : draft.platforms.filter((x) => x !== p) })
                    }
                  />{' '}
                  {PLATFORM_LABEL[p]}
                </label>
              ))}
            </fieldset>
            <label className="social__check field--wide">
              <input type="checkbox" checked={draft.buttons} onChange={(e) => setDraft({ ...draft, buttons: e.target.checked })} /> Con botones (como
              ManyChat): primero un mensaje con botón y, al tocarlo, otro con el botón del enlace
            </label>
            <div className="field field--wide">
              <label htmlFor={`${id}-dm`}>{draft.buttons ? '1er mensaje' : 'Mensaje privado que les llega'}</label>
              <textarea
                id={`${id}-dm`}
                rows={5}
                maxLength={draft.buttons ? BUTTON_LIMITS.text : 1000}
                value={draft.dm_text}
                onChange={(e) => setDraft({ ...draft, dm_text: e.target.value })}
                placeholder="¡Hola! 👋 Aquí está tu Benchy gratis con su guía para tu primera impresión 🚤"
                required
              />
              <p className="field__hint">
                {draft.buttons ? 'El enlace va en el segundo mensaje.' : 'Pon el enlace completo (con https://).'} {draft.dm_text.length}/
                {draft.buttons ? BUTTON_LIMITS.text : 1000}
              </p>
            </div>
            {draft.buttons && (
              <>
                <div className="field">
                  <label htmlFor={`${id}-ob`}>Botón del 1er mensaje</label>
                  <input
                    id={`${id}-ob`}
                    value={draft.open_button}
                    maxLength={BUTTON_LIMITS.title}
                    onChange={(e) => setDraft({ ...draft, open_button: e.target.value })}
                    placeholder="Obtener GUÍA ✅"
                  />
                  <p className="field__hint">Máximo {BUTTON_LIMITS.title} letras.</p>
                </div>
                <div className="field">
                  <label htmlFor={`${id}-lt`}>Botón del enlace</label>
                  <input
                    id={`${id}-lt`}
                    value={draft.link_title}
                    maxLength={BUTTON_LIMITS.title}
                    onChange={(e) => setDraft({ ...draft, link_title: e.target.value })}
                    placeholder="Descargar Benchy"
                  />
                  <p className="field__hint">Máximo {BUTTON_LIMITS.title} letras.</p>
                </div>
                <div className="field field--wide">
                  <label htmlFor={`${id}-rt`}>2º mensaje (cuando tocan el botón)</label>
                  <textarea
                    id={`${id}-rt`}
                    rows={2}
                    maxLength={BUTTON_LIMITS.text}
                    value={draft.reply_text}
                    onChange={(e) => setDraft({ ...draft, reply_text: e.target.value })}
                  />
                </div>
                <div className="field field--wide">
                  <label htmlFor={`${id}-url`}>Enlace que abre el botón</label>
                  <input
                    id={`${id}-url`}
                    type="url"
                    value={draft.link_url}
                    onChange={(e) => setDraft({ ...draft, link_url: e.target.value })}
                    placeholder="https://paquitolife3d.com.mx/#benchy"
                    autoCapitalize="off"
                  />
                </div>
              </>
            )}
            <div className="field field--wide">
              <span className="social__preview-label">Así se verá en Instagram</span>
              <div className="social__preview" aria-label="Vista previa del mensaje">
                <div className="social__bubble">
                  <p>{draft.dm_text || 'Tu mensaje…'}</p>
                  {draft.buttons && <span className="social__btn">{draft.open_button || 'Botón'}</span>}
                </div>
                {draft.buttons && (
                  <>
                    <div className="social__bubble is-them">{draft.open_button || 'Botón'}</div>
                    <div className="social__bubble">
                      <p>{draft.reply_text || 'Segundo mensaje…'}</p>
                      <span className="social__btn">{draft.link_title || 'Abrir'}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="field field--wide">
              <label htmlFor={`${id}-pub`}>
                Respuesta pública al comentario <span className="opt">(opcional, una por línea)</span>
              </label>
              <textarea
                id={`${id}-pub`}
                rows={3}
                value={draft.public_replies}
                onChange={(e) => setDraft({ ...draft, public_replies: e.target.value })}
                placeholder={'¡Te lo mandé por mensaje! 📩\n¡Listo! Revisa tus mensajes 🚤\nYa te llegó por DM 😉'}
              />
              <p className="field__hint">Se elige una al azar para no repetir siempre lo mismo (Meta castiga las respuestas idénticas).</p>
            </div>
            <label className="social__check field--wide">
              <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Regla encendida
            </label>
            <div className="link-form__actions field--wide">
              <button type="submit" className="btn btn--primary">
                {draft.id ? 'Guardar cambios' : 'Crear regla'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setDraft(null)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        {rules.length > 0 ? (
          <ul className="sec__list">
            {rules.map((r) => (
              <li key={r.id} className={`sec__item social__rule${r.active ? '' : ' is-off'}`}>
                <div>
                  <strong>{r.name}</strong> <span className="admin__muted">· {r.platforms.map((p) => PLATFORM_LABEL[p]).join(' y ')}</span>
                  <p className="social__kw">
                    {r.keywords.map((k) => (
                      <span key={k}>{k}</span>
                    ))}
                  </p>
                  <p className="social__dm">{r.dm_text}</p>
                  {hasButtons(r) && (
                    <p className="admin__muted">
                      Botones: «{r.open_button}» → «{r.link_title}» ({r.link_url})
                    </p>
                  )}
                  <p className="admin__muted">
                    {r.active ? 'Encendida' : 'Apagada'} · {counts[r.id]?.sent ?? 0} mensajes enviados
                    {hasButtons(r) ? ` · ${counts[r.id]?.clicks ?? 0} tocaron el botón` : ''}
                    {counts[r.id]?.errors ? ` · ${counts[r.id].errors} con error` : ''}
                    {r.public_replies.length ? ` · ${r.public_replies.length} respuestas públicas` : ' · sin respuesta pública'}
                  </p>
                </div>
                <div className="social__actions">
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => toggle(r)}>
                    {r.active ? 'Apagar' : 'Encender'}
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => edit(r)}>
                    Editar
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={() => remove(r)}>
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          !draft && <p className="admin__muted">Todavía no hay reglas. Crea la primera con «+ Nueva regla».</p>
        )}
      </div>

      <div className="admin-card">
        <h2 className="admin-card__title">Probar un comentario</h2>
        <p className="admin__muted">Escribe un comentario como lo pondría alguien y te digo si se contestaría (no manda nada).</p>
        <div className="sec__search">
          <select value={tryNet} onChange={(e) => setTryNet(e.target.value as SocialPlatform)} aria-label="Red social">
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
          </select>
          <input
            value={tryText}
            onChange={(e) => setTryText(e.target.value)}
            placeholder="Ej. ¡Quiero el BENCHY! 🙌"
            aria-label="Comentario de prueba"
          />
        </div>
        {tryMatch !== undefined && (
          <p className={tryMatch ? 'sec__ok' : 'admin__muted'} role="status">
            {tryMatch ? `✓ Se contesta con la regla «${tryMatch.name}».` : 'No coincide con ninguna regla encendida de esa red.'}
          </p>
        )}
      </div>

      <div className="admin-card">
        <div className="social__head">
          <h2 className="admin-card__title">Últimos comentarios contestados</h2>
          <button type="button" className="btn btn--ghost btn--sm" onClick={load}>
            Actualizar
          </button>
        </div>
        {events.length ? (
          <ul className="sec__list">
            {events.map((e) => (
              <li key={e.id} className={`sec__item social__event is-${e.status}`}>
                <div>
                  <strong>{e.from_name ? (e.platform === 'instagram' ? `@${e.from_name}` : e.from_name) : 'Alguien'}</strong>{' '}
                  <span className="admin__muted">
                    · {PLATFORM_LABEL[e.platform]} · {new Date(e.created_at).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })} ·
                    regla «{ruleName(e.rule_id)}»
                  </span>
                  <p>“{e.comment}”</p>
                  {e.detail && <p className="admin-error">{e.detail}</p>}
                </div>
                <span className="social__status">{STATUS_LABEL[e.status]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="admin__muted">Aquí verás cada comentario que se conteste. Se borran solos a los 90 días.</p>
        )}
      </div>

      <div className="admin-card">
        <h2 className="admin-card__title">¿Y TikTok?</h2>
        <p className="admin__muted">
          TikTok no permite a ningún sistema mandar mensajes cuando alguien comenta (en México no existe esa función en su API). Lo que sí funciona:
          en la app de TikTok (cuenta de empresa) entra a{' '}
          <strong>Herramientas para empresas → Mensajes automáticos → Respuesta por palabra clave</strong>, pon la misma palabra y el mismo mensaje, y
          en tus videos di «mándame BENCHY por mensaje».
        </p>
      </div>
    </div>
  );
}

/** Cuadro de conexión: qué claves faltan en Vercel, a qué página e Instagram está conectado y el botón para activar los avisos. */
function Connection() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [short, setShort] = useState('');
  const [pageId, setPageId] = useState('');
  const [pages, setPages] = useState<{ id: string; name: string; token: string; instagram: string | null }[] | null>(null);
  const [copied, setCopied] = useState('');

  const refresh = useCallback(async () => {
    const r = await api('GET');
    if (r.ok) setStatus(r.body as unknown as Status);
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const subscribe = async () => {
    setBusy(true);
    const r = await api('POST', { action: 'subscribe' });
    setBusy(false);
    setNote(
      r.ok ? { ok: true, text: 'Listo: Meta ya nos avisa de los comentarios de tu página.' } : { ok: false, text: String(r.body.message ?? 'error') },
    );
    await refresh();
  };
  const exchange = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setPages(null);
    const r = await api('POST', { action: 'exchange', token: short, pageId });
    setBusy(false);
    if (!r.ok) return setNote({ ok: false, text: String(r.body.message ?? 'error') });
    setShort('');
    setNote(null);
    setPages(r.body.pages as typeof pages);
  };
  const copy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(''), 1800);
  };

  if (!status) return null;
  const { env } = status;
  const item = (ok: boolean, label: React.ReactNode, missing?: React.ReactNode) => (
    <li className={`pay-setup__item${ok ? ' is-ok' : ''}`}>
      <span aria-hidden="true">{ok ? '✓' : '•'}</span> {label}
      {!ok && missing && <> — {missing}</>}
    </li>
  );

  return (
    <section className="admin-card pay-setup" aria-labelledby="social-conn-title">
      <h2 id="social-conn-title" className="admin-card__title">
        Conexión con Instagram y Facebook
      </h2>
      <ul className="pay-setup__list">
        {item(
          env.appId && env.appSecret,
          'App de Meta',
          <>
            faltan <code>META_APP_ID</code> y <code>META_APP_SECRET</code> en Vercel
          </>,
        )}
        {item(
          env.verifyToken,
          'Clave de verificación',
          <>
            falta <code>META_VERIFY_TOKEN</code> en Vercel
          </>,
        )}
        {item(
          env.pageToken && !!status.page,
          status.page ? `Página de Facebook: ${status.page.name}` : 'Página de Facebook',
          env.pageToken ? (
            'el token no funciona'
          ) : (
            <>
              falta <code>META_PAGE_TOKEN</code> en Vercel
            </>
          ),
        )}
        {item(
          !!status.instagram,
          status.instagram ? `Instagram: @${status.instagram.username ?? status.instagram.id}` : 'Instagram',
          'conecta tu Instagram profesional a la página',
        )}
        {item(!!status.subscribed, 'Avisos de comentarios activados', 'pulsa «Activar avisos» (abajo)')}
      </ul>
      {status.error && <p className="admin-error">Meta dice: {status.error}</p>}

      <div className="social__copy">
        <span>Dirección para Meta (Webhooks):</span>
        <code>{status.webhookUrl}</code>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(status.webhookUrl, 'url')}>
          {copied === 'url' ? '¡Copiada!' : 'Copiar'}
        </button>
      </div>

      {env.pageToken && status.page && !status.subscribed && (
        <button type="button" className="btn btn--primary btn--sm" onClick={subscribe} disabled={busy}>
          Activar avisos de comentarios
        </button>
      )}
      {note && <p className={note.ok ? 'sec__ok' : 'admin-error'}>{note.text}</p>}

      <details className="social__token">
        <summary>Sacar el token permanente de tu página</summary>
        <p className="admin__muted">
          En el Explorador de la Graph API copia el token de usuario (dura 1 hora) y pégalo aquí. Te doy el de tu página, que no caduca: cópialo en
          Vercel como <code>META_PAGE_TOKEN</code> y haz Redeploy. No se guarda en ningún lado.
        </p>
        <form className="sec__search" onSubmit={exchange}>
          <input
            value={short}
            onChange={(e) => setShort(e.target.value)}
            placeholder="Pega aquí el token temporal"
            autoComplete="off"
            aria-label="Token temporal"
          />
          <input
            value={pageId}
            onChange={(e) => setPageId(e.target.value)}
            placeholder="Número de tu página (opcional)"
            inputMode="numeric"
            aria-label="Número de identificador de tu página (opcional)"
          />
          <button type="submit" className="btn btn--sm" disabled={busy || !short.trim()}>
            Convertir
          </button>
        </form>
        {pages &&
          (pages.length ? (
            <ul className="sec__list">
              {pages.map((p) => (
                <li key={p.id} className="sec__item">
                  <div>
                    <strong>{p.name}</strong> {p.instagram && <span className="admin__muted">· Instagram @{p.instagram}</span>}
                    <p className="admin__muted">Token permanente listo para copiar.</p>
                  </div>
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => copy(p.token, p.id)}>
                    {copied === p.id ? '¡Copiado!' : 'Copiar token'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-error">
              Ese token no tiene páginas. Vuelve a generarlo y, en la ventana de Facebook, marca tu página, tu Instagram y tu negocio. O escribe
              arriba el número de tu página (Meta Business Suite → Configuración → Páginas).
            </p>
          ))}
      </details>
    </section>
  );
}
