'use client';
import { useEffect, useRef, useState } from 'react';
import { VOICES } from '@/config/theme';
import type { Work } from '@/lib/data';
import { LangToggle } from '@/components/ui/Controls';
import WorkView from '@/components/work/WorkView';
import Hall from '@/components/work/Hall';

/** Anteprima dal vivo: mostra il lavoro con gli stessi componenti e gli stessi stili del sito pubblico. */
export default function Preview({ work }: { work: Work }) {
  const [dev, setDev] = useState<'phone' | 'pc'>('phone');
  const box = useRef<HTMLDivElement>(null);
  const [bw, setBw] = useState(380);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // isteresi: si aggiorna solo se la larghezza cambia davvero (evita il ciclo di ridimensionamento continuo)
    const upd = () => setBw((old) => (Math.abs(el.clientWidth - old) > 3 ? el.clientWidth : old));
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    upd();
    return () => ro.disconnect();
  }, []);
  const voice = VOICES.find((v) => v.id === work.category)!;
  const W = dev === 'phone' ? 390 : 1280;
  const H = dev === 'phone' ? 844 : 720;
  const shown = Math.floor(dev === 'phone' ? Math.min(bw - 16, 250) : bw - 16);
  const k = shown / W;
  return (
    <div className="prev" ref={box}>
      <div className="prev-bar">
        <div className="seg2">
          <b className={dev === 'phone' ? 'on' : ''} onClick={() => setDev('phone')}>
            Telefono
          </b>
          <b className={dev === 'pc' ? 'on' : ''} onClick={() => setDev('pc')}>
            PC
          </b>
        </div>
        <LangToggle />
      </div>
      <div className={`prev-frame ${dev}`} style={{ width: W * k, height: H * k }}>
        <div className="ps ps-embed" style={{ width: W, height: H, transform: `scale(${k})`, transformOrigin: '0 0', ['--acc' as string]: voice.color }}>
          <div className="ps-embed-bg" />
          <div className="ps-stage">
            <Hall open />
            <WorkView key={work.id + dev} work={work} index={0} total={1} anim="none" play />
          </div>
        </div>
      </div>
      <p className="muted prev-note">Anteprima dal vivo: si aggiorna mentre scrivi. Cambia dispositivo e lingua per controllare tutto.</p>
    </div>
  );
}
