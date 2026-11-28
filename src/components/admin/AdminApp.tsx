'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { useSite } from '@/lib/DataProvider';
import Login from './Login';
import WorkList from './WorkList';
import StorageMeter from './StorageMeter';
import { AboutEditor, ContactsEditor, PasswordForm } from './SettingsEditors';
import './admin.css';

type Tab = 'lavori' | 'chi' | 'contatti' | 'account';

export default function AdminApp() {
  const { reload } = useSite();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [adminErr, setAdminErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('lavori');
  const [meterKey, setMeterKey] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session) {
      setIsAdmin(null);
      return;
    }
    supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        setAdminErr(error ? error.message : null);
        setIsAdmin(!!data);
      });
  }, [session]);

  const changed = () => {
    setMeterKey((k) => k + 1);
    reload();
  };

  if (!supabase) {
    return (
      <div className="adm adm-center">
        <div className="adm-card">
          <h1 className="serif">Supabase non configurato</h1>
          <p>
            Il pannello admin richiede un progetto Supabase. Imposta le variabili <code>NEXT_PUBLIC_SUPABASE_URL</code> e{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> e rifai la build (vedi il README).
          </p>
          <Link className="btn-ghost" href="/">
            Torna al sito
          </Link>
        </div>
      </div>
    );
  }
  if (session === undefined) return <div className="adm adm-center"><p className="muted">Caricamento…</p></div>;
  if (!session) return <div className="adm"><Login /></div>;
  if (isAdmin === null) return <div className="adm adm-center"><p className="muted">Verifica dei permessi…</p></div>;
  if (!isAdmin) {
    return (
      <div className="adm adm-center">
        <div className="adm-card">
          <h1 className="serif">Accesso non autorizzato</h1>
          <p>Questo utente non è l&apos;amministratore del sito.</p>
          <p className="muted">
            Collegato come <code>{session.user.email}</code>
            <br />
            ID: <code>{session.user.id}</code>
          </p>
          {adminErr && <p className="err">Dettaglio dell&apos;errore: {adminErr}</p>}
          <button className="btn-ghost" onClick={() => supabase!.auth.signOut()}>
            Esci
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="adm">
      <header className="adm-head">
        <strong className="serif">Pannello admin</strong>
        <StorageMeter refreshKey={meterKey} />
        <div className="adm-head-right">
          <Link href="/" className="btn-ghost">
            Vedi sito
          </Link>
          <button className="btn-ghost" onClick={() => supabase!.auth.signOut()}>
            Esci
          </button>
        </div>
      </header>
      <nav className="adm-tabs">
        {([['lavori', 'Lavori'], ['chi', 'Chi sono'], ['contatti', 'Contatti'], ['account', 'Password']] as [Tab, string][]).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </nav>
      <main className="adm-main">
        {tab === 'lavori' && <WorkList onChanged={changed} />}
        {tab === 'chi' && <AboutEditor onChanged={changed} />}
        {tab === 'contatti' && <ContactsEditor onChanged={changed} />}
        {tab === 'account' && <PasswordForm />}
      </main>
    </div>
  );
}
