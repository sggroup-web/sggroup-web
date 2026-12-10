'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getBrowserSupabase } from '@/lib/supabase';
import { DomainPanel, type DomainRow } from '@/components/account/DomainPanel';
import '@/components/hub/myqr.css';
import '@/components/hub/account.css';

/**
 * Dominio propio de un lote de llaveros. Se puede activar después de imprimirlos
 * (ej. "hice 20 llaveros y luego el cliente quiso su dominio").
 * Avisa a BatchView cuando el dominio ya funciona, para que el .zip use esa dirección.
 */
export function BatchDomain({ batch, onDomain }: { batch: string; onDomain: (domain: string | null) => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [row, setRow] = useState<DomainRow | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const [{ data: s }, { data }] = await Promise.all([
      supabase.auth.getSession(),
      supabase.from('batch_domains').select('domain, verified').eq('batch', batch).maybeSingle(),
    ]);
    setSession(s.session);
    setRow((data as DomainRow | null) ?? null);
    onDomain(data?.verified ? data.domain : null);
    setLoaded(true);
  }, [batch, onDomain]);

  useEffect(() => {
    load();
  }, [load]);

  if (!loaded || !session) return null;
  return (
    <details className="link-card__help batch__help batch-domain" open={Boolean(row)}>
      <summary>{row ? `Dominio del cliente: ${row.domain}${row.verified ? '' : ' (falta configurar)'}` : 'Activar dominio propio del cliente'}</summary>
      <div className="myqr account">
        <DomainPanel key={batch} session={session} initial={row} onChanged={load} batch={batch} />
      </div>
    </details>
  );
}
