'use client';

import type { ReactNode } from 'react';
import { SessionGate } from '../lib/session';
import { AppShell, ShellFallback } from '../components/shell/AppShell';

export function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <SessionGate fallback={<ShellFallback />}>
      <AppShell>{children}</AppShell>
    </SessionGate>
  );
}
