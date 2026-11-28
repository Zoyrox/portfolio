'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Session } from '@supabase/supabase-js';
import type { Category } from '@/config/theme';
import { supabase } from '@/lib/supabase';
import { useSite } from '@/lib/DataProvider';
import { fetchAllWorks, type Work } from '@/lib/data';
import Login from './Login';
import Dashboard from './Dashboard';
import WorkList from './WorkList';
import WorkEditor from './WorkEditor';
import Trash from './Trash';
import StorageMeter from './StorageMeter';
import { duplicateWork, trashWork } from './adminApi';
import { AboutEditor, ContactsEditor, PasswordForm } from './SettingsEditors';
import './admin.css';

type View = 'dash' | 'works' | 'about' | 'contacts' | 'trash' | 'account' | 'more';

const NAV: [View, string, string][] = [
  ['dash', '▦', 'Dashboard'],
  ['works', '▣', 'Lavori'],
  ['about', '✎', 'Chi sono'],
  ['contacts', '✉', 'Contatti'],
  ['trash', '♲', 'Cestino'],
  ['account', '◉', 'Password'],
];

export default function AdminApp() {
  const { reload } = useSite();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [adminErr, setAdminErr] = useState<string | null>(null);
  const [view, setView] = useState<View>('dash');
  const [works, setWorks] = useState<Work[] | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [editing, setEditing] = useState<{ work: Work | null; cat: Category } | null>(null);
  const [meterKey, setMeterKey] = useState(0);
  const [toast, setToast] = useState('');
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = (m: string) => {
    setToast(m);
    if (toastT.current) clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(''), 3500);
  };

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

  const load = useCallback(async () => {
    try {
      setWorks(await fetchAllWorks());
      setLoadErr('');
    } catch (e) {
      setLoadErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const changed = useCallback(async () => {
    setMeterKey((k) => k + 1);
    reload();
    await load();
  }, [load, reload]);

  const live = (works ?? []).filter((w) => !w.deleted_at);
  const trash = (works ?? []).filter((w) => !!w.deleted_at);
  const positionFor = useCallback((c: Category) => live.filter((w) => w.category === c).reduce((m, w) => Math.max(m, w.position + 1), 0), [live]);

  const doDuplicate = async (w: Work) => {
    try {
      const id = await duplicateWork(w, works ?? []);
      const all = await fetchAllWorks();
      setWorks(all);
      setMeterKey((k) => k + 1);
      reload();
      say('Lavoro duplicato come bozza');
      const nw = all.find((x) => x.id === id);
      if (nw) setEditing({ work: nw, cat: nw.category });
    } catch (e) {
      say(`Duplicazione non riuscita: ${(e as Error).message}`);
    }
  };
  const doTrash = async (w: Work) => {
    if (!confirm(`Spostare «${w.title_it}» nel cestino? Potrai ripristinarlo.`)) return;
    try {
      await trashWork(w.id);
      say('Spostato nel cestino');
      await changed();
    } catch (e) {
      say((e as Error).message);
    }
  };

  if (!supabase) {
    return (
      <div className="adm adm-center">
        <div className="adm-card">
          <h1 className="serif">Supabase non configurato</h1>
          <p>
            Il pannello admin richiede un progetto Supabase. Imposta le variabili <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> e rifai la build (vedi il README).
          </p>
          <Link className="btn-ghost" href="/">
            Torna al sito
          </Link>
        </div>
      </div>
    );
  }
  if (session === undefined)
    return (
      <div className="adm adm-center">
        <p className="muted">Caricamento…</p>
      </div>
    );
  if (!session)
    return (
      <div className="adm">
        <Login />
      </div>
    );
  if (isAdmin === null)
    return (
      <div className="adm adm-center">
        <p className="muted">Verifica dei permessi…</p>
      </div>
    );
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

  const go = (v: View) => {
    setEditing(null);
    setView(v);
  };
  const newWork = (c: Category = 'fotografia') => setEditing({ work: null, cat: c });

  const body = editing ? (
    <WorkEditor
      key={editing.work?.id ?? 'new'}
      initial={editing.work}
      defaultCategory={editing.cat}
      positionFor={positionFor}
      onClose={() => setEditing(null)}
      onSaved={async () => {
        setEditing(null);
        setView('works');
        say('Salvato');
        await changed();
      }}
    />
  ) : view === 'dash' ? (
    <Dashboard works={live} trashCount={trash.length} refreshKey={meterKey} onNew={() => newWork()} onEdit={(w) => setEditing({ work: w, cat: w.category })} onDuplicate={doDuplicate} onGo={(v) => go(v)} />
  ) : view === 'works' ? (
    works ? (
      <WorkList works={live} onNew={newWork} onEdit={(w) => setEditing({ work: w, cat: w.category })} onDuplicate={doDuplicate} onTrash={doTrash} onChanged={changed} />
    ) : (
      <p className="muted">{loadErr || 'Caricamento…'}</p>
    )
  ) : view === 'about' ? (
    <AboutEditor onChanged={changed} />
  ) : view === 'contacts' ? (
    <ContactsEditor onChanged={changed} />
  ) : view === 'trash' ? (
    <Trash works={trash} onChanged={changed} />
  ) : view === 'more' ? (
    <div className="card more">
      <h2 className="serif">Altro</h2>
      {(
        [
          ['contacts', '✉ Contatti'],
          ['trash', `♲ Cestino (${trash.length})`],
          ['account', '◉ Cambia password'],
        ] as [View, string][]
      ).map(([v, l]) => (
        <button key={v} className="btn-ghost wide" onClick={() => go(v)}>
          {l}
        </button>
      ))}
      <Link href="/" className="btn-ghost wide">
        ↗ Vedi il sito
      </Link>
      <button className="btn-ghost wide" onClick={() => supabase!.auth.signOut()}>
        Esci
      </button>
    </div>
  ) : (
    <PasswordForm />
  );

  const counts: Partial<Record<View, number>> = { works: live.length, trash: trash.length };

  return (
    <div className={`adm adm-shell ${editing ? 'is-editing' : ''}`}>
      <aside className="adm-side">
        <div className="logo">
          <i>▶</i>
          <span className="serif">Nikol · Admin</span>
        </div>
        <nav>
          {NAV.map(([v, ic, l]) => (
            <button key={v} className={!editing && view === v ? 'nv on' : 'nv'} onClick={() => go(v)}>
              <span className="ic">{ic}</span>
              {l}
              {counts[v] ? <b>{counts[v]}</b> : null}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <StorageMeter refreshKey={meterKey} />
          <Link href="/" className="btn-ghost">
            Vedi sito ↗
          </Link>
          <button className="btn-ghost" onClick={() => supabase!.auth.signOut()}>
            Esci
          </button>
        </div>
      </aside>
      <main className="adm-main2">{body}</main>
      {toast && <div className="toast">{toast}</div>}
      <nav className="tabbar">
        <button className={!editing && view === 'dash' ? 'on' : ''} onClick={() => go('dash')}>
          <span>▦</span>Home
        </button>
        <button className={!editing && view === 'works' ? 'on' : ''} onClick={() => go('works')}>
          <span>▣</span>Lavori
        </button>
        <button className="plus-wrap" onClick={() => newWork()} aria-label="Nuovo lavoro">
          <span className="plus">+</span>
        </button>
        <button className={!editing && view === 'about' ? 'on' : ''} onClick={() => go('about')}>
          <span>✎</span>Chi sono
        </button>
        <button className={!editing && ['more', 'contacts', 'trash', 'account'].includes(view) ? 'on' : ''} onClick={() => go('more')}>
          <span>⋯</span>Altro
        </button>
      </nav>
    </div>
  );
}
