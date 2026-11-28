'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

/** Traduce gli errori di Supabase in indicazioni utili. */
function explain(message: string, status?: number): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email o password errate. (Se sei sicuro dei dati, reimposta la password da Supabase: Authentication > Users.)';
  if (m.includes('email not confirmed')) return "L'email non risulta confermata: in Supabase apri Authentication > Users e conferma l'utente (o ricrealo con \"Auto Confirm User\").";
  if (m.includes('invalid api key') || m.includes('apikey') || status === 401) return 'Chiave Supabase non valida: controlla il secret NEXT_PUBLIC_SUPABASE_ANON_KEY e rifai la pubblicazione.';
  if (m.includes('rate limit') || status === 429) return 'Troppi tentativi: attendi qualche minuto e riprova.';
  return `Accesso non riuscito: ${message}`;
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setErr(explain(error.message, error.status));
    } catch {
      setErr('Impossibile contattare Supabase. Controlla la connessione e riprova.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-center">
      <form className="adm-card login" onSubmit={submit}>
        <h1 className="serif">Area riservata</h1>
        <p className="muted">Accesso per l&apos;amministratore del sito.</p>
        <label>
          Email
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {err && <p className="err">{err}</p>}
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Accesso…' : 'Entra'}
        </button>
      </form>
    </div>
  );
}
