'use client';

import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { LoginForm } from './LoginForm';
import { Dashboard } from './Dashboard';
import { PedidosAdmin } from './PedidosAdmin';

type State = 'loading' | 'signed-out' | 'not-admin' | 'admin';

export function AdminApp() {
  const [state, setState] = useState<State>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [vista, setVista] = useState<'pedidos' | 'qr'>('pedidos');

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;

    const check = async (s: Session | null) => {
      setSession(s);
      if (!s) return setState('signed-out');
      const { data, error } = await supabase.rpc('is_admin');
      setState(!error && data === true ? 'admin' : 'not-admin');
    };

    supabase.auth.getSession().then(({ data }) => check(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      // Evita llamadas a Supabase dentro del propio callback (recomendación de supabase-js).
      setTimeout(() => check(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = () => getBrowserSupabase()?.auth.signOut();

  if (!isSupabaseConfigured) return <SetupNotice />;

  return (
    <div className="admin">
      <header className="admin__top">
        <a href="/" className="admin__brand" aria-label="Ir al sitio">
          <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} />
        </a>
        <span className="admin__title">Panel</span>
        {session && (
          <div className="admin__user">
            <a className="btn btn--ghost btn--sm" href="/admin/pantalla" target="_blank" rel="noopener">
              Pantalla para bazar
            </a>
            <a className="btn btn--ghost btn--sm" href="/admin/stands" target="_blank" rel="noopener">
              Generador de stands
            </a>
            <span>{session.user.email}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={signOut}>
              Cerrar sesión
            </button>
          </div>
        )}
      </header>

      <main className="admin__main">
        {state === 'loading' && <p className="admin__muted">Cargando…</p>}
        {state === 'signed-out' && <LoginForm />}
        {state === 'not-admin' && (
          <div className="admin-card admin-notice">
            <h1>Tu usuario todavía no es administrador</h1>
            <p>
              Entraste como <strong>{session?.user.email}</strong>, pero falta darle permiso. En Supabase abre <strong>SQL Editor</strong> y ejecuta
              (cambia el correo por el tuyo):
            </p>
            <pre>{`insert into public.admins (user_id)\nselect id from auth.users where email = '${session?.user.email ?? 'tu-correo'}';`}</pre>
            <p>Después recarga esta página.</p>
          </div>
        )}
        {state === 'admin' && (
          <>
            <nav className="admin__tabs" aria-label="Secciones del panel">
              <button type="button" aria-pressed={vista === 'pedidos'} onClick={() => setVista('pedidos')}>
                📦 Pedidos
              </button>
              <button type="button" aria-pressed={vista === 'qr'} onClick={() => setVista('qr')}>
                🔗 QR y NFC
              </button>
            </nav>
            {vista === 'pedidos' ? <PedidosAdmin embebido /> : <Dashboard />}
          </>
        )}
      </main>
    </div>
  );
}

function SetupNotice() {
  return (
    <div className="admin">
      <main className="admin__main">
        <div className="admin-card admin-notice">
          <img src="/brand/paquito.webp" alt="" width={311} height={420} className="admin-notice__mascot" />
          <h1>Falta conectar la base de datos</h1>
          <p>
            El panel de QR y NFC necesita Supabase. Crea el archivo <code>.env.local</code> en la carpeta del proyecto con tus datos (copia{' '}
            <code>.env.example</code>) y vuelve a iniciar <code>npm run dev</code>.
          </p>
          <p>
            Los pasos completos están en <code>docs/CONFIGURAR-QR.md</code>.
          </p>
        </div>
      </main>
    </div>
  );
}
