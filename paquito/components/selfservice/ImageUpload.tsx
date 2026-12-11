'use client';

import { createContext, useContext, useId, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { imageUrl } from '@/lib/link-page';
import { resizeImage, type ImageKind } from '@/lib/image-resize';

/** Cómo se identifica quien sube fotos: con su sesión (clientes con plan, admin) o con código + PIN (llaveros). */
export type UploadAuth = { kind: 'session' } | { kind: 'pin'; code: string; pin: string };
export const UploadAuthContext = createContext<UploadAuth | null>(null);

async function upload(file: File, kind: ImageKind, auth: UploadAuth): Promise<{ path: string } | { error: string }> {
  let blob: Blob;
  try {
    blob = await resizeImage(file, kind);
  } catch {
    return { error: 'No pudimos abrir esa foto. Prueba con otra (JPG o PNG).' };
  }
  const form = new FormData();
  form.append('file', blob, blob.type === 'image/webp' ? 'foto.webp' : 'foto.jpg');
  const headers: Record<string, string> = {};
  if (auth.kind === 'pin') {
    form.append('code', auth.code);
    form.append('pin', auth.pin);
  } else {
    const token = (await getBrowserSupabase()?.auth.getSession())?.data.session?.access_token;
    if (!token) return { error: 'Vuelve a entrar a tu cuenta.' };
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    const res = await fetch('/api/imagen', {
      method: 'POST',
      body: form,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data.path ? { path: data.path } : { error: data.error ?? 'No pudimos subir la foto.' };
  } catch {
    return { error: 'No pudimos subir la foto. Revisa tu internet.' };
  }
}

/** Botón para elegir el logo o la portada, con vista previa y "Quitar". Si no hay forma de subir, no se muestra. */
export function ImageField({ kind, value, onChange }: { kind: ImageKind; value: string | null; onChange: (path: string | null) => void }) {
  const auth = useContext(UploadAuthContext);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!auth) return null;

  const label = kind === 'avatar' ? 'Foto de perfil o logo' : 'Foto de portada';
  const hint = kind === 'avatar' ? 'Se ve redonda. Ideal: tu logo, cuadrado.' : 'Va arriba, a lo ancho. Ideal: foto horizontal.';

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError('Elige una imagen.');
    if (file.size > 25 * 1024 * 1024) return setError('Esa foto es demasiado grande.');
    setBusy(true);
    setError('');
    const r = await upload(file, kind, auth);
    setBusy(false);
    if ('error' in r) return setError(r.error);
    onChange(r.path);
  };

  return (
    <div className={`img-field img-field--${kind}`}>
      <span className="img-field__label">
        {label} <span className="opt">(opcional)</span>
      </span>
      <div className="img-field__row">
        {value ? (
          <img className="img-field__preview" src={imageUrl(value)} alt={`${label} actual`} />
        ) : (
          <span className="img-field__preview img-field__empty" aria-hidden="true" />
        )}
        <div className="img-field__actions">
          <label htmlFor={`${id}-file`} className={`btn btn--ghost btn--sm${busy ? ' is-busy' : ''}`}>
            {busy ? 'Subiendo…' : value ? 'Cambiar' : 'Elegir foto'}
          </label>
          <input id={`${id}-file`} type="file" accept="image/*" onChange={pick} disabled={busy} className="img-field__input" />
          {value && !busy && (
            <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={() => onChange(null)}>
              Quitar
            </button>
          )}
        </div>
      </div>
      <span className="field__hint">{hint}</span>
      {error && (
        <span className="field__hint linkpage-ed__warn" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
