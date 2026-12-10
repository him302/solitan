import { createContext, useContext, useMemo, type ReactNode } from 'react';

/**
 * App-wide Puff controls:
 * - enabled: the ENABLE_MASCOT feature flag AND the user's "Show Puff" choice. When off,
 *   PuffMascot renders nothing and Puff says nothing; screens keep their own text.
 * - quiet:   the user's "Quiet Puff" choice. Puff stays still and only says essential
 *   things (offline, errors).
 * - locale:  the app language; Puff speaks English or Hindi.
 */
export interface PuffSettings {
  enabled: boolean;
  quiet: boolean;
  locale: string;
}

export const DEFAULT_PUFF_SETTINGS: PuffSettings = { enabled: true, quiet: false, locale: 'en' };

const PuffSettingsContext = createContext<PuffSettings>(DEFAULT_PUFF_SETTINGS);

export function PuffSettingsProvider({
  enabled = true,
  quiet = false,
  locale = 'en',
  children,
}: Partial<PuffSettings> & { children: ReactNode }) {
  const value = useMemo(() => ({ enabled, quiet, locale }), [enabled, quiet, locale]);
  return <PuffSettingsContext.Provider value={value}>{children}</PuffSettingsContext.Provider>;
}

export function usePuffSettings(): PuffSettings {
  return useContext(PuffSettingsContext);
}
