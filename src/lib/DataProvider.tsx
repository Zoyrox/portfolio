'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { EMPTY_ABOUT, EMPTY_CONTACTS, fetchSite, type SiteData } from './data';

interface Ctx extends SiteData {
  loading: boolean;
  reload: () => void;
}

const DataCtx = createContext<Ctx | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SiteData>({ works: [], about: EMPTY_ABOUT, contacts: EMPTY_CONTACTS, demo: false });
  const [loading, setLoading] = useState(true);
  const [n, setN] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchSite()
      .then((d) => alive && setState(d))
      .catch((e) => console.error('Errore nel caricamento dei dati', e))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [n]);

  return <DataCtx.Provider value={{ ...state, loading, reload: () => setN((x) => x + 1) }}>{children}</DataCtx.Provider>;
}

export const useSite = () => {
  const c = useContext(DataCtx);
  if (!c) throw new Error('DataProvider mancante');
  return c;
};
