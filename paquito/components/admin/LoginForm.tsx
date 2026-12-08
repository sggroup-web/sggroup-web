'use client';

import { useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';

export function LoginForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({
      email: String(fd.get('email') ?? '').trim(),
      password: String(fd.get('password') ?? ''),
    });
    setBusy(false);
    if (error) setError('Correo o contraseña incorrectos.');
  };

  return (
    <form className="admin-card admin-login" onSubmit={onSubmit}>
      <img src="/brand/paquito.webp" alt="" width={311} height={420} className="admin-login__mascot" />
      <h1>Entrar al panel</h1>
      <div className="field">
        <label htmlFor="a-email">Correo</label>
        <input id="a-email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="a-pass">Contraseña</label>
        <input id="a-pass" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
        {busy ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );
}
