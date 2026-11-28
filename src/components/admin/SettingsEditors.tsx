'use client';
import { useEffect, useState } from 'react';
import { supabase, BUCKET, publicUrl } from '@/lib/supabase';
import { getSetting, saveSetting } from '@/lib/settings';
import { EMPTY_ABOUT, EMPTY_CONTACTS, type AboutData, type ContactsData } from '@/lib/data';
import { resizeToWebp } from '@/lib/imageResize';

const useFlash = () => {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const show = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    setTimeout(() => setMsg(null), 4000);
  };
  return { msg, show };
};

export function AboutEditor({ onChanged }: { onChanged: () => void }) {
  const [a, setA] = useState<AboutData | null>(null);
  const [busy, setBusy] = useState(false);
  const { msg, show } = useFlash();

  useEffect(() => {
    getSetting<AboutData>('about', EMPTY_ABOUT).then(setA);
  }, []);
  if (!a) return <p className="muted">Caricamento…</p>;

  const upd = (p: Partial<AboutData>) => setA({ ...a, ...p });

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const r = await resizeToWebp(file, 1600);
      const path = `about/photo-${Date.now()}.webp`;
      const { error } = await supabase!.storage.from(BUCKET).upload(path, r.blob, { contentType: 'image/webp', cacheControl: '31536000' });
      if (error) throw error;
      if (a.photo_path) await supabase!.storage.from(BUCKET).remove([a.photo_path]);
      const next = { ...a, photo_url: publicUrl(path), photo_path: path, photo_size: r.blob.size };
      setA(next);
      await saveSetting('about', next);
      onChanged();
      show(true, 'Foto aggiornata.');
    } catch (e) {
      show(false, (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await saveSetting('about', a);
      onChanged();
      show(true, 'Salvato.');
    } catch (e) {
      show(false, (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-card form">
      <h2 className="serif">Chi sono</h2>
      <div className="photo-row">
        {a.photo_url ? <img src={a.photo_url} alt="" /> : <div className="ph" />}
        <label className="btn-ghost">
          {a.photo_url ? 'Cambia foto' : 'Carica foto'}
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
      </div>
      <label>
        Biografia (italiano)
        <textarea rows={6} value={a.bio_it} onChange={(e) => upd({ bio_it: e.target.value })} />
      </label>
      <label>
        Biografia (inglese) — se vuota si mostra l&apos;italiano
        <textarea rows={6} value={a.bio_en} onChange={(e) => upd({ bio_en: e.target.value })} />
      </label>

      <h3>Percorso</h3>
      {a.path.map((p, i) => (
        <div className="pair" key={i}>
          <input placeholder="Italiano" value={p.it} onChange={(e) => upd({ path: a.path.map((x, j) => (j === i ? { ...x, it: e.target.value } : x)) })} />
          <input placeholder="Inglese (facoltativo)" value={p.en} onChange={(e) => upd({ path: a.path.map((x, j) => (j === i ? { ...x, en: e.target.value } : x)) })} />
          <button type="button" className="icon-btn" onClick={() => upd({ path: a.path.filter((_, j) => j !== i) })} aria-label="Rimuovi">
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="btn-ghost" onClick={() => upd({ path: [...a.path, { it: '', en: '' }] })}>
        + Aggiungi tappa
      </button>

      <h3>Programmi usati</h3>
      <label>
        Separati da virgola
        <input value={a.software.join(', ')} onChange={(e) => upd({ software: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
      </label>

      <div className="actions">
        <button className="btn-primary" onClick={save} disabled={busy}>
          {busy ? 'Salvataggio…' : 'Salva'}
        </button>
        {msg && <span className={msg.ok ? 'ok' : 'err'}>{msg.text}</span>}
      </div>
    </div>
  );
}

export function ContactsEditor({ onChanged }: { onChanged: () => void }) {
  const [c, setC] = useState<ContactsData | null>(null);
  const [busy, setBusy] = useState(false);
  const { msg, show } = useFlash();
  useEffect(() => {
    getSetting<ContactsData>('contacts', EMPTY_CONTACTS).then(setC);
  }, []);
  if (!c) return <p className="muted">Caricamento…</p>;
  const save = async () => {
    setBusy(true);
    try {
      await saveSetting('contacts', c);
      onChanged();
      show(true, 'Salvato.');
    } catch (e) {
      show(false, (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="adm-card form">
      <h2 className="serif">Contatti</h2>
      <p className="muted">I campi lasciati vuoti non vengono mostrati sul sito.</p>
      <label>
        Email
        <input type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} placeholder="nome@esempio.it" />
      </label>
      <label>
        Instagram (link)
        <input value={c.instagram} onChange={(e) => setC({ ...c, instagram: e.target.value })} placeholder="https://instagram.com/…" />
      </label>
      <label>
        YouTube / Vimeo (link al profilo)
        <input value={c.video} onChange={(e) => setC({ ...c, video: e.target.value })} placeholder="https://youtube.com/@…" />
      </label>
      <div className="actions">
        <button className="btn-primary" onClick={save} disabled={busy}>
          {busy ? 'Salvataggio…' : 'Salva'}
        </button>
        {msg && <span className={msg.ok ? 'ok' : 'err'}>{msg.text}</span>}
      </div>
    </div>
  );
}

export function PasswordForm() {
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [busy, setBusy] = useState(false);
  const { msg, show } = useFlash();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (p1.length < 8) return show(false, 'La password deve avere almeno 8 caratteri.');
    if (p1 !== p2) return show(false, 'Le due password non coincidono.');
    setBusy(true);
    const { error } = await supabase!.auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) return show(false, error.message);
    setP1('');
    setP2('');
    show(true, 'Password cambiata.');
  };
  return (
    <form className="adm-card form" onSubmit={submit}>
      <h2 className="serif">Cambia password</h2>
      <label>
        Nuova password
        <input type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
      </label>
      <label>
        Ripeti la nuova password
        <input type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} />
      </label>
      <div className="actions">
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Salvataggio…' : 'Cambia password'}
        </button>
        {msg && <span className={msg.ok ? 'ok' : 'err'}>{msg.text}</span>}
      </div>
    </form>
  );
}
