'use client';
import { useEffect, useState } from 'react';
import { supabase, STORAGE_LIMIT_BYTES } from '@/lib/supabase';
import { formatBytes } from '@/lib/imageResize';
import { getSetting } from '@/lib/settings';
import { EMPTY_ABOUT, type AboutData } from '@/lib/data';

/** Spazio usato su Supabase Storage (somma delle immagini dei lavori e della foto di Chi sono). */
export function useStorageUsed(refreshKey: number): number | null {
  const [used, setUsed] = useState<number | null>(null);
  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const [{ data }, about] = await Promise.all([supabase!.from('work_images').select('size_bytes'), getSetting<AboutData>('about', EMPTY_ABOUT)]);
      const sum = (data ?? []).reduce((a: number, r: { size_bytes: number | null }) => a + (r.size_bytes ?? 0), 0);
      setUsed(sum + (about.photo_size ?? 0));
    })();
  }, [refreshKey]);
  return used;
}

/** Barra compatta (intestazione del pannello). */
export default function StorageMeter({ refreshKey }: { refreshKey: number }) {
  const used = useStorageUsed(refreshKey);
  if (used === null) return null;
  const pct = Math.min(100, (used / STORAGE_LIMIT_BYTES) * 100);
  return (
    <div className="meter" title="Spazio usato su Supabase Storage">
      <div className="meter-bar">
        <i style={{ width: `${pct}%`, background: pct > 85 ? '#ef4444' : pct > 65 ? '#f59e0b' : '#2dd4bf' }} />
      </div>
      <span>
        {formatBytes(used)} su 1 GB ({pct.toFixed(1)}%)
      </span>
    </div>
  );
}
