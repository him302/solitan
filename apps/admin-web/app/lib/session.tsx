'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { CurrentUser } from '@soliton/api-contract';
import { api } from './api';
import { authClient } from './authClient';

interface AdminSession {
  user: CurrentUser;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<AdminSession | null>(null);

/**
 * Client-side route guard for the signed-in area. Behaviour is unchanged from the
 * per-page checks it replaces: the session lives in memory (authClient); with no user,
 * the browser is sent to /login. Authorization itself is enforced by the API, which
 * rejects non-admin tokens on every /admin endpoint.
 */
export function SessionGate({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<CurrentUser | null>(null);

  // Re-checked on every route change, like the per-page checks this replaces.
  useEffect(() => {
    const current = authClient.getUser();
    if (!current) {
      setUser(null);
      router.replace('/login');
      return;
    }
    setUser(current);
  }, [router, pathname]);

  if (!user) return <>{fallback}</>;

  const signOut = async () => {
    try {
      await api.auth.logout();
    } catch {
      /* best effort */
    }
    authClient.clear();
    setUser(null);
    router.replace('/login');
  };

  return <SessionContext.Provider value={{ user, signOut }}>{children}</SessionContext.Provider>;
}

export function useSession(): AdminSession {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionGate>');
  return ctx;
}
