'use client';

import { useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';

type Prefs = { weekly: boolean; milestones: boolean };

/** Avisos por correo: resumen semanal (planes de pago) y logros de escaneos. */
export function NotifyPrefs({ uid, paid }: { uid: string; paid: boolean }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const supabase = getBrowserSupabase()!;

  useEffect(() => {
    supabase
      .from('notify_prefs')
      .select('weekly, milestones')
      .eq('user_id', uid)
      .maybeSingle()
      .then(({ data }) => setPrefs((data as Prefs | null) ?? { weekly: true, milestones: true }));
  }, [supabase, uid]);

  const change = async (key: keyof Prefs, value: boolean) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setSaved('');
    setError('');
    const { error } = await supabase.from('notify_prefs').upsert({ user_id: uid, ...next }, { onConflict: 'user_id' });
    if (error) {
      setPrefs(prefs);
      return setError('No pudimos guardar. Revisa tu internet e intenta de nuevo.');
    }
    setSaved('Guardado');
  };

  if (!prefs) return null;
  return (
    <section className="myqr-card account-notify" aria-labelledby="notify-title">
      <h2 id="notify-title" className="account__h3">
        Avisos por correo
      </h2>
      {paid && (
        <label className="account-notify__row">
          <input type="checkbox" checked={prefs.weekly} onChange={(e) => change('weekly', e.target.checked)} />
          <span>
            <strong>Resumen semanal</strong>
            <small>Cada lunes: cuántas veces escanearon tus QR, desde dónde y qué botón tocaron más.</small>
          </span>
        </label>
      )}
      <label className="account-notify__row">
        <input type="checkbox" checked={prefs.milestones} onChange={(e) => change('milestones', e.target.checked)} />
        <span>
          <strong>Logros de tus QR</strong>
          <small>Te avisamos cuando un QR llega a 10, 50, 100, 500… escaneos.</small>
        </span>
      </label>
      <p className="myqr__muted myqr__small" aria-live="polite">
        {error ? <span className="myqr-error">{error}</span> : saved}
      </p>
    </section>
  );
}
