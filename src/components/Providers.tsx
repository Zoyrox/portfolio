'use client';
import { useEffect, type ReactNode } from 'react';
import { LangProvider } from '@/lib/i18n';
import { DataProvider } from '@/lib/DataProvider';
import { TransitionProvider } from '@/components/transition/TransitionProvider';
import { sound } from '@/lib/audio';
import { enableTilt } from '@/lib/tilt';
import Cursor from '@/components/ui/Cursor';

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    sound.arm();
    enableTilt();
  }, []);
  return (
    <LangProvider>
      <DataProvider>
        <TransitionProvider>
          {children}
          <Cursor />
        </TransitionProvider>
      </DataProvider>
    </LangProvider>
  );
}
